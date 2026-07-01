import frappe
import os

no_cache = 1

ASSET_PREFIX = "/assets/livro_docs/frontend"


def get_context(context):
	app_path = frappe.get_app_path("livro_docs")
	www_spa = os.path.join(app_path, "www", "frontend")

	# Resolve the correct HTML file based on the request sub-path
	request_path = (frappe.local.request.path or "").strip("/")
	sub_path = request_path[len("frontend"):].strip("/") if request_path.startswith("frontend") else ""

	html_path = os.path.join(www_spa, sub_path, "index.html") if sub_path else os.path.join(www_spa, "index.html")
	if not os.path.isfile(html_path):
		html_path = os.path.join(www_spa, "index.html")

	with open(html_path) as f:
		html = f.read()
	# Rewrite old asset paths for builds before assetPrefix was fixed
	html = html.replace('"/frontend/_next/', f'"{ASSET_PREFIX}/_next/')
	html = html.replace("'/frontend/_next/", f"'{ASSET_PREFIX}/_next/")
	context.page_content = html
