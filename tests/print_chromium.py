"""Render the offline report with the locally installed Chromium print engine."""
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    page = browser.new_page(offline=True)
    page.set_content(Path(sys.argv[1]).read_text(encoding="utf-8"), wait_until="load")
    page.pdf(path=sys.argv[2], prefer_css_page_size=True, print_background=True)
    browser.close()
