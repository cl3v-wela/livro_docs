# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class LivroPageComment(Document):
	def validate(self):
		if not (self.content or "").strip():
			frappe.throw("Comment cannot be empty.")

		if self.reply_to:
			parent_page = frappe.db.get_value("Livro Page Comment", self.reply_to, "page")
			if parent_page and parent_page != self.page:
				frappe.throw("A reply must belong to the same page as its parent comment.")
