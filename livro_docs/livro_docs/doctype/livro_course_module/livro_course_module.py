# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class LivroCourseModule(Document):
	def on_trash(self):
		"""Delete lessons that belong to this module."""
		lessons = frappe.get_all("Livro Lesson", filters={"module": self.name}, pluck="name")
		for lesson in lessons:
			frappe.delete_doc("Livro Lesson", lesson, ignore_permissions=True, delete_permanently=True)
