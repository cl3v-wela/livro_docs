# Copyright (c) 2026, cl3v and contributors
# For license information, please see license.txt

import json

import frappe
from frappe.model.document import Document

MAX_CONTENT_TEXT = 100000


class LivroPage(Document):
	def validate(self):
		self.sync_content_text()
		self.validate_hierarchy()

	def sync_content_text(self):
		self.content_text = extract_plain_text(self.content)[:MAX_CONTENT_TEXT]

	def validate_hierarchy(self):
		"""Prevent a page from being its own ancestor and keep parents in-space."""
		if not self.parent_page:
			return

		if self.parent_page == self.name:
			frappe.throw("A page cannot be its own parent.")

		parent_space = frappe.db.get_value("Livro Page", self.parent_page, "space")
		if parent_space and parent_space != self.space:
			frappe.throw("The parent page must belong to the same space.")

		seen = {self.name}
		ancestor = self.parent_page
		while ancestor:
			if ancestor in seen:
				frappe.throw("Cyclic page hierarchy detected.")
			seen.add(ancestor)
			ancestor = frappe.db.get_value("Livro Page", ancestor, "parent_page")

	def on_trash(self):
		"""Remove linked records, then re-parent direct children."""
		for dt in (
			"Livro Watcher",
			"Livro Favorite",
			"Livro Page Version",
			"Livro Page Comment",
		):
			frappe.db.delete(dt, {"page": self.name})

		for file_name in frappe.get_all(
			"File",
			filters={"attached_to_doctype": "Livro Page", "attached_to_name": self.name},
			pluck="name",
		):
			frappe.delete_doc("File", file_name, ignore_permissions=True, force=True)

		children = frappe.get_all(
			"Livro Page", filters={"parent_page": self.name}, pluck="name"
		)
		for child in children:
			frappe.db.set_value("Livro Page", child, "parent_page", self.parent_page)


def extract_plain_text(content: str | None) -> str:
	"""Flatten a TipTap/ProseMirror JSON document into searchable plain text."""
	if not content:
		return ""

	try:
		data = json.loads(content) if isinstance(content, str) else content
	except (ValueError, TypeError):
		return content if isinstance(content, str) else ""

	parts: list[str] = []

	def walk(node):
		if isinstance(node, dict):
			if node.get("type") == "text" and node.get("text"):
				parts.append(node["text"])
			for child in node.get("content") or []:
				walk(child)
		elif isinstance(node, list):
			for item in node:
				walk(item)

	walk(data)
	return " ".join(parts).strip()
