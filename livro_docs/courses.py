"""API methods for the Livro Courses (LMS) frontend.

Called from the SPA as ``/api/method/livro_docs.courses.<function>``. Every
method requires an authenticated user; authoring is gated by course Edit/Admin
level and learning by enrollment/publish state (see ``course_permissions``).
"""

import json

import frappe
from frappe import _
from frappe.utils import cint, now_datetime

from livro_docs.api import _is_blank_content, _users_info
from livro_docs.course_permissions import (
	can_edit_course,
	can_enroll_course,
	ensure_can_admin_course,
	ensure_can_edit_course,
	ensure_can_learn,
	ensure_can_view_course,
	enrich_course_flags,
	filter_accessible_courses,
	is_enrolled,
)


def _ensure_curriculum_access(course: str):
	"""Learners must be enrolled to open lessons/quizzes; authors always can."""
	if can_edit_course(course):
		return
	if not is_enrolled(course):
		frappe.throw(
			_("Enroll in this course to access its lessons."), frappe.PermissionError
		)

COURSE_FIELDS = [
	"name",
	"course_name",
	"course_key",
	"icon",
	"cover_image",
	"summary",
	"description",
	"status",
	"enrollment_type",
	"is_restricted",
	"owner",
]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _format_course_permissions(doc) -> list[dict]:
	users = [p.user for p in doc.permissions if p.user]
	info = _users_info(users) if users else {}
	out = []
	for p in doc.permissions:
		entry = {"level": p.level}
		if p.user:
			entry["user"] = p.user
			entry["full_name"] = (info.get(p.user) or {}).get("full_name", p.user)
		if p.role:
			entry["role"] = p.role
			entry["role_label"] = p.role
		out.append(entry)
	return out


def _published_lesson_names(course: str) -> list[str]:
	return frappe.get_all(
		"Livro Lesson",
		filters={"course": course, "status": "Published"},
		pluck="name",
	)


def _completed_lesson_names(course: str, user: str | None = None) -> list[str]:
	user = user or frappe.session.user
	return frappe.get_all(
		"Livro Lesson Progress",
		filters={"course": course, "user": user},
		pluck="lesson",
	)


def _get_enrollment(course: str, user: str | None = None) -> dict | None:
	user = user or frappe.session.user
	name = frappe.db.exists("Livro Enrollment", {"course": course, "user": user})
	if not name:
		return None
	return frappe.db.get_value(
		"Livro Enrollment",
		name,
		["name", "status", "progress", "enrolled_on", "completed_on"],
		as_dict=True,
	)


def _recompute_progress(course: str, user: str | None = None) -> float:
	"""Recompute an enrollment's progress percent from completed lessons."""
	user = user or frappe.session.user
	enrollment = frappe.db.exists("Livro Enrollment", {"course": course, "user": user})
	if not enrollment:
		return 0.0

	total = len(_published_lesson_names(course))
	completed = len(_completed_lesson_names(course, user))
	percent = round((completed / total) * 100, 1) if total else 0.0

	doc = frappe.get_doc("Livro Enrollment", enrollment)
	doc.progress = percent
	if total and completed >= total:
		doc.status = "Completed"
		if not doc.completed_on:
			doc.completed_on = now_datetime()
	else:
		doc.status = "Enrolled"
		doc.completed_on = None
	doc.save(ignore_permissions=True)
	return percent


def _resolve_course(name: str) -> str:
	if not frappe.db.exists("Livro Course", name):
		frappe.throw(_("Course {0} not found").format(name), frappe.DoesNotExistError)
	return name


# ---------------------------------------------------------------------------
# Courses
# ---------------------------------------------------------------------------


def _attach_course_meta(courses: list[dict]):
	"""Add published lesson counts and the current user's enrollment/progress."""
	if not courses:
		return
	names = [c["name"] for c in courses]
	lesson_counts = frappe.get_all(
		"Livro Lesson",
		filters={"course": ["in", names], "status": "Published"},
		fields=["course", "count(name) as lesson_count"],
		group_by="course",
	)
	lesson_map = {r["course"]: r["lesson_count"] for r in lesson_counts}

	enrollments = frappe.get_all(
		"Livro Enrollment",
		filters={"course": ["in", names], "user": frappe.session.user},
		fields=["course", "status", "progress"],
	)
	enroll_map = {e["course"]: e for e in enrollments}

	for c in courses:
		c["lesson_count"] = lesson_map.get(c["name"], 0)
		enr = enroll_map.get(c["name"])
		c["progress"] = enr["progress"] if enr else None
		c["enrollment_status"] = enr["status"] if enr else None
		c.pop("owner", None)


@frappe.whitelist()
def get_courses():
	"""List courses visible to the current user, with counts and progress."""
	courses = frappe.get_all("Livro Course", fields=COURSE_FIELDS, order_by="modified desc")
	courses = filter_accessible_courses(courses)
	_attach_course_meta(courses)
	return courses


@frappe.whitelist()
def get_courses_page(limit: int = 5):
	"""Return the first `limit` accessible courses plus a has_more flag.

	Access is filtered in Python (publish state, enrollment, invites), so we
	scan in chunks until we have one more than requested or run out of rows.
	"""
	limit = cint(limit) or 5
	accessible: list[dict] = []
	scanned = 0
	chunk = max(limit + 5, 20)
	need = limit + 1
	while len(accessible) < need:
		batch = frappe.get_all(
			"Livro Course",
			fields=COURSE_FIELDS,
			order_by="modified desc",
			limit_start=scanned,
			limit_page_length=chunk,
		)
		if not batch:
			break
		scanned += len(batch)
		accessible.extend(filter_accessible_courses(batch))
		if len(batch) < chunk:
			break

	has_more = len(accessible) > limit
	items = accessible[:limit]
	_attach_course_meta(items)
	return {"items": items, "has_more": has_more}


@frappe.whitelist()
def get_course(name: str):
	"""Return a course with its full curriculum and the user's progress."""
	name = _resolve_course(name)
	ensure_can_view_course(name)
	doc = frappe.get_doc("Livro Course", name)

	data = doc.as_dict()
	data = enrich_course_flags(data)

	data["enrollment"] = _get_enrollment(name)
	# Only enrolled learners (and authors) may see the curriculum details.
	show_curriculum = data["can_edit"] or bool(data["enrollment"])

	modules = frappe.get_all(
		"Livro Course Module",
		filters={"course": name},
		fields=["name", "title", "description", "sort_order"],
		order_by="sort_order asc, creation asc",
	)
	lesson_filters = {"course": name}
	if not data["can_edit"]:
		lesson_filters["status"] = "Published"
	lessons = frappe.get_all(
		"Livro Lesson",
		filters=lesson_filters,
		fields=["name", "title", "module", "lesson_type", "status", "sort_order", "duration_minutes", "quiz"],
		order_by="sort_order asc, creation asc",
	)

	# Teaser counts shown even when the curriculum is hidden.
	data["module_count"] = len(modules)
	data["lesson_count"] = len(lessons)

	if show_curriculum:
		by_module: dict[str, list[dict]] = {}
		for lesson in lessons:
			lesson["has_quiz"] = bool(lesson.get("quiz"))
			by_module.setdefault(lesson["module"], []).append(lesson)
		for m in modules:
			m["lessons"] = by_module.get(m["name"], [])
		data["modules"] = modules
	else:
		data["modules"] = []

	data["curriculum_locked"] = not show_curriculum
	data["completed_lessons"] = _completed_lesson_names(name) if data["enrollment"] else []

	owner_info = _users_info([doc.owner]).get(doc.owner)
	data["owner_info"] = owner_info

	if data["can_admin"]:
		data["permissions"] = _format_course_permissions(doc)
	else:
		data.pop("permissions", None)
	return data


@frappe.whitelist()
def create_course(
	course_name: str,
	course_key: str,
	icon: str = None,
	summary: str = None,
	description: str = None,
	enrollment_type: str = "Open",
	is_restricted: int = 1,
):
	doc = frappe.get_doc(
		{
			"doctype": "Livro Course",
			"course_name": course_name,
			"course_key": course_key,
			"icon": icon,
			"summary": summary,
			"description": description,
			"enrollment_type": enrollment_type or "Open",
			"is_restricted": 1 if cint(is_restricted) else 0,
			"status": "Draft",
		}
	)
	if doc.is_restricted:
		doc.append("permissions", {"user": frappe.session.user, "level": "Admin"})
	doc.insert()
	data = enrich_course_flags(doc.as_dict())
	data["permissions"] = _format_course_permissions(doc)
	data["modules"] = []
	data["completed_lessons"] = []
	data["enrollment"] = None
	return data


@frappe.whitelist()
def update_course(name: str, **kwargs):
	name = _resolve_course(name)
	ensure_can_admin_course(name)
	doc = frappe.get_doc("Livro Course", name)
	for field in ("course_name", "icon", "cover_image", "summary", "description", "status", "enrollment_type"):
		if field in kwargs and kwargs[field] is not None:
			doc.set(field, kwargs[field])
	doc.save()
	return get_course(name)


@frappe.whitelist()
def delete_course(name: str):
	name = _resolve_course(name)
	ensure_can_admin_course(name)
	frappe.delete_doc("Livro Course", name, delete_permanently=True)
	return {"deleted": name}


@frappe.whitelist()
def set_course_permissions(name: str, is_restricted, permissions):
	name = _resolve_course(name)
	ensure_can_admin_course(name)
	doc = frappe.get_doc("Livro Course", name)
	if isinstance(permissions, str):
		permissions = frappe.parse_json(permissions)
	doc.is_restricted = 1 if cint(is_restricted) else 0
	doc.permissions = []
	if doc.is_restricted:
		for p in permissions or []:
			user = p.get("user")
			role = p.get("role")
			if user or role:
				doc.append(
					"permissions",
					{"user": user, "role": role, "level": p.get("level") or "View"},
				)
	doc.save()
	return get_course(name)


# ---------------------------------------------------------------------------
# Modules
# ---------------------------------------------------------------------------


@frappe.whitelist()
def create_module(course: str, title: str = None, description: str = None):
	course = _resolve_course(course)
	ensure_can_edit_course(course)
	sort_order = frappe.db.count("Livro Course Module", {"course": course})
	doc = frappe.get_doc(
		{
			"doctype": "Livro Course Module",
			"course": course,
			"title": title or "Untitled module",
			"description": description,
			"sort_order": sort_order,
		}
	)
	doc.insert()
	return doc.as_dict()


@frappe.whitelist()
def update_module(name: str, title: str = None, description: str = None):
	doc = frappe.get_doc("Livro Course Module", name)
	ensure_can_edit_course(doc.course)
	if title is not None:
		doc.title = title
	if description is not None:
		doc.description = description
	doc.save()
	return doc.as_dict()


@frappe.whitelist()
def delete_module(name: str):
	doc = frappe.get_doc("Livro Course Module", name)
	ensure_can_edit_course(doc.course)
	frappe.delete_doc("Livro Course Module", name, delete_permanently=True)
	return {"deleted": name}


@frappe.whitelist()
def reorder_modules(course: str, order):
	course = _resolve_course(course)
	ensure_can_edit_course(course)
	if isinstance(order, str):
		order = frappe.parse_json(order)
	for index, module_name in enumerate(order or []):
		if frappe.db.get_value("Livro Course Module", module_name, "course") == course:
			frappe.db.set_value("Livro Course Module", module_name, "sort_order", index)
	return {"ok": True}


# ---------------------------------------------------------------------------
# Lessons
# ---------------------------------------------------------------------------


@frappe.whitelist()
def create_lesson(course: str, module: str, title: str = None, lesson_type: str = "Text"):
	course = _resolve_course(course)
	ensure_can_edit_course(course)
	if frappe.db.get_value("Livro Course Module", module, "course") != course:
		frappe.throw(_("Module does not belong to this course."))
	sort_order = frappe.db.count("Livro Lesson", {"module": module})
	doc = frappe.get_doc(
		{
			"doctype": "Livro Lesson",
			"course": course,
			"module": module,
			"title": title or "Untitled lesson",
			"lesson_type": lesson_type or "Text",
			"status": "Published",
			"sort_order": sort_order,
		}
	)
	doc.insert()
	return doc.as_dict()


@frappe.whitelist()
def get_lesson(name: str):
	doc = frappe.get_doc("Livro Lesson", name)
	ensure_can_learn(doc.course)
	_ensure_curriculum_access(doc.course)
	can_edit = can_edit_course(doc.course)
	if doc.status != "Published" and not can_edit:
		frappe.throw(_("This lesson is not available."), frappe.PermissionError)

	data = doc.as_dict()
	data["can_edit"] = can_edit
	data["is_completed"] = bool(
		frappe.db.exists("Livro Lesson Progress", {"lesson": name, "user": frappe.session.user})
	)
	return data


@frappe.whitelist()
def update_lesson(
	name: str,
	title: str = None,
	content: str = None,
	lesson_type: str = None,
	video_url: str = None,
	duration_minutes=None,
	status: str = None,
	allow_blank: int = 0,
):
	doc = frappe.get_doc("Livro Lesson", name)
	ensure_can_edit_course(doc.course)

	if (
		content is not None
		and not cint(allow_blank)
		and _is_blank_content(content)
		and not _is_blank_content(doc.content)
	):
		content = None

	if title is not None:
		doc.title = title
	if content is not None:
		doc.content = content
	if lesson_type is not None:
		doc.lesson_type = lesson_type
	if video_url is not None:
		doc.video_url = video_url
	if duration_minutes is not None:
		doc.duration_minutes = cint(duration_minutes)
	if status is not None:
		doc.status = status
	doc.save()
	return {
		"name": doc.name,
		"title": doc.title,
		"status": doc.status,
		"lesson_type": doc.lesson_type,
		"modified": doc.modified,
	}


@frappe.whitelist()
def delete_lesson(name: str):
	doc = frappe.get_doc("Livro Lesson", name)
	ensure_can_edit_course(doc.course)
	course = doc.course
	frappe.delete_doc("Livro Lesson", name, delete_permanently=True)
	_recompute_progress_for_all(course)
	return {"deleted": name}


@frappe.whitelist()
def reorder_lessons(module: str, order):
	course = frappe.db.get_value("Livro Course Module", module, "course")
	if not course:
		frappe.throw(_("Module not found."), frappe.DoesNotExistError)
	ensure_can_edit_course(course)
	if isinstance(order, str):
		order = frappe.parse_json(order)
	for index, lesson_name in enumerate(order or []):
		if frappe.db.get_value("Livro Lesson", lesson_name, "module") == module:
			frappe.db.set_value("Livro Lesson", lesson_name, "sort_order", index)
	return {"ok": True}


def _recompute_progress_for_all(course: str):
	"""Recompute progress for every enrollment (e.g. after lesson count changes)."""
	for enr in frappe.get_all("Livro Enrollment", filters={"course": course}, fields=["user"]):
		_recompute_progress(course, enr["user"])


# ---------------------------------------------------------------------------
# Quiz
# ---------------------------------------------------------------------------


@frappe.whitelist()
def save_quiz(
	lesson: str,
	title: str = None,
	passing_score=70,
	shuffle: int = 0,
	allow_retake: int = 1,
	questions=None,
):
	"""Create or update the quiz attached to a lesson."""
	lesson_doc = frappe.get_doc("Livro Lesson", lesson)
	ensure_can_edit_course(lesson_doc.course)

	if isinstance(questions, str):
		questions = frappe.parse_json(questions)
	questions = questions or []

	if lesson_doc.quiz and frappe.db.exists("Livro Quiz", lesson_doc.quiz):
		quiz = frappe.get_doc("Livro Quiz", lesson_doc.quiz)
	else:
		quiz = frappe.new_doc("Livro Quiz")
		quiz.course = lesson_doc.course

	quiz.title = title or lesson_doc.title
	quiz.passing_score = passing_score if passing_score is not None else 70
	quiz.shuffle = 1 if cint(shuffle) else 0
	quiz.allow_retake = 1 if cint(allow_retake) else 0
	quiz.set("questions", [])
	for q in questions:
		quiz.append(
			"questions",
			{
				"question_text": q.get("question_text"),
				"question_type": q.get("question_type") or "Single Choice",
				"points": cint(q.get("points")) or 1,
				"options": json.dumps(q.get("options") or []),
				"correct_options": json.dumps(q.get("correct_options") or []),
				"explanation": q.get("explanation"),
			},
		)
	quiz.save()

	if lesson_doc.quiz != quiz.name or lesson_doc.lesson_type != "Quiz":
		lesson_doc.quiz = quiz.name
		lesson_doc.lesson_type = "Quiz"
		lesson_doc.save()

	return _quiz_for_author(quiz)


def _grade_quiz(quiz, answers: dict) -> tuple[float, bool, list]:
	total_points = 0
	earned_points = 0
	feedback = []
	for q in quiz.questions:
		correct = set(frappe.parse_json(q.correct_options or "[]"))
		given_raw = answers.get(str(q.idx))
		if given_raw is None:
			given_raw = answers.get(str(q.idx - 1))
		given = set(given_raw if isinstance(given_raw, list) else ([given_raw] if given_raw is not None else []))
		points = q.points or 1
		total_points += points
		is_correct = given == correct and bool(correct)
		if is_correct:
			earned_points += points
		feedback.append(
			{
				"idx": q.idx,
				"is_correct": is_correct,
				"correct_options": list(correct),
				"explanation": q.explanation,
			}
		)

	score = round((earned_points / total_points) * 100, 1) if total_points else 0.0
	passed = score >= (quiz.passing_score or 0)
	return score, passed, feedback


def _quiz_for_author(quiz) -> dict:
	return {
		"name": quiz.name,
		"title": quiz.title,
		"passing_score": quiz.passing_score,
		"shuffle": quiz.shuffle,
		"allow_retake": quiz.allow_retake,
		"questions": [
			{
				"question_text": q.question_text,
				"question_type": q.question_type,
				"points": q.points,
				"options": frappe.parse_json(q.options or "[]"),
				"correct_options": frappe.parse_json(q.correct_options or "[]"),
				"explanation": q.explanation,
			}
			for q in quiz.questions
		],
	}


@frappe.whitelist()
def get_quiz(lesson: str):
	"""Return a quiz for learners (correct answers stripped) or authors (full)."""
	lesson_doc = frappe.get_doc("Livro Lesson", lesson)
	ensure_can_learn(lesson_doc.course)
	_ensure_curriculum_access(lesson_doc.course)
	if not lesson_doc.quiz:
		return None
	quiz = frappe.get_doc("Livro Quiz", lesson_doc.quiz)

	if can_edit_course(lesson_doc.course):
		return _quiz_for_author(quiz)

	last = frappe.get_all(
		"Livro Quiz Attempt",
		filters={"quiz": quiz.name, "user": frappe.session.user},
		fields=["name", "score", "passed", "submitted_on", "answers"],
		order_by="creation desc",
		limit=1,
	)
	data = {
		"name": quiz.name,
		"title": quiz.title,
		"passing_score": quiz.passing_score,
		"shuffle": quiz.shuffle,
		"allow_retake": quiz.allow_retake,
		"questions": [
			{
				"idx": q.idx,
				"question_text": q.question_text,
				"question_type": q.question_type,
				"points": q.points,
				"options": frappe.parse_json(q.options or "[]"),
			}
			for q in quiz.questions
		],
		"last_attempt": None,
		"last_result": None,
	}
	if last:
		attempt = last[0]
		data["last_attempt"] = {
			"name": attempt["name"],
			"score": attempt["score"],
			"passed": attempt["passed"],
			"submitted_on": attempt["submitted_on"],
		}
		answers = frappe.parse_json(attempt.get("answers") or "{}")
		score, passed, feedback = _grade_quiz(quiz, answers)
		data["last_result"] = {
			"score": score,
			"passed": passed,
			"passing_score": quiz.passing_score,
			"feedback": feedback,
			"answers": answers,
		}
	return data


@frappe.whitelist()
def submit_quiz(lesson: str, answers):
	"""Grade a quiz server-side, record the attempt, and complete the lesson on pass."""
	lesson_doc = frappe.get_doc("Livro Lesson", lesson)
	ensure_can_learn(lesson_doc.course)
	if not lesson_doc.quiz:
		frappe.throw(_("This lesson has no quiz."))

	# Open courses auto-enroll the learner on their first graded interaction.
	_ensure_enrollment(lesson_doc.course)

	quiz = frappe.get_doc("Livro Quiz", lesson_doc.quiz)
	if isinstance(answers, str):
		answers = frappe.parse_json(answers)
	answers = answers or {}

	if not quiz.allow_retake and frappe.db.exists(
		"Livro Quiz Attempt", {"quiz": quiz.name, "user": frappe.session.user}
	):
		frappe.throw(_("This quiz cannot be retaken."), frappe.PermissionError)

	score, passed, feedback = _grade_quiz(quiz, answers)

	enrollment = frappe.db.exists(
		"Livro Enrollment", {"course": lesson_doc.course, "user": frappe.session.user}
	)
	attempt = frappe.get_doc(
		{
			"doctype": "Livro Quiz Attempt",
			"quiz": quiz.name,
			"lesson": lesson,
			"course": lesson_doc.course,
			"user": frappe.session.user,
			"enrollment": enrollment,
			"score": score,
			"passed": 1 if passed else 0,
			"answers": json.dumps(answers),
			"submitted_on": now_datetime(),
		}
	)
	attempt.insert(ignore_permissions=True)

	if passed:
		_mark_lesson_complete(lesson_doc)

	return {
		"score": score,
		"passed": passed,
		"passing_score": quiz.passing_score,
		"feedback": feedback,
	}


# ---------------------------------------------------------------------------
# Enrollment & progress
# ---------------------------------------------------------------------------


def _ensure_enrollment(course: str) -> str:
	"""Return the current user's enrollment name, creating one for open courses."""
	user = frappe.session.user
	existing = frappe.db.exists("Livro Enrollment", {"course": course, "user": user})
	if existing:
		return existing
	if not can_enroll_course(course):
		frappe.throw(_("You are not enrolled in this course."), frappe.PermissionError)
	doc = frappe.get_doc(
		{
			"doctype": "Livro Enrollment",
			"course": course,
			"user": user,
			"status": "Enrolled",
			"enrolled_on": now_datetime(),
			"progress": 0,
		}
	)
	doc.insert(ignore_permissions=True)
	return doc.name


@frappe.whitelist()
def enroll(course: str):
	course = _resolve_course(course)
	if not can_enroll_course(course):
		frappe.throw(_("You cannot enroll in this course."), frappe.PermissionError)
	_ensure_enrollment(course)
	_recompute_progress(course)
	return get_course(course)


@frappe.whitelist()
def unenroll(course: str):
	course = _resolve_course(course)
	name = frappe.db.exists("Livro Enrollment", {"course": course, "user": frappe.session.user})
	if name:
		frappe.delete_doc("Livro Enrollment", name, ignore_permissions=True, delete_permanently=True)
	return {"unenrolled": course}


@frappe.whitelist()
def get_my_enrollments():
	rows = frappe.get_all(
		"Livro Enrollment",
		filters={"user": frappe.session.user},
		fields=["name", "course", "status", "progress", "enrolled_on", "completed_on"],
		order_by="modified desc",
	)
	if not rows:
		return []
	courses = frappe.get_all(
		"Livro Course",
		filters={"name": ["in", [r["course"] for r in rows]]},
		fields=["name", "course_name", "course_key", "icon", "summary", "status"],
	)
	course_map = {c["name"]: c for c in courses}
	for r in rows:
		r["course_info"] = course_map.get(r["course"])
	return rows


def _mark_lesson_complete(lesson_doc):
	course = lesson_doc.course
	_ensure_enrollment(course)
	user = frappe.session.user
	if not frappe.db.exists("Livro Lesson Progress", {"lesson": lesson_doc.name, "user": user}):
		enrollment = frappe.db.exists("Livro Enrollment", {"course": course, "user": user})
		frappe.get_doc(
			{
				"doctype": "Livro Lesson Progress",
				"enrollment": enrollment,
				"course": course,
				"user": user,
				"lesson": lesson_doc.name,
				"completed_on": now_datetime(),
			}
		).insert(ignore_permissions=True)
	return _recompute_progress(course, user)


@frappe.whitelist()
def complete_lesson(lesson: str):
	lesson_doc = frappe.get_doc("Livro Lesson", lesson)
	ensure_can_learn(lesson_doc.course)
	progress = _mark_lesson_complete(lesson_doc)
	return {"completed": lesson, "progress": progress}


@frappe.whitelist()
def uncomplete_lesson(lesson: str):
	lesson_doc = frappe.get_doc("Livro Lesson", lesson)
	ensure_can_learn(lesson_doc.course)
	user = frappe.session.user
	name = frappe.db.exists("Livro Lesson Progress", {"lesson": lesson, "user": user})
	if name:
		frappe.delete_doc("Livro Lesson Progress", name, ignore_permissions=True, delete_permanently=True)
	progress = _recompute_progress(lesson_doc.course, user)
	return {"uncompleted": lesson, "progress": progress}


@frappe.whitelist()
def get_course_statistics(course: str):
	"""Enrollment and progress analytics for course authors (Edit+ only)."""
	course = _resolve_course(course)
	ensure_can_edit_course(course)

	published = _published_lesson_names(course)
	total_lessons = len(published)

	enrollments = frappe.get_all(
		"Livro Enrollment",
		filters={"course": course},
		fields=["name", "user", "status", "progress", "enrolled_on", "completed_on"],
		order_by="enrolled_on desc",
	)

	users = _users_info([e["user"] for e in enrollments]) if enrollments else {}

	lesson_titles: dict[str, str] = {}
	if published:
		for row in frappe.get_all(
			"Livro Lesson", filters={"name": ["in", published]}, fields=["name", "title"]
		):
			lesson_titles[row["name"]] = row["title"]

	completion_counts: dict[str, int] = {}
	if published:
		for row in frappe.get_all(
			"Livro Lesson Progress",
			filters={"course": course, "lesson": ["in", published]},
			fields=["lesson", "count(name) as completions"],
			group_by="lesson",
		):
			completion_counts[row["lesson"]] = row["completions"]

	total_enrollments = len(enrollments)
	completed = sum(1 for e in enrollments if e["status"] == "Completed")
	in_progress = total_enrollments - completed
	avg_progress = (
		round(sum(float(e["progress"] or 0) for e in enrollments) / total_enrollments, 1)
		if total_enrollments
		else 0.0
	)
	completion_rate = round((completed / total_enrollments) * 100, 1) if total_enrollments else 0.0

	# Per-user completed-lesson counts in one grouped query (was N+1 db.count).
	progress_counts: dict[str, int] = {}
	if enrollments:
		for row in frappe.get_all(
			"Livro Lesson Progress",
			filters={"course": course, "user": ["in", [e["user"] for e in enrollments]]},
			fields=["user", "count(name) as done"],
			group_by="user",
		):
			progress_counts[row["user"]] = row["done"]

	learners = []
	for e in enrollments:
		info = users.get(e["user"]) or {}
		lessons_done = progress_counts.get(e["user"], 0)
		learners.append(
			{
				"user": e["user"],
				"full_name": info.get("full_name", e["user"]),
				"user_image": info.get("user_image"),
				"status": e["status"],
				"progress": float(e["progress"] or 0),
				"enrolled_on": e["enrolled_on"],
				"completed_on": e["completed_on"],
				"lessons_completed": lessons_done,
			}
		)

	lesson_stats = []
	for lid in published:
		cnt = completion_counts.get(lid, 0)
		rate = round((cnt / total_enrollments) * 100, 1) if total_enrollments else 0.0
		lesson_stats.append(
			{
				"lesson": lid,
				"title": lesson_titles.get(lid, lid),
				"completions": cnt,
				"completion_rate": rate,
			}
		)

	quiz_attempts = frappe.db.count("Livro Quiz Attempt", {"course": course})

	return {
		"summary": {
			"total_enrollments": total_enrollments,
			"completed": completed,
			"in_progress": in_progress,
			"average_progress": avg_progress,
			"completion_rate": completion_rate,
			"published_lessons": total_lessons,
			"quiz_attempts": quiz_attempts,
		},
		"learners": learners,
		"lessons": lesson_stats,
	}
