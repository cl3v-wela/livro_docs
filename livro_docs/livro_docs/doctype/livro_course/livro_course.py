# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import re

import frappe
from frappe.model.document import Document


class LivroCourse(Document):
	def validate(self):
		self.normalize_key()

	def normalize_key(self):
		"""Course keys are uppercase, alphanumeric and used in URLs."""
		if not self.course_key:
			return
		key = self.course_key.strip().upper().replace(" ", "-")
		if not re.fullmatch(r"[A-Z0-9\-]+", key):
			frappe.throw("Course Key may only contain letters, numbers and hyphens.")
		self.course_key = key

	def on_trash(self):
		"""Cascade delete curriculum, quizzes and learner records."""
		modules = frappe.get_all("Livro Course Module", filters={"course": self.name}, pluck="name")
		lessons = frappe.get_all("Livro Lesson", filters={"course": self.name}, pluck="name")
		quizzes = frappe.get_all("Livro Quiz", filters={"course": self.name}, pluck="name")

		for dt in ("Livro Lesson Progress", "Livro Quiz Attempt", "Livro Enrollment"):
			frappe.db.delete(dt, {"course": self.name})
		for lesson in lessons:
			frappe.delete_doc("Livro Lesson", lesson, ignore_permissions=True, delete_permanently=True)
		for quiz in quizzes:
			frappe.delete_doc("Livro Quiz", quiz, ignore_permissions=True, delete_permanently=True)
		for module in modules:
			frappe.delete_doc("Livro Course Module", module, ignore_permissions=True, delete_permanently=True)
