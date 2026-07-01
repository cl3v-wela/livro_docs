"""Confluence-style permission checks for Livro Docs.

Space permissions (users + Frappe roles) gate access to a space.
Page restrictions further narrow who can view or edit individual pages.
Permissions are additive: a user's effective level is the highest granted
directly or via any of their roles.
"""

import frappe
from frappe import _

LEVEL_RANK = {"View": 1, "Edit": 2, "Admin": 3}


def is_site_admin() -> bool:
    return "System Manager" in frappe.get_roles()


def _user_roles() -> set[str]:
    return set(frappe.get_roles())


def _match_principal(row: dict, user: str, roles: set[str]) -> bool:
    if row.get("user") and row["user"] == user:
        return True
    if row.get("role") and row["role"] in roles:
        return True
    return False


def _max_level(levels: set[str]) -> int:
    return max((LEVEL_RANK.get(l, 0) for l in levels), default=0)


def get_space_meta(space_name: str) -> dict:
    if not space_name:
        return {}
    return (
        frappe.db.get_value(
            "Livro Space",
            space_name,
            ["name", "is_restricted", "owner"],
            as_dict=True,
        )
        or {}
    )


def get_space_permission_rows(space_name: str) -> list[dict]:
    return frappe.get_all(
        "Livro Space Permission",
        filters={"parent": space_name},
        fields=["user", "role", "level"],
    )


def get_space_levels(space_name: str) -> set[str]:
    if is_site_admin():
        return {"View", "Edit", "Admin"}
    user = frappe.session.user
    if user == "Guest":
        return set()
    meta = get_space_meta(space_name)
    if not meta:
        return set()
    if not meta.get("is_restricted"):
        return {"View", "Edit"}
    levels: set[str] = set()
    if meta.get("owner") == user:
        levels.add("Admin")
    roles = _user_roles()
    for row in get_space_permission_rows(space_name):
        if _match_principal(row, user, roles):
            levels.add(row["level"])
    return levels


def has_space_level(space_name: str, min_level: str) -> bool:
    return _max_level(get_space_levels(space_name)) >= LEVEL_RANK[min_level]


def can_view_space(space_name: str) -> bool:
    return has_space_level(space_name, "View")


def can_edit_space(space_name: str) -> bool:
    return has_space_level(space_name, "Edit")


def can_admin_space(space_name: str) -> bool:
    return has_space_level(space_name, "Admin")


def ensure_can_view_space(space_name: str):
    if can_view_space(space_name):
        return
    frappe.throw(_("You do not have permission to view this space."), frappe.PermissionError)


def ensure_can_edit_space(space_name: str):
    if can_edit_space(space_name):
        return
    frappe.throw(_("You do not have permission to edit content in this space."), frappe.PermissionError)


def ensure_can_admin_space(space_name: str):
    if can_admin_space(space_name):
        return
    frappe.throw(_("You do not have permission to administer this space."), frappe.PermissionError)


def get_page_restriction_rows(page_name: str) -> list[dict]:
    return frappe.get_all(
        "Livro Page Restriction",
        filters={"parent": page_name},
        fields=["user", "role", "level"],
    )


def _doc_field(doc, field: str):
    if hasattr(doc, field):
        return getattr(doc, field)
    return doc.get(field)


def page_has_level(doc, min_level: str, restriction_rows: list[dict] | None = None) -> bool:
    user = frappe.session.user
    if user == "Guest":
        return False

    space = _doc_field(doc, "space")
    if not can_view_space(space):
        return False
    if is_site_admin() or can_admin_space(space):
        return True
    if _doc_field(doc, "owner") == user:
        return True

    req = LEVEL_RANK[min_level]
    if not _doc_field(doc, "is_restricted"):
        return has_space_level(space, min_level)

    roles = _user_roles()
    rows = restriction_rows
    if rows is None:
        rows = doc.restrictions if hasattr(doc, "restrictions") and doc.restrictions else []
        if not rows:
            rows = get_page_restriction_rows(_doc_field(doc, "name"))

    for r in rows:
        row = r.as_dict() if hasattr(r, "as_dict") else r
        if _match_principal(row, user, roles) and LEVEL_RANK.get(row.get("level"), 0) >= req:
            return True
    return False


def can_view_page(doc) -> bool:
    space = _doc_field(doc, "space")
    if not can_view_space(space):
        return False
    return page_has_level(doc, "View")


def ensure_can_view_page(doc):
    ensure_can_view_space(_doc_field(doc, "space"))
    if page_has_level(doc, "View"):
        return
    frappe.throw(_("You do not have permission to view this page."), frappe.PermissionError)


def ensure_can_edit_page(doc):
    ensure_can_view_space(_doc_field(doc, "space"))
    if page_has_level(doc, "Edit"):
        return
    frappe.throw(_("You do not have permission to edit this page."), frappe.PermissionError)


def can_edit_page(doc) -> bool:
    return page_has_level(doc, "Edit")


def can_restrict_page(doc) -> bool:
    """Space admins and page owners with edit access can set page restrictions."""
    if can_admin_space(_doc_field(doc, "space")):
        return True
    return _doc_field(doc, "owner") == frappe.session.user and can_edit_page(doc)


def filter_viewable_pages(items: list[dict]) -> list[dict]:
    if is_site_admin():
        return items

    user = frappe.session.user
    roles = _user_roles()
    spaces = list({i["space"] for i in items if i.get("space")})
    space_levels = {s: get_space_levels(s) for s in spaces}

    restricted = [i["name"] for i in items if i.get("is_restricted")]
    page_restrictions: dict[str, list[dict]] = {}
    if restricted:
        for r in frappe.get_all(
            "Livro Page Restriction",
            filters={"parent": ["in", restricted]},
            fields=["parent", "user", "role", "level"],
        ):
            page_restrictions.setdefault(r["parent"], []).append(r)

    result = []
    for i in items:
        space = i.get("space")
        levels = space_levels.get(space, set())
        if _max_level(levels) < LEVEL_RANK["View"]:
            continue
        if is_site_admin() or _max_level(levels) >= LEVEL_RANK["Admin"]:
            result.append(i)
            continue
        if i.get("owner") == user:
            result.append(i)
            continue
        if not i.get("is_restricted"):
            result.append(i)
            continue
        if any(_match_principal(r, user, roles) for r in page_restrictions.get(i["name"], [])):
            result.append(i)
    return result


def _levels_from_meta(meta: dict, perm_rows: list[dict]) -> set[str]:
    """Compute access levels from an already-fetched space dict + its permission
    rows, avoiding per-space meta/row queries."""
    if is_site_admin():
        return {"View", "Edit", "Admin"}
    user = frappe.session.user
    if user == "Guest":
        return set()
    if not meta:
        return set()
    if not meta.get("is_restricted"):
        return {"View", "Edit"}
    levels: set[str] = set()
    if meta.get("owner") == user:
        levels.add("Admin")
    roles = _user_roles()
    for row in perm_rows:
        if _match_principal(row, user, roles):
            levels.add(row["level"])
    return levels


def enrich_space_flags(space: dict) -> dict:
    # Single levels computation (was 3 separate get_space_levels calls = 6 queries).
    levels = get_space_levels(space["name"])
    m = _max_level(levels)
    space["can_view"] = m >= LEVEL_RANK["View"]
    space["can_edit"] = m >= LEVEL_RANK["Edit"]
    space["can_admin"] = m >= LEVEL_RANK["Admin"]
    return space


def filter_accessible_spaces(spaces: list[dict]) -> list[dict]:
    """Filter + enrich a batch of space dicts with at most one extra query.

    Space dicts already carry ``owner``/``is_restricted``, so levels are derived
    in-memory; only restricted spaces need their permission rows, fetched in a
    single batched query instead of per-space.
    """
    if not spaces:
        return []

    restricted = [s["name"] for s in spaces if s.get("is_restricted")]
    perm_map: dict[str, list[dict]] = {}
    if restricted:
        for r in frappe.get_all(
            "Livro Space Permission",
            filters={"parent": ["in", restricted]},
            fields=["parent", "user", "role", "level"],
        ):
            perm_map.setdefault(r["parent"], []).append(r)

    result = []
    for s in spaces:
        meta = {
            "name": s["name"],
            "is_restricted": s.get("is_restricted"),
            "owner": s.get("owner"),
        }
        m = _max_level(_levels_from_meta(meta, perm_map.get(s["name"], [])))
        if m < LEVEL_RANK["View"]:
            continue
        s["can_view"] = m >= LEVEL_RANK["View"]
        s["can_edit"] = m >= LEVEL_RANK["Edit"]
        s["can_admin"] = m >= LEVEL_RANK["Admin"]
        result.append(s)
    return result


def space_member_users(space_name: str) -> set[str]:
    """Users who can view a space (for mention scoping)."""
    meta = get_space_meta(space_name)
    if not meta:
        return set()
    if not meta.get("is_restricted"):
        return {
            u
            for u in frappe.get_all(
                "User",
                filters={"enabled": 1, "user_type": "System User"},
                pluck="name",
            )
            if u not in ("Guest", "Administrator")
        }

    users: set[str] = set()
    if meta.get("owner"):
        users.add(meta["owner"])
    for row in get_space_permission_rows(space_name):
        if row.get("user"):
            users.add(row["user"])
        elif row.get("role"):
            users.update(
                frappe.get_all(
                    "Has Role",
                    filters={"role": row["role"], "parenttype": "User"},
                    pluck="parent",
                )
            )
    return {u for u in users if u and u not in ("Guest", "Administrator")}
