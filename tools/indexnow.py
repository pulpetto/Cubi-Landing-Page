#!/usr/bin/env python3
"""Tells Bing and the other search engines that use IndexNow which pages changed. Run it after
the changes are live: python3 tools/indexnow.py

It sends the pages with the newest date in the live sitemap. --all sends every page, and
--dry-run only lists them. The key is public on purpose: it proves that the site is ours.
"""

import json
import re
import sys
from urllib.request import Request, urlopen

HOST = "trycubi.app"
KEY = "7c1e94b0d35f4a86b2f7a09d61c8e53f"
KEY_URL = f"https://{HOST}/{KEY}.txt"


def get(url):
    with urlopen(url, timeout=20) as answer:
        return answer.read().decode()


sitemap = get(f"https://{HOST}/sitemap.xml")
pages = re.findall(r"<loc>(.+?)</loc>\s*<lastmod>(.+?)</lastmod>", sitemap)
newest = max(date for _, date in pages)
urls = [url for url, date in pages if date == newest or "--all" in sys.argv]
print("\n".join(urls))

if "--dry-run" not in sys.argv:
    assert get(KEY_URL).strip() == KEY, "The key file isn't live yet"
    body = json.dumps({"host": HOST, "key": KEY, "keyLocation": KEY_URL, "urlList": urls}).encode()
    request = Request("https://api.indexnow.org/indexnow", body, {"Content-Type": "application/json; charset=utf-8"})
    with urlopen(request, timeout=20) as answer:
        print(f"Sent {len(urls)} pages: HTTP {answer.status}")
