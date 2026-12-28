#!/usr/bin/env python3
"""Builds the home page, pricing page and guides in every language. Run it after changing a
text in text/ or a template: python3 tools/site/build.py

It writes index.html, pricing/, guides/, the pages about the app (ABOUT), the language folders, assets/guides, sitemap.xml
and llms.txt. Don't edit those by hand. Privacy, terms and refunds are only in English and
are ordinary files.
"""

import html
import json
import re
from pathlib import Path

from cube import Cube

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
SITE = "https://trycubi.app"
LANGUAGES = "en de es fr it pt pl ru tr ja ko zh".split()
UPDATED = "2026-12-23"
ABOUT_UPDATED = "2026-12-25"

# Turn on when payments work on app.trycubi.app: links to the web app and says progress syncs.
WEB_APP = True
WEB_BUTTON = """
              <a class="web" href="https://app.trycubi.app">
                <svg aria-hidden="true"><use href="#globe"/></svg>
                <span>{}</span>
                <svg class="go" aria-hidden="true"><use href="#arrow"/></svg>
              </a>"""

APPLE = "https://apps.apple.com/app/id6828014930"
GOOGLE = "https://play.google.com/store/apps/details?id=app.trycubi"
FAQ = "what who compare cube rubik free saved restore cancel refund".split()
CARDS = {
    "how-to-solve-a-3x3-cube": "first-solve.svg",
    "cube-notation": "notation.svg",
    "white-cross": "cross.svg",
    "get-faster": "practice.svg",
}
# Short pages about the app, and their names in the FAQ links. They are written like guides.
ABOUT = {"what": "what-is-cubi", "who": "who-is-cubi-for", "compare": "compare"}
# Pages about the app that are only in English.
ENGLISH = ["best-apps-to-learn-a-3x3-cube", "cube-solver"]
# The page with the free tool. `{{tool}}` in its text is solver.html.
TOOL = "cube-solver"

# Cube pictures. Yellow is on top and green in front, as in the app, except for the cross.
LAYER1 = "D DF DR DB DL DFR DFL DBR DBL F R B L"
LAYER2 = f"{LAYER1} FR FL BR BL"
YELLOW_CROSS = "U UF UR UB UL"


def before(moves):
    """Turns a solved cube into the one that `moves` solve."""
    back = [m[0] + {"": "'", "'": "", "2": "2"}[m[1:]] for m in reversed(moves.split())]
    return " ".join(["z2", *back])


TRIGGER = "R U R' U'"
RIGHT = "U R U' R' U' F' U F"
LINE = "F R U R' U' F'"
EDGES = "R U R' U R U2 R' U"
CORNERS = "U R U' L' U R' U' L"
DOWN = "R' D' R D"
TWIST = f"{DOWN} {DOWN} U {DOWN} {DOWN} {DOWN} {DOWN} U'"
PICTURES = {
    "daisy": ("z2 F2 R2 B2 L2", {"only": f"{YELLOW_CROSS} F R"}),
    "petal": ("z2 F2 R2 B2 L2 R2", {"only": "U UF UB UL F R DR"}),
    "cross": ("", {"only": "U UF UR UB UL F R"}),
    "corner": (before(TRIGGER), {"only": "U F R UFR D DF DR DB DL DFL DBR DBL"}),
    "middle": (before(RIGHT), {"only": f"{LAYER1} U UF"}),
    "line": (before(LINE), {"only": f"{LAYER2} U UL UR"}),
    "edges": (before(EDGES), {"only": f"{LAYER2} {YELLOW_CROSS}"}),
    "corners": (before(CORNERS), {"only": f"{LAYER2} {YELLOW_CROSS} UFR"}),
    "twist": (before(TWIST), {}),
    "R": ("z2", {"move": "R", "progress": 0.3}),
    "U": ("z2", {"move": "U", "progress": 0.3}),
    "F": ("z2", {"move": "F", "progress": 0.3}),
}


def read(lang):
    """The words of a language: a dictionary, and one more for every guide with its blocks."""
    head, *sections = re.split(r"\n=== (.+)\n", (HERE / "text" / f"{lang}.txt").read_text())
    pairs = lambda text: dict(line.split(": ", 1) for line in text.splitlines() if line and line[0] != "#")
    guides = {}
    for slug, text in zip(sections[::2], sections[1::2]):
        meta, *blocks = text.strip().split("\n\n")
        guides[slug] = {**pairs(meta), "blocks": blocks}
    return {**pairs(head), "lang": lang, "guides": guides}


def path(lang, page=""):
    return ("/" if lang == "en" else f"/{lang}/") + (f"{page}/" if page else "")


def fill(name, values):
    text = (HERE / name).read_text()
    # Whatever is filled in may contain more of the words.
    for _ in range(2):
        text = re.sub(r"\{\{(\w+)\}\}", lambda m: values[m[1]], text)
    return text


def plain(text):
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<br ?/?>", " ", text) if "<br" in text else text)).strip()


def bare(text):
    return plain(re.sub(r"<[^>]+>", "", text))


def link(lang, slug):
    return path(lang, f"guides/{slug}" if slug in CARDS else slug)


def inline(text, lang):
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    text = re.sub(r"\[([^\]]+)\]\((https://[^)]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    return re.sub(r"\[([^\]]+)\]\(([\w-]+)\)", lambda m: f'<a href="{link(lang, m[2])}">{m[1]}</a>', text)


def render(blocks, words):
    """The HTML of a guide, and its questions."""
    lang, out, faq = words["lang"], [], []
    for i, block in enumerate(blocks):
        lines = block.split("\n")
        if block.startswith("!["):
            images = [
                f'<img src="/assets/guides/{name}.svg" alt="{html.escape(alt)}" width="250" height="260" />'
                for alt, name in re.findall(r"!\[(.+?)\]\((\w+)\)", block)
            ]
            out.append(images[0] if len(images) == 1 else f'<div class="pictures">{"".join(images)}</div>')
        elif block == "{{tool}}":
            out.append((HERE / "solver.html").read_text().strip())
        elif level := re.match(r"(#+) (.+)", block):
            n = len(level[1])
            out.append(f"<h{n}>{level[2]}</h{n}>")
            if n == 3:
                faq.append((level[2], bare(inline(blocks[i + 1], lang))))
        elif block.startswith("> "):
            out.append(f'<p class="answer">{inline(block[2:], lang)}</p>')
        elif block.startswith("- "):
            out.append("<ul>\n" + "\n".join(f"  <li>{inline(line[2:], lang)}</li>" for line in lines) + "\n</ul>")
        elif block.startswith("| "):
            rows = [[inline(cell.strip(), lang) for cell in line.strip("|").split("|")] for line in lines]
            head = "".join(f'<th scope="col">{cell}</th>' for cell in rows[0])
            body = "\n".join(
                f'  <tr><th scope="row">{row[0]}</th>{"".join(f"<td>{cell}</td>" for cell in row[1:])}</tr>' for row in rows[1:]
            )
            out.append(f'<div class="table"><table>\n<thead><tr>{head}</tr></thead>\n<tbody>\n{body}\n</tbody>\n</table></div>')
        elif moves := re.fullmatch(r"`([^`]+)`", block):
            tiles = " ".join(f"<b>{move}</b>" for move in moves[1].split())
            out.append(f'<p class="moves" translate="no"><code>{tiles}</code></p>')
        else:
            out.append(f"<p>{inline(block, lang)}</p>")
    return "\n".join(out), faq


def cards(words, slugs):
    out = []
    for slug in slugs:
        guide = words["guides"][slug]
        featured = "card_text" in guide and len(slugs) == len(CARDS)
        width, height = (720, 420) if featured else (360, 180)
        text = f"\n              <p>{guide['card_text']}</p>" if featured else ""
        out.append(f"""          <article{' class="featured"' if featured else ""}>
            <img src="/assets/{CARDS[slug]}" loading="lazy" alt="" width="{width}" height="{height}" />
            <div>
              <span class="tag">{guide["tag"]}</span>
              <h3><a href="{path(words["lang"], "guides/" + slug)}">{guide["card"]}</a></h3>{text}
            </div>
          </article>""")
    return "\n".join(out)


def script(graph):
    text = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=2)
    return '<script type="application/ld+json">\n' + text.replace("</", "<\\/") + "\n    </script>"


def questions(pairs, url):
    return {
        "@type": "FAQPage",
        "@id": f"{url}#faq",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in pairs
        ],
    }


ORGANIZATION = {
    "@type": "Organization",
    "@id": f"{SITE}/#organization",
    "name": "WIKTOR BARON LABS",
    "url": f"{SITE}/",
    "logo": f"{SITE}/assets/cubi_icon.png",
    "email": "developer@breadlabs.app",
    "address": {
        "@type": "PostalAddress",
        "streetAddress": "ul. Jana Heweliusza 11/811",
        "postalCode": "80-890",
        "addressLocality": "Gdańsk",
        "addressCountry": "PL",
    },
    "sameAs": [APPLE, GOOGLE],
}


def app(words, url):
    offer = lambda name, price: {"@type": "Offer", "name": name, "price": price, "priceCurrency": "USD"}
    return {
        "@type": ["MobileApplication", "WebApplication"] if WEB_APP else "MobileApplication",
        "@id": f"{SITE}/#app",
        "name": "Cubi",
        "description": words["app_description"],
        "url": url,
        "image": f"{SITE}/assets/cubi_icon.png",
        "downloadUrl": [APPLE, GOOGLE],
        "operatingSystem": "iOS, Android, Web" if WEB_APP else "iOS, Android",
        "applicationCategory": "EducationalApplication",
        "inLanguage": LANGUAGES,
        "isAccessibleForFree": True,
        "offers": [
            offer(words["perk_free"], "0"),
            offer(f"Cubi Pro: {words['p_yearly']}", "49.99"),
            offer(f"Cubi Pro: {words['p_lifetime']}", "99.99"),
        ],
        "publisher": {"@id": f"{SITE}/#organization"},
    }


def build(words, built):
    lang = words["lang"]
    pages = {}
    about_pages = [*ABOUT.values(), *(ENGLISH if lang == "en" else [])]

    def common(page):
        translated = page not in ENGLISH
        address = lambda code: SITE + path(code, page)
        alternates = [f'<link rel="alternate" hreflang="{code}" href="{address(code)}" />' for code in built if translated]
        alternates.append(f'<link rel="alternate" hreflang="x-default" href="{address("en")}" />')
        if not translated:
            alternates = []
        languages = " ".join(
            f'<b lang="{code}">{names[code]}</b>'
            if code == lang
            else f'<a href="{path(code, page if translated else "")}" hreflang="{code}" lang="{code}">{names[code]}</a>'
            for code in built
        )
        about = " ".join(f'<a href="{path(lang, slug)}">{words["guides"][slug]["card"]}</a>' for slug in about_pages)
        footer = f"""<footer class="wrapper">
      <a class="brand" href="{path(lang)}"><img class="icon" src="/assets/cubi_icon.png" width="38" height="38" alt="" />Cubi</a>
      <a href="{path(lang, "pricing")}">{words["pricing"]}</a>
      <a href="/refunds/">{words["refunds"]}</a>
      <a href="/privacy/">{words["privacy"]}</a>
      <a href="/terms/">{words["terms"]}</a>
      <span>© 2026 Wiktor Baron</span>
      <nav class="about" aria-label="{words["guides"]["what-is-cubi"]["tag"]}">{about} <a href="{path(lang)}#faq">{words["nav_faq"]}</a></nav>
      <nav class="languages" aria-label="{words["languages"]}">{languages}</nav>
      <small>{words["trademark"]}</small>
    </footer>"""
        extended = lang in ("pl", "ru", "tr")
        return {
            **words,
            "url": address(lang),
            "home_url": path(lang),
            "alternates": "\n    ".join(alternates),
            "footer": footer,
            "language_links": languages,
            "fonts": '\n    <link rel="stylesheet" href="/fonts-extended.css" />' if extended else "",
        }

    # Home
    links = {"pricing": "pricing", **ABOUT}
    answers = {key: re.sub(r"\{(\w+)\}", lambda m: path(lang, links[m[1]]), words[f"a_{key}"]) for key in FAQ}
    if WEB_APP:
        answers["saved"] = words["a_saved_web"]
    values = common("")
    values |= {
        "cards": cards(words, list(CARDS)),
        # Only in English for now
        "solver_link": f'\n          <p>{inline(words["guides"][TOOL]["home"], lang)}</p>' if lang == "en" else "",
        "faq": "\n".join(
            f"        <details>\n          <summary>{words[f'q_{key}']}</summary>\n          <p>{answers[key]}</p>\n        </details>"
            for key in FAQ
        ),
        "preview": "/assets/preview/" + ("" if lang == "en" else f"{lang}/"),
        "web_button": WEB_BUTTON.format(words["web"]) if WEB_APP else "",
        "end": words["end_text_web" if WEB_APP else "end_text"],
        "jsonld": script([
            ORGANIZATION,
            {
                "@type": "WebSite",
                "@id": f"{SITE}/#website",
                "url": f"{SITE}/",
                "name": "Cubi",
                "inLanguage": built,
                "publisher": {"@id": f"{SITE}/#organization"},
            },
            app(words, values["url"]),
            questions([(words[f"q_{key}"], bare(answers[key])) for key in FAQ], values["url"]),
        ]),
    }  # fmt: skip
    pages[""] = fill("home.html", values)

    # Pricing
    values = common("pricing")
    rows = "\n".join(
        "            <tr><th scope=\"row\">{}</th><td>{}</td><td>{}</td></tr>".format(*(cell.strip() for cell in row.split("|")))
        for row in words["p_rows"].split("||")
    )
    w = words
    values["content"] = f"""        <h1>{w["pricing"]}</h1>
        <p>{w["p_intro"]}</p>

        <div class="plans">
          <section>
            <h2>{w["p_yearly"]}</h2>
            <p class="price">{w["p_yearly_price"]}</p>
            <p>{w["p_yearly_text"]}</p>
          </section>
          <section>
            <h2>{w["p_lifetime"]}</h2>
            <p class="price">{w["p_lifetime_price"]}</p>
            <p>{w["p_lifetime_text"]}</p>
          </section>
        </div>

        <h2>{w["p_includes"]}</h2>
        <p>{w["p_includes_text"]}</p>
        <ul class="features">
{chr(10).join(f"          <li>{w[f'p_item{i}']}</li>" for i in range(1, 6))}
        </ul>
        <p>{w["p_digital"]}</p>

        <h2>{w["p_countries"]}</h2>
        <p>{w["p_countries_text"]}</p>
        <table>
          <thead><tr><th scope="col">{w["p_country"]}</th><th scope="col">{w["p_yearly"]}</th><th scope="col">{w["p_lifetime"]}</th></tr></thead>
          <tbody>
{rows}
          </tbody>
        </table>
        <p>{w["p_countries_more"]}</p>

        <h2>{w["p_trial"]}</h2>
        <p>{w["p_trial_text"]}</p>
        <ul>
          <li>{w["p_web"]}</li>
          <li>{w["p_ios"]}</li>
          <li>{w["p_android"]}</li>
        </ul>
        <p>{w["p_24h"]}</p>

        <h2>{w["p_payments"]}</h2>
        <p>{w["p_payments_text"]}</p>
        <p>{w["p_questions"]}</p>"""
    values["links"] = f"""        <a href="{path(lang)}">{w["home"]}</a>
        <a href="/refunds/">{w["refunds"]}</a>
        <a href="/privacy/">{w["privacy"]}</a>
        <a href="/terms/">{w["terms"]}</a>
        <p>{values["language_links"]}</p>"""
    pages["pricing"] = fill("pricing.html", values)

    # Guides and the pages about the app
    toggle = re.search(r'<button class="theme-toggle".*?</button>', (HERE / "home.html").read_text(), re.S)[0]
    for slug in [*CARDS, *about_pages]:
        guide = words["guides"][slug]
        about = slug not in CARDS
        page = slug if about else f"guides/{slug}"
        updated = ABOUT_UPDATED if about else UPDATED
        content, faq = render(guide["blocks"], words)
        # The date goes under the title.
        content = content.replace(
            "</h1>", f'</h1>\n<p class="updated">{w["g_updated"]}: <time datetime="{updated}">{updated}</time></p>', 1
        )
        values = common(page) | {key: guide[key] for key in ("title", "description")}
        url = values["url"]
        graph = [
            {
                "@type": "WebPage" if about else "Article",
                "@id": f"{url}#{'page' if about else 'article'}",
                **({"name": guide["card"], "about": {"@id": f"{SITE}/#app"}} if about else {"headline": guide["card"]}),
                "description": guide["description"],
                "url": url,
                "mainEntityOfPage": url,
                "image": f"{SITE}/assets/og-image.jpg",
                "inLanguage": lang,
                "datePublished": updated,
                "dateModified": updated,
                "author": {"@id": f"{SITE}/#organization"},
                "publisher": {"@id": f"{SITE}/#organization"},
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Cubi", "item": SITE + path(lang)},
                    {"@type": "ListItem", "position": 2, "name": guide["card"], "item": url},
                ],
            },
            ORGANIZATION,
        ]
        if faq:
            graph.append(questions(faq, url))
        if about:
            graph.append(app(words, SITE + path(lang)))
        if slug == TOOL:
            values["fonts"] += '\n    <link rel="stylesheet" href="/solver.css" />'
            graph.append({
                "@type": "WebApplication",
                "@id": f"{url}#tool",
                "name": guide["card"],
                "description": guide["description"],
                "url": url,
                "applicationCategory": "EducationalApplication",
                "operatingSystem": "Any",
                "browserRequirements": "Requires JavaScript",
                "isAccessibleForFree": True,
                "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
                "publisher": {"@id": f"{SITE}/#organization"},
            })
        values |= {
            "content": content,
            "jsonld": script(graph),
            "theme_toggle": toggle,
            "top_link": f'<span class="tag">{guide["tag"]}</span>'
            if about
            else f'<a class="tag" href="{path(lang)}#guides">{words["nav_guides"]}</a>',
            "cards": cards(words, [other for other in CARDS if other != slug][:3]),
        }
        pages[page] = fill("guide.html", values)

    for page, text in pages.items():
        file = ROOT / path(lang, page).lstrip("/") / "index.html"
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text)
    return list(pages)


def check(words, english):
    """Every language has the same words, blocks, moves, pictures and links."""
    lang = words["lang"]
    missing = english.keys() ^ words.keys()
    assert not missing, (lang, missing)
    tags = lambda text: sorted(re.findall(r"<[^>]+>|\{\w+\}", text))
    for key, text in english.items():
        if isinstance(text, str) and key != "p_rows":
            assert tags(text) == tags(words[key]), (lang, key, tags(text), tags(words[key]))
    # The other languages don't link to the pages that are only in English.
    links = lambda t: sorted(link for link in re.findall(r"\]\(([\w-]+)\)", t) if link not in ENGLISH)
    for slug, guide in english["guides"].items():
        if slug in ENGLISH:
            continue
        other = words["guides"][slug]
        assert guide.keys() == other.keys(), (lang, slug)
        assert len(guide["blocks"]) == len(other["blocks"]), (lang, slug, len(guide["blocks"]), len(other["blocks"]))
        for a, b in zip(guide["blocks"], other["blocks"]):
            shape = lambda t: (
                re.match(r"#+|>|-|\||!|`|", t)[0], t.count("\n"), t.count("**"),
                sorted(re.findall(r"`[^`]+`", t)), links(t),
            )  # fmt: skip
            assert shape(a) == shape(b), (lang, slug, a, b)


english = read("en")
built = [lang for lang in LANGUAGES if (HERE / "text" / f"{lang}.txt").exists()]
texts = {lang: read(lang) for lang in built}
names = {lang: words["name"] for lang, words in texts.items()}

pictures = ROOT / "assets" / "guides"
pictures.mkdir(exist_ok=True)
for name, (moves, how) in PICTURES.items():
    (pictures / f"{name}.svg").write_text(Cube(moves).draw(**how))

pages = {}
for words in texts.values():
    check(words, english)
    pages[words["lang"]] = build(words, built)

urls = []
for page in pages["en"]:
    langs = [lang for lang in built if page in pages[lang]]
    links = "".join(
        f'\n    <xhtml:link rel="alternate" hreflang="{code}" href="{SITE}{path(code, page)}"/>' for code in langs if len(langs) > 1
    )
    updated = ABOUT_UPDATED if page in ("", *ABOUT.values(), *ENGLISH) else UPDATED
    urls += [f"  <url>\n    <loc>{SITE}{path(lang, page)}</loc>\n    <lastmod>{updated}</lastmod>{links}\n  </url>" for lang in langs]
urls += [f"  <url>\n    <loc>{SITE}/{page}/</loc>\n    <lastmod>2026-12-23</lastmod>\n  </url>" for page in ("privacy", "terms", "refunds")]
(ROOT / "sitemap.xml").write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
    'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "\n".join(urls) + "\n</urlset>\n"
)

listed = lambda slugs: "\n".join(
    f"- [{english['guides'][slug]['card']}]({SITE}{link('en', slug)}): {english['guides'][slug]['description']}" for slug in slugs
)
(ROOT / "llms.txt").write_text(f"""# Cubi

> {english["app_description"]} {bare(english["a_rubik"])}

- [App Store]({APPLE})
- [Google Play]({GOOGLE})
- [Pricing]({SITE}/pricing/): {english["p_description"]}

## About Cubi

{listed([*ABOUT.values(), *(slug for slug in ENGLISH if slug != TOOL)])}

## Free tool

{listed([TOOL])}

## Guides

{listed(CARDS)}

## Other languages

{chr(10).join(f"- [{names[lang]}]({SITE}{path(lang)})" for lang in built if lang != "en")}
""")
print(f"{len(built)} languages, {sum(map(len, pages.values()))} pages")
