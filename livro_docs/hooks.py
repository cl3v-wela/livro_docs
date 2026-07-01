app_name = "livro_docs"
app_title = "Livro Docs"
app_publisher = "cl3v"
app_description = "An app that same as Confluence"
app_email = "clevane.villareal@livro.systems"
app_license = "mit"

# Apps
# ------------------

# required_apps = []

# Each item in the list will be shown as an app in the apps page
# add_to_apps_screen = [
# 	{
# 		"name": "livro_docs",
# 		"logo": "/assets/livro_docs/logo.png",
# 		"title": "Livro Docs",
# 		"route": "/livro_docs",
# 		"has_permission": "livro_docs.api.permission.has_app_permission"
# 	}
# ]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/livro_docs/css/livro_docs.css"
# app_include_js = "/assets/livro_docs/js/livro_docs.js"

# include js, css files in header of web template
# web_include_css = "/assets/livro_docs/css/livro_docs.css"
# web_include_js = "/assets/livro_docs/js/livro_docs.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "livro_docs/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "livro_docs/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "livro_docs.utils.jinja_methods",
# 	"filters": "livro_docs.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "livro_docs.install.before_install"
# after_install = "livro_docs.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "livro_docs.uninstall.before_uninstall"
# after_uninstall = "livro_docs.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "livro_docs.utils.before_app_install"
# after_app_install = "livro_docs.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "livro_docs.utils.before_app_uninstall"
# after_app_uninstall = "livro_docs.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "livro_docs.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

doc_events = {
	"Livro Page": {
		"after_insert": "livro_docs.realtime.on_page_change",
		"on_update": "livro_docs.realtime.on_page_change",
		"on_trash": "livro_docs.realtime.on_page_delete",
	},
	"Livro Page Comment": {
		"after_insert": "livro_docs.realtime.on_comment_change",
		"on_trash": "livro_docs.realtime.on_comment_change",
	},
}

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"livro_docs.tasks.all"
# 	],
# 	"daily": [
# 		"livro_docs.tasks.daily"
# 	],
# 	"hourly": [
# 		"livro_docs.tasks.hourly"
# 	],
# 	"weekly": [
# 		"livro_docs.tasks.weekly"
# 	],
# 	"monthly": [
# 		"livro_docs.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "livro_docs.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "livro_docs.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "livro_docs.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["livro_docs.utils.before_request"]
# after_request = ["livro_docs.utils.after_request"]

# Job Events
# ----------
# before_job = ["livro_docs.utils.before_job"]
# after_job = ["livro_docs.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"livro_docs.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# Translation
# ------------
# List of apps whose translatable strings should be excluded from this app's translations.
# ignore_translatable_strings_from = []



website_route_rules = [
	{"from_route": "/frontend/<path:app_path>", "to_route": "frontend"},
]
