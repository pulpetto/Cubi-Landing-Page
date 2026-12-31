# The website's pages

`python3 tools/site/build.py` writes the home page, pricing and guides in 12 languages, plus
`sitemap.xml` and `llms.txt`. Change the words in `tools/site/text/<language>.txt`, not in
the HTML. The build stops if a language is missing a text, a step, a move or a link.

- A new guide: add a section to every language file and a picture to `CARDS` in `build.py`.
- What Cubi is, who it’s for and how it compares are written like guides, listed in `ABOUT`.
  Change `ABOUT_UPDATED` when you edit them.
- When payments work on app.trycubi.app: set `WEB_APP = True` in `build.py`.
- `UPDATED` in `build.py` is the date shown on the guides.
- Prices are in the language files and have to match the stores.
- Privacy, terms and refunds are only in English and are edited by hand.
- `get/index.html` (trycubi.app/get) sends phones to their store and is edited by hand. Its links have to
  match `APPLE` and `GOOGLE` in `build.py`.
- Pages listed in `ENGLISH` in `build.py` are only in `en.txt`. The best-apps page has prices and
  ratings of other apps with the date they were checked, so check them again now and then.
- The cube solver is a guide in `en.txt` with `{{tool}}` in it, which is `solver.html`. The logic is in
  `solver.js`, the page and its words in `solver-page.js`. After changing the logic, run
  `tools/site/test_solver.js` (how is written at its top).
- After publishing, `python3 tools/indexnow.py` tells Bing and others what changed. It uses the
  key file in the root of the site.
