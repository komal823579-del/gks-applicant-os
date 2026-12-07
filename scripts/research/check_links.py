"""Open every link the app shows and record what happened.

Usage (from the repository root):

    python3 -I scripts/research/check_links.py OUT_JSONL [--only universities|departments|sources]

Reads the university and department data (src/content/data) and the source
registry (src/content/sources.ts), opens each unique web address once (an
earlier run's OUT_JSONL is resumed, not repeated) and appends one JSON line
per address:

    {"url", "ok", "status", "finalUrl", "title", "error", "emails", "phones",
     "checked"}

"ok" means the server answered with a page (HTTP 2xx after redirects).
"emails" and "phones" are what the page text shows, for review; the build
decides what the app uses. Pages are read as text only: no scripts run.

Requests go one at a time per host, at most WORKERS hosts at once, with a
browser user agent, cookies (some university sites check them) and one
retry. Run summarize_link_checks.py afterwards to write the app data and the
report.
"""

import collections
import concurrent.futures
import datetime
import gzip
import html
import http.cookiejar
import json
import os
import re
import socket
import ssl
import sys
import threading
import time
import urllib.error
import urllib.request
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UNIS = os.path.join(ROOT, "src", "content", "data", "gksu-2027-universities.json")
DEPTS = os.path.join(ROOT, "src", "content", "data", "gksu-2027-departments.json")
SOURCES = os.path.join(ROOT, "src", "content", "sources.ts")

WORKERS = 8
TIMEOUT = 25
MAX_BYTES = 2_000_000
UA = (
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"
)

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
# Korean numbers: area code (02, 031-064, 070, 080, 1588-style) then two groups.
PHONE = re.compile(
    r"(?<![\d-])(?:\+?82[-.)\s]*\(?0?\)?\s*)?(0?(?:2|[3-6][1-5]|70|80))[-.)\s]{1,2}(\d{3,4})[-.\s](\d{4})(?![\d-])"
)
IMAGE_SUFFIX = re.compile(r"\.(png|jpe?g|gif|svg|webp)$", re.I)


def addresses():
    """Every web address the app shows, with what it belongs to."""
    out = collections.OrderedDict()
    with open(UNIS, encoding="utf-8") as f:
        unis = json.load(f)["universities"]
    for u in unis:
        for link in u["links"]:
            out.setdefault(link, set()).add(f"university:{u['id']}")
    with open(DEPTS, encoding="utf-8") as f:
        depts = json.load(f)["departments"]
    for d in depts:
        for link in d.get("urls", []) + d.get("applyUrls", []):
            out.setdefault(link, set()).add("department")
    with open(SOURCES, encoding="utf-8") as f:
        for link in re.findall(r"https?://[^\s'\"`)]+", f.read()):
            out.setdefault(link.rstrip(".,;"), set()).add("source")
    return out


def decode(body, content_type):
    m = re.search(r"charset=([\w-]+)", content_type or "", re.I)
    head = body[:4096].decode("ascii", "replace")
    m2 = re.search(r"<meta[^>]+charset=[\"']?([\w-]+)", head, re.I)
    for enc in [m and m.group(1), m2 and m2.group(1), "utf-8", "cp949"]:
        if not enc:
            continue
        try:
            return body.decode(enc.lower().replace("ks_c_5601-1987", "cp949").replace("euc-kr", "cp949"))
        except (LookupError, UnicodeDecodeError):
            continue
    return body.decode("utf-8", "replace")


def page_text(markup):
    markup = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", markup)
    markup = re.sub(r"(?s)<!--.*?-->", " ", markup)
    text = re.sub(r"<[^>]+>", " ", markup)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def js_redirect(markup):
    m = re.search(r"(?i)<meta[^>]+http-equiv=[\"']?refresh[^>]+url=([^\"'>\s]+)", markup)
    if m:
        return m.group(1)
    m = re.search(r"(?:location\.href|location\.replace\(|location\s*=|top\.location\.href)\s*=?\s*[\"']([^\"']+)[\"']", markup)
    return m.group(1) if m else None


def fetch(url, opener):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.8,ko;q=0.6",
        "Accept-Encoding": "gzip, deflate",
    })
    with opener.open(req, timeout=TIMEOUT) as r:
        body = r.read(MAX_BYTES)
        enc = (r.headers.get("Content-Encoding") or "").lower()
        try:
            if enc == "gzip":
                body = gzip.decompress(body)
            elif enc == "deflate":
                body = zlib.decompress(body)
        except (EOFError, OSError, zlib.error):
            # Body cut at MAX_BYTES (very large page) or malformed: the server
            # still answered, so the status counts; the text is not read.
            body = b""
        return r.status, r.geturl(), r.headers.get("Content-Type", ""), body


def check(url):
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    rec = {"url": url, "ok": False, "checked": datetime.date.today().isoformat()}
    last_error = None
    for attempt in range(2):
        try:
            status, final, ctype, body = fetch(url, opener)
            text_type = "html" in ctype or "text" in ctype or not ctype
            markup = decode(body, ctype) if text_type else ""
            target = js_redirect(markup) if text_type and len(markup) < 6000 else None
            if target:
                nxt = urllib.parse.urljoin(final, target)
                if nxt != final:
                    status, final, ctype, body = fetch(nxt, opener)
                    markup = decode(body, ctype) if ("html" in ctype or "text" in ctype) else ""
            rec.update(ok=200 <= status < 300, status=status, finalUrl=final, contentType=ctype.split(";")[0])
            if markup:
                m = re.search(r"(?is)<title[^>]*>(.*?)</title>", markup)
                if m:
                    rec["title"] = re.sub(r"\s+", " ", html.unescape(m.group(1))).strip()[:200]
                text = page_text(markup)
                rec["emails"] = sorted({e for e in EMAIL.findall(text) if not IMAGE_SUFFIX.search(e)})[:20]
                rec["phones"] = sorted({"-".join(m.groups()) for m in PHONE.finditer(text)})[:20]
                rec["textLength"] = len(text)
            return rec
        except urllib.error.HTTPError as e:
            location = e.headers.get("Location") if e.headers else None
            if e.code in (301, 302, 303, 307, 308) and location and attempt == 0:
                # urllib gave up on this redirect (e.g. a cookie loop); follow it once by hand.
                url = urllib.parse.urljoin(url, location)
                continue
            rec.update(status=e.code, error=f"HTTP {e.code}")
            if e.code in (404, 410):
                return rec
            last_error = rec["error"]
        except (urllib.error.URLError, socket.timeout, ssl.SSLError, ConnectionError, OSError, ValueError) as e:
            reason = getattr(e, "reason", e)
            last_error = f"{type(reason).__name__}: {reason}"[:200]
            rec["error"] = last_error
        except Exception as e:  # keep going on anything a strange page throws
            last_error = f"{type(e).__name__}: {e}"[:200]
            rec["error"] = last_error
        time.sleep(3)
    return rec


def main():
    import urllib.parse  # noqa: F401  (used in check)

    if len(sys.argv) < 2:
        sys.exit(__doc__)
    out_path = os.path.abspath(sys.argv[1])
    only = sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == "--only" else None
    todo = addresses()
    if only:
        want = {"universities": "university:", "departments": "department", "sources": "source"}[only]
        todo = collections.OrderedDict((u, k) for u, k in todo.items() if any(x.startswith(want) for x in k))
    done = set()
    if os.path.exists(out_path):
        with open(out_path, encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    done.add(json.loads(line)["url"])
    pending = [u for u in todo if u not in done]
    print(f"{len(todo)} addresses, {len(done)} already checked, {len(pending)} to check", flush=True)

    by_host = collections.OrderedDict()
    for u in pending:
        host = urllib.parse.urlsplit(u).hostname or u
        by_host.setdefault(host, []).append(u)

    lock = threading.Lock()
    counter = [0]

    def run_host(urls):
        for u in urls:
            rec = check(u)
            with lock:
                with open(out_path, "a", encoding="utf-8") as f:
                    f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                counter[0] += 1
                if counter[0] % 50 == 0:
                    print(f"  {counter[0]}/{len(pending)}", flush=True)
            time.sleep(1)

    with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(run_host, by_host.values()))
    print("done", flush=True)


if __name__ == "__main__":
    import urllib.parse

    main()
