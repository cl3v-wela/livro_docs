"""Realtime publishing for Livro Docs.

Events are emitted to Frappe's per-DocType socket.io rooms so the SPA can
subscribe with `doctype_subscribe` and invalidate its caches. Live presence
(who is viewing a page) is handled entirely by Frappe's built-in
`doc_open` / `doc_close` -> `doc_viewers` mechanism, so it needs no code here.
"""

import frappe
from frappe.realtime import get_doctype_room

PAGE_UPDATE = "livro_page_update"
PAGE_DELETE = "livro_page_delete"
COMMENT_UPDATE = "livro_comment_update"


def on_page_change(doc, method=None):
	"""Notify clients that a page was created or updated."""
	frappe.publish_realtime(
		PAGE_UPDATE,
		{
			"page": doc.name,
			"space": doc.space,
			"parent_page": doc.parent_page,
			"title": doc.title,
			"modified": str(doc.modified) if doc.modified else None,
			"modified_by": doc.modified_by,
		},
		room=get_doctype_room("Livro Page"),
		after_commit=True,
	)


def on_page_delete(doc, method=None):
	"""Notify clients that a page was removed."""
	frappe.publish_realtime(
		PAGE_DELETE,
		{"page": doc.name, "space": doc.space, "parent_page": doc.parent_page},
		room=get_doctype_room("Livro Page"),
		after_commit=True,
	)


def on_comment_change(doc, method=None):
	"""Notify clients that a page's comments changed."""
	frappe.publish_realtime(
		COMMENT_UPDATE,
		{"page": doc.page, "comment": doc.name},
		room=get_doctype_room("Livro Page Comment"),
		after_commit=True,
	)
