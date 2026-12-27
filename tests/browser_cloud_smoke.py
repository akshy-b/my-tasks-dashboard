"""Opt-in browser test against local Firebase emulators only.
Run with NEXT_PUBLIC_FIREBASE_EMULATORS=true npm run dev (localhost:3100)
and Firebase emulators using the demo-taskflow project.
"""
import os, time
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:3100"
assert os.environ.get("NEXT_PUBLIC_FIREBASE_EMULATORS") == "true", "Run only with local emulators enabled"
UID = str(time.time_ns())
PASSWORD = "DemoOnlyPassword123!"
def open_login(page):
    page.goto(BASE, wait_until="domcontentloaded")
    expect(page.get_by_role("heading", name="Welcome back")).to_be_visible(timeout=60000)
def signup(page, name, email):
    page.get_by_role("button", name="Sign up", exact=True).click()
    page.get_by_label("Full name").fill(name)
    page.get_by_label("Email address").fill(email)
    page.locator('input[autocomplete="new-password"]').first.fill(PASSWORD)
    page.get_by_label("Confirm password").fill(PASSWORD)
    page.get_by_role("button", name="Create account").click()
    expect(page.get_by_role("heading", name="Overview", exact=True)).to_be_visible(timeout=60000)
    expect(page.get_by_label("Workspace connection: Live sync")).to_be_visible(timeout=60000)
def login(page,email):
    page.get_by_label("Email address").fill(email)
    page.locator('input[autocomplete="current-password"]').fill(PASSWORD)
    page.get_by_role("button", name="Sign in", exact=True).last.click()
    expect(page.get_by_role("heading", name="Overview", exact=True)).to_be_visible(timeout=60000)
    expect(page.get_by_label("Workspace connection: Live sync")).to_be_visible(timeout=60000)
with sync_playwright() as p:
    opts = {"args": ["--no-sandbox","--disable-dev-shm-usage"]}
    if os.getenv("CHROMIUM_PATH"): opts["executable_path"] = os.getenv("CHROMIUM_PATH")
    browser = p.chromium.launch(**opts)
    a = browser.new_context(viewport={"width":1440,"height":1000})
    first = a.new_page(); first.set_default_timeout(30000)
    open_login(first)
    # This test must never create accounts on a production build.
    assert first.evaluate("location.hostname") == "127.0.0.1"
    expect(first.get_by_text("Local Firebase emulator", exact=True)).to_be_visible()
    email = "taskflow-qa-a-" + UID + "@example.com"
    signup(first,"QA Owner",email)
    expect(first.get_by_text("QA Owner",exact=True)).to_be_visible()
    first.get_by_role("link",name="Settings",exact=True).click()
    expect(first.get_by_role("heading",name="Settings",exact=True)).to_be_visible(timeout=60000)
    first.get_by_label("Display name").fill("QA Owner Updated")
    first.get_by_role("button",name="Save profile").click()
    expect(first.get_by_text("Profile updated.",exact=True)).to_be_visible()
    expect(first.get_by_text("QA Owner Updated",exact=True)).to_be_visible()
    first.get_by_role("button",name="Send verification email").click()
    expect(first.get_by_text("Verification email sent.",exact=False)).to_be_visible()
    print("PASS: actual account signup, profile update, verification request, live sync badge")
    first.get_by_role("navigation", name="Workspace navigation").get_by_role("link",name="Projects").click()
    expect(first.get_by_role("heading",name="Projects",exact=True)).to_be_visible(timeout=60000)
    first.get_by_role("main").get_by_role("button",name="New project",exact=True).first.click()
    first.get_by_label("Project name").fill("Private QA Project")
    first.get_by_role("dialog").get_by_role("button",name="Create project",exact=True).click()
    expect(first.get_by_role("link",name="Private QA Project").last).to_be_visible(timeout=30000)
    expect(first.get_by_label("Workspace connection: Live sync")).to_be_visible(timeout=30000)
    first.get_by_role("link",name="Private QA Project").last.click()
    expect(first.get_by_role("heading",name="Private QA Project",exact=True)).to_be_visible(timeout=60000)
    project_path=first.url
    first.get_by_role("button",name="New task",exact=True).click()
    first.get_by_label("Task title").fill("Live QA Task")
    first.get_by_label("New checklist item").fill("Validate sync")
    first.get_by_role("button",name="Add step").click()
    first.get_by_role("button",name="Create task").click()
    expect(first.get_by_role("button",name="Live QA Task",exact=True)).to_be_visible(timeout=30000)
    expect(first.get_by_label("Workspace connection: Live sync")).to_be_visible(timeout=30000)
    b=browser.new_context(viewport={"width":1440,"height":1000})
    second=b.new_page(); second.set_default_timeout(30000)
    open_login(second); login(second,email)
    expect(second.locator(".stat-card").first).to_contain_text("1")
    second.get_by_role("navigation", name="Workspace navigation").get_by_role("link",name="All tasks").click()
    expect(second.get_by_role("heading",name="All tasks",exact=True)).to_be_visible(timeout=60000)
    second.get_by_role("button",name="Complete Live QA Task").click()
    expect(first.get_by_label("Change status for Live QA Task")).to_have_value("Done",timeout=30000)
    print("PASS: second browser login, persisted account data and realtime task status synchronization")
    second.get_by_role("button",name="Sign out",exact=True).first.click()
    expect(second.get_by_role("heading",name="Welcome back")).to_be_visible()
    signup(second,"QA Other","taskflow-qa-b-"+UID+"@example.com")
    expect(second.locator(".stat-card").first).to_contain_text("0")
    second.goto(project_path,wait_until="domcontentloaded")
    expect(second.get_by_text("Project not found",exact=True)).to_be_visible(timeout=60000)
    print("PASS: distinct account starts empty and cannot open the first account's project")
    browser.close()
