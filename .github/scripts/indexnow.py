"""Submit changed public HTML URLs to IndexNow only after they are served."""
import hashlib
import json
import os
import pathlib
import subprocess
import time
import urllib.error
import urllib.request

HOST = os.environ["INDEXNOW_HOST"]
KEY = os.environ["INDEXNOW_KEY"]
ROOT = pathlib.Path(".")
KEY_PATH = KEY + ".txt"
PAGES = json.loads(os.environ["INDEXNOW_PAGES"])
BASE = "https://" + HOST
BEFORE = os.environ.get("BEFORE_SHA", "")
AFTER = os.environ.get("AFTER_SHA", "HEAD")

def changed_paths():
    if os.environ.get("EVENT_NAME") == "workflow_dispatch" or not BEFORE or set(BEFORE) == {"0"}:
        return None
    diff = subprocess.run(["git", "diff", "--name-only", BEFORE, AFTER], capture_output=True, text=True)
    return set(diff.stdout.splitlines()) if diff.returncode == 0 else None

changed = changed_paths()
targets = {path: url for path, url in PAGES.items()
           if changed is None or KEY_PATH in changed or path in changed}
if not targets:
    print("No tracked public pages changed; no IndexNow request.")
    raise SystemExit(0)

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Lumino-IndexNow-Publish/1.0", "Cache-Control": "no-cache", "Accept-Encoding": "identity"})
    with urllib.request.urlopen(req, timeout=15) as result:
        return result.read()

def ready():
    try:
        if fetch(BASE + "/" + KEY_PATH).decode("utf-8").strip() != KEY:
            return False
        for path, url in targets.items():
            local = ROOT / path
            if local.is_file():
                if hashlib.sha256(fetch(BASE + url)).digest() != hashlib.sha256(local.read_bytes()).digest():
                    return False
            else:
                try:
                    fetch(BASE + url)
                    return False
                except urllib.error.HTTPError as error:
                    if error.code not in (404, 410):
                        return False
        return True
    except (OSError, ValueError):
        return False

# Pages deployment is asynchronous. Do not send outdated or unverified URLs.
for attempt in range(30):
    if ready():
        break
    print(f"Waiting for GitHub Pages deployment ({attempt + 1}/30)", flush=True)
    time.sleep(10)
else:
    raise SystemExit("Published Pages content not verified; IndexNow submission skipped. Re-run manually after deployment.")

body = json.dumps({"host": HOST, "key": KEY, "keyLocation": BASE + "/" + KEY_PATH,
                   "urlList": [BASE + url for url in targets.values()]}).encode("utf-8")
req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body,
                             headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "Lumino-IndexNow-Publish/1.0"}, method="POST")
try:
    with urllib.request.urlopen(req, timeout=30) as result:
        status = result.status
        print(f"IndexNow HTTP {status}; submitted {len(targets)} URL(s).")
        if status not in (200, 202):
            raise SystemExit(f"Unexpected IndexNow response: {status}")
except urllib.error.HTTPError as error:
    print(f"IndexNow HTTP {error.code}: {error.read().decode('utf-8', 'replace')[:500]}")
    raise SystemExit(1)
