"""API methods for the Livro Docs Next.js frontend.

The auth/connection helpers allow guest (needed for SPA bootstrap and login).
The docs API requires an authenticated user and respects page restrictions.
"""

import json

import frappe
from frappe import _
from frappe.utils import cint, now_datetime, time_diff_in_seconds

from livro_docs.permissions import (
    can_admin_space,
    can_edit_page,
    can_edit_space,
    can_restrict_page,
    can_view_page,
    ensure_can_admin_space,
    ensure_can_edit_page,
    ensure_can_edit_space,
    ensure_can_view_page,
    ensure_can_view_space,
    filter_accessible_spaces,
    filter_viewable_pages,
    is_site_admin,
    space_member_users,
)

# ---------------------------------------------------------------------------
# Auth / connection (guest-allowed) - required by the SPA shell
# ---------------------------------------------------------------------------


@frappe.whitelist(allow_guest=True)
def get_logged_user():
    """Return current user (Guest when not logged in). Required for SPA auth state."""
    return frappe.session.user


@frappe.whitelist(allow_guest=True)
def get_csrf_token():
    """Return CSRF token for cookie-session API calls from the SPA."""
    from frappe.sessions import get_csrf_token as _get_token

    return _get_token()


@frappe.whitelist(allow_guest=True)
def check_backend():
    """Return System Settings setup_complete. Safe for guest - used for connection status."""
    try:
        return frappe.db.get_value("System Settings", None, "setup_complete")
    except Exception:
        return None


@frappe.whitelist()
def get_auth_token(user=None):
    """Return API key/secret for the session user (Authorization: token header for API calls)."""
    user = user or frappe.session.user
    if user != frappe.session.user:
        frappe.throw("You can only generate tokens for your own account", frappe.PermissionError)
    user_doc = frappe.get_doc("User", user)
    if not user_doc.api_key:
        user_doc.api_key = frappe.generate_hash(length=15)
    api_secret = frappe.generate_hash(length=15)
    user_doc.api_secret = api_secret
    user_doc.save(ignore_permissions=True)
    return {"api_key": user_doc.api_key, "api_secret": api_secret}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _users_info(users: list[str]) -> dict[str, dict]:
    """Return {user: {name, full_name, image}} for the given user ids."""
    users = list({u for u in users if u and u != "Guest"})
    if not users:
        return {}
    rows = frappe.get_all(
        "User",
        filters={"name": ["in", users]},
        fields=["name", "full_name", "user_image"],
    )
    return {
        r["name"]: {
            "name": r["name"],
            "full_name": r.get("full_name") or r["name"],
            "image": r.get("user_image"),
        }
        for r in rows
    }


def _is_admin() -> bool:
    return is_site_admin()


def _format_restrictions(doc) -> list[dict]:
    users = [r.user for r in doc.restrictions if r.user]
    roles = [r.role for r in doc.restrictions if r.role]
    info = _users_info(users) if users else {}
    out = []
    for r in doc.restrictions:
        entry = {"level": r.level}
        if r.user:
            entry["user"] = r.user
            entry["full_name"] = (info.get(r.user) or {}).get("full_name", r.user)
        if r.role:
            entry["role"] = r.role
            entry["role_label"] = r.role
        out.append(entry)
    return out


def _format_space_permissions(doc) -> list[dict]:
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


def _space_members(doc) -> list[dict]:
    """Users with access to the space: owner first, then permission entries."""
    user_ids = [doc.owner] + [p.user for p in doc.permissions if p.user]
    seen: set[str] = set()
    ordered = [u for u in user_ids if u and u != "Guest" and not (u in seen or seen.add(u))]
    info = _users_info(ordered)
    levels = {p.user: p.level for p in doc.permissions if p.user}
    return [
        {
            "user": u,
            "full_name": (info.get(u) or {}).get("full_name", u),
            "image": (info.get(u) or {}).get("image"),
            "level": "Admin" if u == doc.owner else levels.get(u, "View"),
        }
        for u in ordered
    ]


def _ensure_can_view(doc):
    ensure_can_view_page(doc)


def _ensure_can_edit(doc):
    ensure_can_edit_page(doc)


def _can_edit(doc) -> bool:
    return can_edit_page(doc)


def _filter_viewable(items: list[dict]) -> list[dict]:
    return filter_viewable_pages(items)


def _extract_mentions(content) -> list[str]:
    """Collect user ids from TipTap `mention` nodes."""
    if not content:
        return []
    try:
        data = json.loads(content) if isinstance(content, str) else content
    except (ValueError, TypeError):
        return []
    ids: set[str] = set()

    def walk(node):
        if isinstance(node, dict):
            if node.get("type") == "mention":
                uid = (node.get("attrs") or {}).get("id")
                if uid:
                    ids.add(uid)
            for child in node.get("content") or []:
                walk(child)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(data)
    return list(ids)


# Node types that carry meaningful content even when there is no plain text
# (so a doc containing only an image/table is NOT considered blank).
_CONTENT_NODE_TYPES = {
    "image",
    "table",
    "horizontalRule",
    "codeBlock",
    "taskItem",
    "mention",
    "callout",
}


def _is_blank_content(content) -> bool:
    """True when a TipTap document has no text and no content-bearing nodes.

    Used as a safety net so an empty editor cannot blank out a page that still
    has content (a class of client bug that silently destroys user data).
    """
    if not content:
        return True
    try:
        data = json.loads(content) if isinstance(content, str) else content
    except (ValueError, TypeError):
        # Non-empty but unparseable - treat as NOT blank to avoid false wipes.
        return not str(content).strip()

    found = False

    def walk(node):
        nonlocal found
        if found:
            return
        if isinstance(node, dict):
            node_type = node.get("type")
            if node_type == "text" and (node.get("text") or "").strip():
                found = True
                return
            if node_type in _CONTENT_NODE_TYPES:
                found = True
                return
            for child in node.get("content") or []:
                walk(child)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(data)
    return not found


def _notify(users, subject: str, page: str, ntype: str = "Alert", actor: str = None):
    """Create Notification Log entries and push a realtime ping to each user."""
    actor = actor or frappe.session.user
    space = frappe.db.get_value("Livro Page", page, "space")
    for u in set(users):
        if not u or u == actor or u == "Guest":
            continue
        try:
            frappe.get_doc(
                {
                    "doctype": "Notification Log",
                    "subject": subject,
                    "for_user": u,
                    "type": ntype,
                    "document_type": "Livro Page",
                    "document_name": page,
                    "from_user": actor,
                }
            ).insert(ignore_permissions=True)
            frappe.publish_realtime(
                "livro_notification",
                {"page": page, "space": space, "subject": subject},
                user=u,
                after_commit=True,
            )
        except Exception:
            frappe.log_error(title="Livro notify failed")


def _auto_watch(page: str):
    user = frappe.session.user
    if user == "Guest":
        return
    if not frappe.db.exists("Livro Watcher", {"page": page, "user": user}):
        frappe.get_doc({"doctype": "Livro Watcher", "page": page, "user": user}).insert(
            ignore_permissions=True
        )


def _maybe_snapshot(doc):
    """Create or consolidate a version snapshot (max one per author per 5 min)."""
    user = frappe.session.user
    last = frappe.get_all(
        "Livro Page Version",
        filters={"page": doc.name},
        fields=["name", "creation", "snapshot_author"],
        order_by="creation desc",
        limit=1,
    )
    if last:
        l = last[0]
        if l["snapshot_author"] == user and time_diff_in_seconds(now_datetime(), l["creation"]) < 300:
            frappe.db.set_value(
                "Livro Page Version", l["name"], {"content": doc.content, "title": doc.title}
            )
            return
    frappe.get_doc(
        {
            "doctype": "Livro Page Version",
            "page": doc.name,
            "title": doc.title,
            "content": doc.content,
            "snapshot_author": user,
        }
    ).insert(ignore_permissions=True)


# ---------------------------------------------------------------------------
# Spaces
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_spaces(include_archived: int = 0):
    """List spaces the current user can view, with page counts."""
    filters = {} if int(include_archived or 0) else {"is_archived": 0}
    spaces = frappe.get_all(
        "Livro Space",
        filters=filters,
        fields=[
            "name",
            "space_name",
            "space_key",
            "icon",
            "description",
            "is_archived",
            "is_restricted",
            "owner",
        ],
        order_by="modified desc",
    )
    spaces = filter_accessible_spaces(spaces)
    _attach_space_page_counts(spaces)
    return spaces


def _attach_space_page_counts(spaces: list[dict]):
    if not spaces:
        return
    counts = frappe.get_all(
        "Livro Page",
        filters={"space": ["in", [s["name"] for s in spaces]]},
        fields=["space", "count(name) as page_count"],
        group_by="space",
    )
    count_map = {c["space"]: c["page_count"] for c in counts}
    for s in spaces:
        s["page_count"] = count_map.get(s["name"], 0)
        s.pop("owner", None)


SPACE_FIELDS = [
    "name",
    "space_name",
    "space_key",
    "icon",
    "description",
    "is_archived",
    "is_restricted",
    "owner",
]


@frappe.whitelist()
def get_spaces_page(include_archived: int = 0, limit: int = 5):
    """Return the first `limit` accessible spaces plus a has_more flag.

    Permissions are filtered in Python, so we scan the table in chunks and
    accumulate accessible rows until we have one more than requested (to know
    whether a further page exists) or the table is exhausted.
    """
    limit = cint(limit) or 5
    base_filters = {} if int(include_archived or 0) else {"is_archived": 0}

    accessible: list[dict] = []
    scanned = 0
    chunk = max(limit + 5, 20)
    need = limit + 1
    while len(accessible) < need:
        batch = frappe.get_all(
            "Livro Space",
            filters=base_filters,
            fields=SPACE_FIELDS,
            order_by="modified desc",
            limit_start=scanned,
            limit_page_length=chunk,
        )
        if not batch:
            break
        scanned += len(batch)
        accessible.extend(filter_accessible_spaces(batch))
        if len(batch) < chunk:
            break

    has_more = len(accessible) > limit
    items = accessible[:limit]
    _attach_space_page_counts(items)
    return {"items": items, "has_more": has_more}


@frappe.whitelist()
def get_space(name: str):
    if not frappe.db.exists("Livro Space", name):
        frappe.throw(_("Space {0} not found").format(name), frappe.DoesNotExistError)
    ensure_can_view_space(name)
    doc = frappe.get_doc("Livro Space", name)
    data = doc.as_dict()
    data["can_view"] = True
    data["can_edit"] = can_edit_space(name)
    data["can_admin"] = can_admin_space(name)
    if data["can_admin"]:
        data["permissions"] = _format_space_permissions(doc)
    else:
        data.pop("permissions", None)
    data["members"] = _space_members(doc)
    return data


@frappe.whitelist()
def create_space(space_name: str, space_key: str, icon: str = None, description: str = None, is_restricted: int = 1):
    doc = frappe.get_doc(
        {
            "doctype": "Livro Space",
            "space_name": space_name,
            "space_key": space_key,
            "icon": icon,
            "description": description,
            "is_restricted": 1 if int(is_restricted or 0) else 0,
        }
    )
    if doc.is_restricted:
        doc.append(
            "permissions",
            {"user": frappe.session.user, "level": "Admin"},
        )
    doc.insert()
    data = doc.as_dict()
    data["can_view"] = True
    data["can_edit"] = can_edit_space(doc.name)
    data["can_admin"] = can_admin_space(doc.name)
    data["permissions"] = _format_space_permissions(doc)
    return data


@frappe.whitelist()
def update_space(name: str, **kwargs):
    ensure_can_admin_space(name)
    doc = frappe.get_doc("Livro Space", name)
    for field in ("space_name", "icon", "description", "is_archived"):
        if field in kwargs and kwargs[field] is not None:
            doc.set(field, kwargs[field])
    doc.save()
    data = doc.as_dict()
    data["can_view"] = True
    data["can_edit"] = can_edit_space(name)
    data["can_admin"] = True
    data["permissions"] = _format_space_permissions(doc)
    return data


@frappe.whitelist()
def delete_space(name: str):
    ensure_can_admin_space(name)
    pages = frappe.get_all("Livro Page", filters={"space": name}, pluck="name")
    for page in pages:
        frappe.delete_doc("Livro Page", page, ignore_permissions=False, delete_permanently=True)
    frappe.delete_doc("Livro Space", name)
    return {"deleted": name}


@frappe.whitelist()
def set_space_permissions(name: str, is_restricted, permissions):
    ensure_can_admin_space(name)
    doc = frappe.get_doc("Livro Space", name)
    if isinstance(permissions, str):
        permissions = frappe.parse_json(permissions)
    doc.is_restricted = 1 if int(is_restricted or 0) else 0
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
    return get_space(name)


# ---------------------------------------------------------------------------
# Pages
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_page_tree(space: str):
    """Return a flat, ordered list of viewable pages for a space."""
    ensure_can_view_space(space)
    items = frappe.get_all(
        "Livro Page",
        filters={"space": space},
        fields=[
            "name",
            "title",
            "parent_page",
            "sort_order",
            "status",
            "modified",
            "is_restricted",
            "owner",
            "space",
        ],
        order_by="sort_order asc, title asc",
    )
    items = _filter_viewable(items)
    for i in items:
        i.pop("owner", None)
        i.pop("space", None)
    return items


@frappe.whitelist()
def get_page(name: str):
    """Return a full page document plus collaboration metadata."""
    if not frappe.db.exists("Livro Page", name):
        frappe.throw(_("Page {0} not found").format(name), frappe.DoesNotExistError)
    doc = frappe.get_doc("Livro Page", name)
    _ensure_can_view(doc)

    data = doc.as_dict()
    user = frappe.session.user
    info = _users_info([doc.owner, doc.modified_by] + [r.user for r in doc.restrictions if r.user])
    data["owner_info"] = info.get(doc.owner)
    data["modified_by_info"] = info.get(doc.modified_by)
    data["labels"] = [l.label for l in doc.labels]
    data["restrictions"] = _format_restrictions(doc)
    data["can_edit"] = _can_edit(doc)
    data["can_restrict"] = can_restrict_page(doc)
    data["is_favorite"] = bool(frappe.db.exists("Livro Favorite", {"page": name, "user": user}))
    data["is_watching"] = bool(frappe.db.exists("Livro Watcher", {"page": name, "user": user}))
    return data


@frappe.whitelist()
def create_page(space: str, title: str = None, parent_page: str = None, content: str = None):
    ensure_can_edit_space(space)
    if parent_page:
        parent_space = frappe.db.get_value("Livro Page", parent_page, "space")
        if parent_space and parent_space != space:
            frappe.throw(_("Parent page must belong to the same space."))
        parent_doc = frappe.get_doc("Livro Page", parent_page)
        ensure_can_view_page(parent_doc)

    sort_order = frappe.db.count("Livro Page", {"space": space, "parent_page": parent_page or ""})
    doc = frappe.get_doc(
        {
            "doctype": "Livro Page",
            "space": space,
            "title": title or "Untitled",
            "parent_page": parent_page,
            "content": content,
            "sort_order": sort_order,
            "status": "Published",
        }
    )
    doc.insert()
    _auto_watch(doc.name)
    return doc.as_dict()


@frappe.whitelist()
def update_page(name: str, title: str = None, content: str = None, status: str = None, allow_blank: int = 0):
    doc = frappe.get_doc("Livro Page", name)
    _ensure_can_edit(doc)

    # Safety net against data loss: never let a blank document overwrite a page
    # that still has content. An empty autosave is almost always a client bug
    # (e.g. an editor that emitted before its content finished loading), not a
    # deliberate action. Callers that truly intend to clear a page must pass
    # allow_blank=1.
    if (
        content is not None
        and not cint(allow_blank)
        and _is_blank_content(content)
        and not _is_blank_content(doc.content)
    ):
        frappe.logger("livro_docs").warning(
            f"Ignored blank content overwrite for Livro Page {name} by {frappe.session.user}"
        )
        content = None

    old_mentions = set(_extract_mentions(doc.content))
    content_changed = content is not None and content != (doc.content or "")

    if title is not None:
        doc.title = title
    if content is not None:
        doc.content = content
    if status is not None:
        doc.status = status
    doc.save()

    if content_changed:
        _maybe_snapshot(doc)
        new_mentions = set(_extract_mentions(content))
        added = new_mentions - old_mentions
        if added:
            actor = (_users_info([frappe.session.user]).get(frappe.session.user) or {}).get(
                "full_name", frappe.session.user
            )
            _notify(added, f"{actor} mentioned you in “{doc.title}”", doc.name, "Mention")

    return {
        "name": doc.name,
        "title": doc.title,
        "status": doc.status,
        "modified": doc.modified,
        "modified_by": doc.modified_by,
    }


@frappe.whitelist()
def move_page(name: str, parent_page: str = None, sort_order: int = None):
    doc = frappe.get_doc("Livro Page", name)
    _ensure_can_edit(doc)
    doc.parent_page = parent_page or None
    if sort_order is not None:
        doc.sort_order = int(sort_order)
    doc.save()
    return {"name": doc.name, "parent_page": doc.parent_page, "sort_order": doc.sort_order}


@frappe.whitelist()
def delete_page(name: str):
    doc = frappe.get_doc("Livro Page", name)
    _ensure_can_edit(doc)
    frappe.delete_doc("Livro Page", name)
    return {"deleted": name}


@frappe.whitelist()
def duplicate_page(name: str):
    """Create a copy of a page (content, labels) as a sibling."""
    src = frappe.get_doc("Livro Page", name)
    _ensure_can_view(src)
    ensure_can_edit_space(src.space)
    copy = frappe.get_doc(
        {
            "doctype": "Livro Page",
            "space": src.space,
            "title": f"{src.title} (copy)",
            "parent_page": src.parent_page,
            "content": src.content,
            "status": "Draft",
            "labels": [{"label": l.label} for l in src.labels],
        }
    )
    copy.insert()
    _auto_watch(copy.name)
    return copy.as_dict()


@frappe.whitelist()
def get_breadcrumbs(page: str):
    if not frappe.db.exists("Livro Page", page):
        return []
    doc = frappe.get_doc("Livro Page", page)
    if not can_view_page(doc):
        return []
    crumbs = []
    current = page
    seen = set()
    while current and current not in seen:
        seen.add(current)
        row = frappe.db.get_value(
            "Livro Page", current, ["name", "title", "parent_page"], as_dict=True
        )
        if not row:
            break
        crumbs.append({"name": row["name"], "title": row["title"]})
        current = row["parent_page"]
    crumbs.reverse()
    return crumbs


@frappe.whitelist()
def get_recent_pages(limit: int = 12):
    """Recently modified pages the current user can view."""
    items = frappe.get_all(
        "Livro Page",
        fields=["name", "title", "space", "modified", "is_restricted", "owner"],
        order_by="modified desc",
        limit_page_length=int(limit) * 3,
    )
    viewable = _filter_viewable(items)[: int(limit)]
    for i in viewable:
        i.pop("owner", None)
        i.pop("is_restricted", None)
    return viewable


# ---------------------------------------------------------------------------
# Labels
# ---------------------------------------------------------------------------


@frappe.whitelist()
def set_page_labels(page: str, labels):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_edit(doc)
    if isinstance(labels, str):
        labels = frappe.parse_json(labels)
    seen = []
    doc.labels = []
    for raw in labels or []:
        label = (raw or "").strip()
        if label and label.lower() not in [s.lower() for s in seen]:
            seen.append(label)
            doc.append("labels", {"label": label})
    doc.save()
    return [l.label for l in doc.labels]


@frappe.whitelist()
def get_all_labels(space: str = None):
    filters = {}
    if space:
        ensure_can_view_space(space)
        pages = frappe.get_all(
            "Livro Page",
            filters={"space": space},
            fields=["name", "is_restricted", "owner", "space"],
        )
        page_names = [p["name"] for p in _filter_viewable(pages)]
        if not page_names:
            return []
        filters["parent"] = ["in", page_names]
    rows = frappe.get_all(
        "Livro Label", filters=filters, fields=["label", "count(name) as count"], group_by="label"
    )
    return sorted(rows, key=lambda r: r["label"].lower())


@frappe.whitelist()
def list_pages_by_label(label: str, space: str = None):
    if space:
        ensure_can_view_space(space)
    page_names = frappe.get_all("Livro Label", filters={"label": label}, pluck="parent")
    if not page_names:
        return []
    filters = {"name": ["in", page_names]}
    if space:
        filters["space"] = space
    items = frappe.get_all(
        "Livro Page",
        filters=filters,
        fields=["name", "title", "space", "modified", "is_restricted", "owner"],
        order_by="modified desc",
    )
    viewable = _filter_viewable(items)
    for i in viewable:
        i.pop("owner", None)
    return viewable


# ---------------------------------------------------------------------------
# Versions
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_versions(page: str):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_view(doc)
    versions = frappe.get_all(
        "Livro Page Version",
        filters={"page": page},
        fields=["name", "title", "snapshot_author", "creation"],
        order_by="creation desc",
    )
    info = _users_info([v["snapshot_author"] for v in versions])
    for v in versions:
        v["author_info"] = info.get(v["snapshot_author"])
    return versions


@frappe.whitelist()
def get_version(name: str):
    v = frappe.get_doc("Livro Page Version", name)
    page = frappe.get_doc("Livro Page", v.page)
    _ensure_can_view(page)
    return v.as_dict()


@frappe.whitelist()
def restore_version(name: str):
    v = frappe.get_doc("Livro Page Version", name)
    doc = frappe.get_doc("Livro Page", v.page)
    _ensure_can_edit(doc)
    doc.title = v.title
    doc.content = v.content
    doc.save()
    _maybe_snapshot(doc)
    return get_page(doc.name)


# ---------------------------------------------------------------------------
# Attachments (Frappe File)
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_attachments(page: str):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_view(doc)
    files = frappe.get_all(
        "File",
        filters={"attached_to_doctype": "Livro Page", "attached_to_name": page},
        fields=["name", "file_name", "file_url", "file_size", "is_private", "owner", "creation"],
        order_by="creation desc",
    )
    info = _users_info([f["owner"] for f in files])
    for f in files:
        f["owner_info"] = info.get(f["owner"])
    return files


@frappe.whitelist()
def delete_attachment(name: str):
    file_doc = frappe.get_doc("File", name)
    if file_doc.attached_to_doctype == "Livro Page":
        page = frappe.get_doc("Livro Page", file_doc.attached_to_name)
        _ensure_can_edit(page)
    frappe.delete_doc("File", name)
    return {"deleted": name}


# ---------------------------------------------------------------------------
# Favorites & Watchers
# ---------------------------------------------------------------------------


@frappe.whitelist()
def toggle_favorite(page: str):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_view(doc)
    user = frappe.session.user
    existing = frappe.db.exists("Livro Favorite", {"page": page, "user": user})
    if existing:
        frappe.delete_doc("Livro Favorite", existing, ignore_permissions=True)
        return {"favorited": False}
    frappe.get_doc({"doctype": "Livro Favorite", "page": page, "user": user}).insert(
        ignore_permissions=True
    )
    return {"favorited": True}


@frappe.whitelist()
def get_favorites():
    user = frappe.session.user
    page_names = frappe.get_all("Livro Favorite", filters={"user": user}, pluck="page")
    if not page_names:
        return []
    items = frappe.get_all(
        "Livro Page",
        filters={"name": ["in", page_names]},
        fields=["name", "title", "space", "modified", "is_restricted", "owner"],
        order_by="modified desc",
    )
    viewable = _filter_viewable(items)
    for i in viewable:
        i.pop("owner", None)
    return viewable


@frappe.whitelist()
def toggle_watch(page: str):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_view(doc)
    user = frappe.session.user
    existing = frappe.db.exists("Livro Watcher", {"page": page, "user": user})
    if existing:
        frappe.delete_doc("Livro Watcher", existing, ignore_permissions=True)
        return {"watching": False}
    frappe.get_doc({"doctype": "Livro Watcher", "page": page, "user": user}).insert(
        ignore_permissions=True
    )
    return {"watching": True}


# ---------------------------------------------------------------------------
# Restrictions
# ---------------------------------------------------------------------------


@frappe.whitelist()
def set_page_restrictions(page: str, is_restricted, restrictions):
    doc = frappe.get_doc("Livro Page", page)
    if not can_restrict_page(doc):
        frappe.throw(_("You do not have permission to change page restrictions."), frappe.PermissionError)
    if isinstance(restrictions, str):
        restrictions = frappe.parse_json(restrictions)
    doc.is_restricted = 1 if int(is_restricted or 0) else 0
    doc.restrictions = []
    if doc.is_restricted:
        for r in restrictions or []:
            user = r.get("user")
            role = r.get("role")
            if user or role:
                doc.append(
                    "restrictions",
                    {"user": user, "role": role, "level": r.get("level") or "View"},
                )
    doc.save()
    return get_page(page)


# ---------------------------------------------------------------------------
# Search
# ---------------------------------------------------------------------------


@frappe.whitelist()
def search(query: str, space: str = None, limit: int = 20):
    query = (query or "").strip()
    if not query:
        return []

    like = f"%{query}%"
    conditions = ["(p.title LIKE %(like)s OR p.content_text LIKE %(like)s)"]
    params = {"like": like, "limit": int(limit) * 2}
    if space:
        conditions.append("p.space = %(space)s")
        params["space"] = space

    rows = frappe.db.sql(
        f"""
        SELECT p.name, p.title, p.space, p.content_text, p.modified, p.is_restricted, p.owner
        FROM `tabLivro Page` p
        WHERE {" AND ".join(conditions)}
        ORDER BY p.modified DESC
        LIMIT %(limit)s
        """,
        params,
        as_dict=True,
    )
    rows = _filter_viewable(rows)[: int(limit)]

    q_lower = query.lower()
    for r in rows:
        text = r.pop("content_text", "") or ""
        r.pop("owner", None)
        r.pop("is_restricted", None)
        idx = text.lower().find(q_lower)
        if idx == -1:
            r["snippet"] = text[:160]
        else:
            start = max(0, idx - 60)
            r["snippet"] = ("..." if start else "") + text[start : idx + 100]
    return rows


# ---------------------------------------------------------------------------
# Comments
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_comments(page: str):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_view(doc)
    comments = frappe.get_all(
        "Livro Page Comment",
        filters={"page": page},
        fields=["name", "content", "owner", "creation", "reply_to"],
        order_by="creation asc",
    )
    info = _users_info([c["owner"] for c in comments])
    for c in comments:
        c["author"] = info.get(c["owner"], {"name": c["owner"], "full_name": c["owner"], "image": None})
    return comments


@frappe.whitelist()
def add_comment(page: str, content: str, reply_to: str = None):
    doc = frappe.get_doc("Livro Page", page)
    _ensure_can_view(doc)
    comment_doc = frappe.get_doc(
        {
            "doctype": "Livro Page Comment",
            "page": page,
            "content": content,
            "reply_to": reply_to,
        }
    )
    comment_doc.insert()
    _auto_watch(page)

    page_doc = frappe.db.get_value("Livro Page", page, ["title"], as_dict=True)
    actor = (_users_info([frappe.session.user]).get(frappe.session.user) or {}).get(
        "full_name", frappe.session.user
    )
    watchers = frappe.get_all("Livro Watcher", filters={"page": page}, pluck="user")
    _notify(
        watchers,
        f"{actor} commented on “{page_doc.title if page_doc else page}”",
        page,
        "Alert",
    )

    info = _users_info([comment_doc.owner])
    result = comment_doc.as_dict()
    result["author"] = info.get(comment_doc.owner, {"name": comment_doc.owner, "full_name": comment_doc.owner, "image": None})
    return result


@frappe.whitelist()
def delete_comment(name: str):
    page = frappe.db.get_value("Livro Page Comment", name, "page")
    if page:
        page_doc = frappe.get_doc("Livro Page", page)
        _ensure_can_view(page_doc)
    comment = frappe.get_doc("Livro Page Comment", name)
    space_name = frappe.db.get_value("Livro Page", page, "space") if page else None
    if comment.owner != frappe.session.user and not is_site_admin() and not (
        space_name and can_admin_space(space_name)
    ):
        frappe.throw(_("You can only delete your own comments."), frappe.PermissionError)
    frappe.delete_doc("Livro Page Comment", name)
    return {"deleted": name}


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_notifications(limit: int = 30):
    user = frappe.session.user
    rows = frappe.get_all(
        "Notification Log",
        filters={"for_user": user, "document_type": "Livro Page"},
        fields=["name", "subject", "read", "creation", "document_name", "from_user", "type"],
        order_by="creation desc",
        limit_page_length=int(limit),
    )
    pages = list({r["document_name"] for r in rows if r["document_name"]})
    space_map = {}
    if pages:
        for p in frappe.get_all("Livro Page", filters={"name": ["in", pages]}, fields=["name", "space"]):
            space_map[p["name"]] = p["space"]
    info = _users_info([r["from_user"] for r in rows])
    for r in rows:
        r["space"] = space_map.get(r["document_name"])
        r["from_user_info"] = info.get(r["from_user"])
    return rows


@frappe.whitelist()
def get_unread_notification_count():
    return frappe.db.count(
        "Notification Log",
        {"for_user": frappe.session.user, "document_type": "Livro Page", "read": 0},
    )


@frappe.whitelist()
def mark_notification_read(name: str):
    if frappe.db.get_value("Notification Log", name, "for_user") == frappe.session.user:
        frappe.db.set_value("Notification Log", name, "read", 1)
    return {"ok": True}


@frappe.whitelist()
def mark_all_notifications_read():
    frappe.db.set_value(
        "Notification Log",
        {"for_user": frappe.session.user, "document_type": "Livro Page", "read": 0},
        "read",
        1,
        update_modified=False,
    )
    return {"ok": True}


# ---------------------------------------------------------------------------
# Mentions
# ---------------------------------------------------------------------------


@frappe.whitelist()
def get_mentionable_users(query: str = "", limit: int = 8, space: str = None):
    query = (query or "").strip()
    filters = [["User", "enabled", "=", 1], ["User", "user_type", "=", "System User"]]
    or_filters = None
    if query:
        like = f"%{query}%"
        or_filters = [["full_name", "like", like], ["name", "like", like]]
    rows = frappe.get_all(
        "User",
        filters=filters,
        or_filters=or_filters,
        fields=["name", "full_name", "user_image"],
        limit_page_length=int(limit) * 3 if space else int(limit),
        order_by="full_name asc",
    )
    allowed = space_member_users(space) if space else None
    result = []
    for r in rows:
        if r["name"] in ("Guest", "Administrator"):
            continue
        if allowed is not None and r["name"] not in allowed:
            continue
        result.append(
            {"id": r["name"], "label": r.get("full_name") or r["name"], "image": r.get("user_image")}
        )
        if len(result) >= int(limit):
            break
    return result


@frappe.whitelist()
def get_assignable_roles(query: str = "", limit: int = 20):
    """Return Frappe roles for permission pickers."""
    query = (query or "").strip()
    filters = {"disabled": 0}
    or_filters = None
    if query:
        like = f"%{query}%"
        or_filters = [["name", "like", like]]
    rows = frappe.get_all(
        "Role",
        filters=filters,
        or_filters=or_filters,
        fields=["name"],
        limit_page_length=int(limit),
        order_by="name asc",
    )
    skip = {"Guest", "All", "Desk User"}
    return [{"id": r["name"], "label": r["name"]} for r in rows if r["name"] not in skip]


@frappe.whitelist()
def get_user_avatars(users):
    if isinstance(users, str):
        users = frappe.parse_json(users)
    return _users_info(users or [])


# ---------------------------------------------------------------------------
# Templates (built-in)
# ---------------------------------------------------------------------------


def _p(text: str = ""):
    node = {"type": "paragraph"}
    if text:
        node["content"] = [{"type": "text", "text": text}]
    return node


def _h(level: int, text: str):
    return {"type": "heading", "attrs": {"level": level}, "content": [{"type": "text", "text": text}]}


def _callout(variant: str, text: str):
    return {"type": "callout", "attrs": {"variant": variant}, "content": [_p(text)]}


def _bullets(items):
    return {
        "type": "bulletList",
        "content": [{"type": "listItem", "content": [_p(i)]} for i in items],
    }


def _tasks(items):
    return {
        "type": "taskList",
        "content": [
            {"type": "taskItem", "attrs": {"checked": False}, "content": [_p(i)]} for i in items
        ],
    }


def _doc(*nodes):
    return json.dumps({"type": "doc", "content": list(nodes)})


BUILTIN_TEMPLATES = [
    {
        "key": "blank",
        "title": "Blank page",
        "icon": "file-text",
        "description": "Start from a clean slate.",
        "content": _doc(_p()),
    },
    {
        "key": "meeting-notes",
        "title": "Meeting notes",
        "icon": "clipboard-list",
        "description": "Capture attendees, agenda and action items.",
        "content": _doc(
            _h(1, "Meeting notes"),
            _callout("info", "Date: | Attendees: "),
            _h(2, "Agenda"),
            _bullets(["Topic one", "Topic two"]),
            _h(2, "Discussion"),
            _p(),
            _h(2, "Action items"),
            _tasks(["Action item"]),
        ),
    },
    {
        "key": "decision",
        "title": "Decision",
        "icon": "check-circle",
        "description": "Record a decision and its rationale.",
        "content": _doc(
            _h(1, "Decision"),
            _callout("success", "Decision: "),
            _h(2, "Context"),
            _p(),
            _h(2, "Options considered"),
            _bullets(["Option A", "Option B"]),
            _h(2, "Outcome"),
            _p(),
        ),
    },
    {
        "key": "how-to",
        "title": "How-to guide",
        "icon": "book-open",
        "description": "Step-by-step instructions.",
        "content": _doc(
            _h(1, "How-to guide"),
            _callout("note", "Who is this for and what will they achieve?"),
            _h(2, "Before you begin"),
            _bullets(["Prerequisite"]),
            _h(2, "Steps"),
            _p("1. First step"),
            _p("2. Second step"),
        ),
    },
    {
        "key": "retrospective",
        "title": "Retrospective",
        "icon": "refresh-cw",
        "description": "What went well, what didn't, next steps.",
        "content": _doc(
            _h(1, "Retrospective"),
            _h(2, "What went well"),
            _bullets([""]),
            _h(2, "What could be improved"),
            _bullets([""]),
            _h(2, "Action items"),
            _tasks([""]),
        ),
    },
]


@frappe.whitelist()
def get_templates():
    return [
        {"key": t["key"], "title": t["title"], "icon": t["icon"], "description": t["description"]}
        for t in BUILTIN_TEMPLATES
    ]


@frappe.whitelist()
def create_page_from_template(space: str, template: str, parent_page: str = None, title: str = None):
    tpl = next((t for t in BUILTIN_TEMPLATES if t["key"] == template), None)
    if not tpl:
        frappe.throw(_("Unknown template: {0}").format(template))
    return create_page(
        space=space,
        title=title or tpl["title"],
        parent_page=parent_page,
        content=tpl["content"],
    )
