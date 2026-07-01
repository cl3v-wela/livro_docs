# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import re

import frappe
from frappe.model.document import Document


class LivroSpace(Document):
	def validate(self):
		self.normalize_key()

	def normalize_key(self):
		"""Space keys are uppercase, alphanumeric and used in URLs."""
		if not self.space_key:
			return
		key = self.space_key.strip().upper().replace(" ", "-")
		if not re.fullmatch(r"[A-Z0-9\-]+", key):
			frappe.throw("Space Key may only contain letters, numbers and hyphens.")
		self.space_key = key
