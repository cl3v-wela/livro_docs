# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

from livro_docs.livro_docs.doctype.livro_page.livro_page import extract_plain_text

MAX_CONTENT_TEXT = 100000


class LivroLesson(Document):
	def validate(self):
		self.sync_content_text()

	def sync_content_text(self):
		self.content_text = extract_plain_text(self.content)[:MAX_CONTENT_TEXT]

	def on_trash(self):
		"""Remove learner progress and the attached quiz."""
		frappe.db.delete("Livro Lesson Progress", {"lesson": self.name})
		if self.quiz and frappe.db.exists("Livro Quiz", self.quiz):
			frappe.delete_doc("Livro Quiz", self.quiz, ignore_permissions=True, delete_permanently=True)
