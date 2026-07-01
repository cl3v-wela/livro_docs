# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class LivroEnrollment(Document):
	def validate(self):
		self.ensure_unique()

	def ensure_unique(self):
		existing = frappe.db.exists(
			"Livro Enrollment",
			{"course": self.course, "user": self.user, "name": ["!=", self.name or ""]},
		)
		if existing:
			frappe.throw("This user is already enrolled in the course.")

	def on_trash(self):
		frappe.db.delete("Livro Lesson Progress", {"enrollment": self.name})
		frappe.db.delete("Livro Quiz Attempt", {"enrollment": self.name})
