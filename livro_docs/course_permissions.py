"""Permission checks for Livro Courses (LMS).

Two access dimensions:

* Authoring - View/Edit/Admin course levels via `course_permissions` child rows,
  course owner, and System Manager. Unlike spaces, unrestricted courses do not
  grant Edit to everyone; only the owner (Admin) and explicit permission rows
  may author content.
* Learning - who may consume a course's curriculum and enroll. A learner may
  access a course when it is Published and either self-enrollment is Open, they
  are already enrolled, or they can view a restricted course. Authors can always
  preview (including drafts).
"""

import frappe
from frappe import _

from livro_docs.permissions import LEVEL_RANK, _match_principal, _max_level, is_site_admin


def _user_roles() -> set[str]:
	return set(frappe.get_roles())


def prime_course_cache(course_names) -> None:
	"""Prefetch enrollments + permission rows for a batch of courses.

	List endpoints filter permissions in Python; without this each course would
	trigger its own ``is_enrolled`` and ``get_course_permission_rows`` queries
	(N+1). Priming collapses that to two queries per request. The cache lives on
	``frappe.local`` so it is per-request and never leaks across users.
	"""
	names = [n for n in course_names if n]
	user = frappe.session.user

	enrolled: set[str] = set()
	if user != "Guest" and names:
		enrolled = set(
			frappe.get_all(
				"Livro Enrollment",
				filters={"course": ["in", names], "user": user},
				pluck="course",
			)
		)

	perm_rows: dict[str, list[dict]] = {}
	if names:
		for r in frappe.get_all(
			"Livro Course Permission",
			filters={"parent": ["in", names]},
			fields=["parent", "user", "role", "level"],
		):
			perm_rows.setdefault(r["parent"], []).append(r)

	frappe.local.livro_course_cache = {
		"user": user,
		"primed": set(names),
		"enrolled": enrolled,
		"perm_rows": perm_rows,
	}


def _course_cache() -> dict | None:
	cache = getattr(frappe.local, "livro_course_cache", None)
	if cache and cache.get("user") == frappe.session.user:
		return cache
	return None


def get_course_meta(course_name: str) -> dict:
	if not course_name:
		return {}
	return (
		frappe.db.get_value(
			"Livro Course",
			course_name,
			["name", "is_restricted", "owner", "status", "enrollment_type"],
			as_dict=True,
		)
		or {}
	)


def get_course_permission_rows(course_name: str) -> list[dict]:
	cache = _course_cache()
	if cache and course_name in cache["primed"]:
		return cache["perm_rows"].get(course_name, [])
	return frappe.get_all(
		"Livro Course Permission",
		filters={"parent": course_name},
		fields=["user", "role", "level"],
	)


def get_course_levels(course_name: str, meta: dict | None = None) -> set[str]:
	if is_site_admin():
		return {"View", "Edit", "Admin"}
	user = frappe.session.user
	if user == "Guest":
		return set()
	meta = meta if meta is not None else get_course_meta(course_name)
	if not meta:
		return set()

	levels: set[str] = set()
	if meta.get("owner") == user:
		levels.add("Admin")

	if not meta.get("is_restricted"):
		levels.add("View")
	else:
		roles = _user_roles()
		for row in get_course_permission_rows(course_name):
			if _match_principal(row, user, roles):
				levels.add(row["level"])

	return levels


def has_course_level(course_name: str, min_level: str, meta: dict | None = None) -> bool:
	return _max_level(get_course_levels(course_name, meta)) >= LEVEL_RANK[min_level]


def can_view_course(course_name: str, meta: dict | None = None) -> bool:
	return has_course_level(course_name, "View", meta)


def can_edit_course(course_name: str, meta: dict | None = None) -> bool:
	return has_course_level(course_name, "Edit", meta)


def can_admin_course(course_name: str, meta: dict | None = None) -> bool:
	return has_course_level(course_name, "Admin", meta)


def is_enrolled(course_name: str, user: str | None = None) -> bool:
	user = user or frappe.session.user
	if user == "Guest":
		return False
	cache = _course_cache()
	if cache and user == cache["user"] and course_name in cache["primed"]:
		return course_name in cache["enrolled"]
	return bool(frappe.db.exists("Livro Enrollment", {"course": course_name, "user": user}))


def _has_invite_access(course_name: str, meta: dict | None = None) -> bool:
	"""Whether the user was explicitly invited (owner or permission row)."""
	if is_site_admin():
		return True
	user = frappe.session.user
	if user == "Guest":
		return False
	meta = meta if meta is not None else get_course_meta(course_name)
	if not meta:
		return False
	if meta.get("owner") == user:
		return True
	if not meta.get("is_restricted"):
		return False
	roles = _user_roles()
	for row in get_course_permission_rows(course_name):
		if _match_principal(row, user, roles):
			return True
	return False


def can_learn_course(course_name: str, meta: dict | None = None) -> bool:
	"""Whether the current user may consume the course curriculum."""
	meta = meta if meta is not None else get_course_meta(course_name)
	if not meta:
		return False
	if can_edit_course(course_name, meta):
		return True
	if meta.get("status") != "Published":
		return False
	if is_enrolled(course_name):
		return True
	if meta.get("enrollment_type") == "Open":
		return True
	return _has_invite_access(course_name, meta)


def can_enroll_course(course_name: str, meta: dict | None = None) -> bool:
	meta = meta if meta is not None else get_course_meta(course_name)
	if not meta or meta.get("status") != "Published":
		return False
	if frappe.session.user == "Guest":
		return False
	if is_enrolled(course_name):
		return True
	if meta.get("enrollment_type") == "Open":
		return True
	return _has_invite_access(course_name, meta)


def ensure_can_view_course(course_name: str):
	if can_learn_course(course_name):
		return
	frappe.throw(_("You do not have access to this course."), frappe.PermissionError)


def ensure_can_edit_course(course_name: str):
	if can_edit_course(course_name):
		return
	frappe.throw(_("You do not have permission to edit this course."), frappe.PermissionError)


def ensure_can_admin_course(course_name: str):
	if can_admin_course(course_name):
		return
	frappe.throw(_("You do not have permission to administer this course."), frappe.PermissionError)


def ensure_can_learn(course_name: str):
	ensure_can_view_course(course_name)


def enrich_course_flags(course: dict) -> dict:
	name = course["name"]
	meta = {
		"name": name,
		"is_restricted": course.get("is_restricted"),
		"owner": course.get("owner"),
		"status": course.get("status"),
		"enrollment_type": course.get("enrollment_type"),
	}
	course["can_view"] = can_view_course(name, meta)
	course["can_edit"] = can_edit_course(name, meta)
	course["can_admin"] = can_admin_course(name, meta)
	course["is_enrolled"] = is_enrolled(name)
	course["can_enroll"] = can_enroll_course(name, meta)
	return course


def filter_accessible_courses(courses: list[dict]) -> list[dict]:
	"""Catalog visibility: authors see everything they can edit (incl. drafts);
	everyone else sees published courses they can learn."""
	prime_course_cache([c["name"] for c in courses])
	result = []
	for course in courses:
		name = course["name"]
		meta = {
			"name": name,
			"is_restricted": course.get("is_restricted"),
			"owner": course.get("owner"),
			"status": course.get("status"),
			"enrollment_type": course.get("enrollment_type"),
		}
		if can_edit_course(name, meta) or can_learn_course(name, meta):
			result.append(enrich_course_flags(course))
	return result
