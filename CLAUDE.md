# CLAUDE.md

Guidance for AI agents working in this repo.
Read [README.md](README.md) first — it covers what this is and how to add a map.
This file records what is not obvious from the code.

## What this repo is not

It is the landing page for [retroatlas.org](https://retroatlas.org/), and deliberately holds no shared viewer code.
Each map is its own repo with its own extraction tooling and its own viewer, and they are at very different stages of maturity — extracting a common library before three or four of them exist would mean designing the interface around whichever one happens to be furthest along.
When that extraction does happen it belongs in its own repo, and this one becomes a consumer of it like any map.

## Before a commit

- `npm test`, `npm run lint` and `npm run format:check`, after `npm ci` once per clone.

## Conventions

- The deployed site is `public/`, and the host serves that directory — repo artefacts (`README.md`, this file) then cannot ship by accident.
- The Pages deploy is the last job of [.github/workflows/ci.yml](.github/workflows/ci.yml) and `needs` every other job in it, so a push to `main` publishes only what passed;
  a check that lands in a workflow of its own would gate nothing.
- The site is uploaded in a job of its own beside the checks, since GitHub can list an artifact some time after its upload and a deploy that looks too soon finds none.
- Dependency-free ES modules, no build step, no framework.
  The page must work when opened from a plain static server.
- `public/catalog.json` is the single source of truth.
  Adding, renaming or retiring a map is a catalog edit; if it ever requires touching `index.html`, the page has grown a hardcoded assumption that should go back into the data.
- Search matches every term against one flattened haystack per map, so a query like `playstation oddworld` narrows rather than widens.
  Keep new catalog fields in `haystack()` if they are worth searching.
- `/` focuses the search box and `Escape` clears it, matching the viewers this page links to.
- The contact address is never written out under `public/`: `main.js` joins it from its parts at runtime, out of reach of scrapers that read the source.
  Anything else on the page that needs it builds it the same way, and a unit test holds the source to that.
- The prose of the Markdown files breaks by sentence, never at a width, and a long sentence may break after a semicolon or a colon too.
  A diff then shows the sentences an edit touched.
- Prettier owns js/css/html formatting (`.prettierrc`: printWidth 100, defaults otherwise), and its version is pinned exactly because its output depends on it:
  bump it deliberately, reformat the tree in a commit of its own and list that commit in `.git-blame-ignore-revs`.

## The social card

`public/og.png` is rendered from `tools/og.html`, which is repo-only and never deployed.
Change the wordmark, tagline or palette on the page and the card has to be re-rendered to match, in one pass with the compression — a raw screenshot is half again the size, and every version of it stays in history:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --screenshot=public/og.png tools/og.html
oxipng -o max --strip safe public/og.png
```

Keep it at 1200×630, and keep the `og:image:width` and `og:image:height` tags saying so — scrapers lay out the preview from those before the image itself arrives.

## Platform banners

`tools/banners/` holds the profile banners, rendered from `tools/banner.html` by `tools/banners.sh`.
The template is sized in `vh`/`vw` rather than pixels, so one page renders every platform — adding a size is a line in the `sizes` list in the script, not a new file:

```bash
./tools/banners.sh
```

Every platform crops a banner differently and none of them tell you where, so the lockup stays centred and compact rather than filling the canvas.
YouTube crops hardest — a 2048×1152 upload is shown as a 1546×423 band on TV and desktop, and anything outside that is only ever seen on the channel page.

Facebook's 851×315 cover is shown 820×312 on desktop and 640×360 on mobile, so mobile keeps only the central 560px of the width.
The lockup stays inside that, and clear of the bottom-left where the profile picture overlaps on desktop.

Like the card, these are repo-only and never deployed; nothing under `tools/` ships.

## Hosting

Every map gets a subdomain of its own — `metalslug.retroatlas.org`, not `retroatlas.org/MetalSlugMap/`.
A site served under a path has to thread that prefix through every asset URL and deep link it builds, and a tile-heavy viewer builds a lot of both; served at a root it does not.
The repo name and the subdomain are independent, since the `CNAME` file in the deployed directory is what decides the URL, so a repo never has to be renamed to change one.

Per map that is a `CNAME` record pointing the subdomain at `retroatlas.github.io` — the org site, never the repo — plus the custom domain set in that repo's Pages settings.
Add the record **proxied**.
GitHub then never issues a certificate for the name, so its Enforce HTTPS stays greyed out and Cloudflare's Always Use HTTPS does the redirect instead.
Keep the zone on SSL mode Full, set explicitly:
Full (strict) answers 526 whenever GitHub's certificate fails its check, and behind the proxy GitHub cannot keep one valid for the name (see [Certificates](#certificates));
Automatic moves a zone up to Full (strict) whenever its scan allows and never back down.
Never a wildcard record — `*.retroatlas.org` reopens the takeover hole on a domain that is otherwise closed.

Verifying `retroatlas.org` on the org covers its immediate subdomains too, so one verification protects every map.
Do it **before** transferring a map repo in, because an unverified custom domain is the window in which someone else can claim it on their own Pages site.

## Certificates

GitHub issues and renews a custom domain's certificate only while the domain resolves straight to GitHub, which Cloudflare's proxy hides, so a certificate GitHub issued before the proxy went on is never renewed.
Once it lapses, a zone in SSL mode Full (strict) answers 526; Full encrypts the hop to GitHub without checking the certificate, so there it goes unnoticed.
The public endpoint only ever shows Cloudflare's own certificate, so `node tools/certs.mjs` reads the one GitHub holds straight from a Pages address and checks each site still answers through Cloudflare;
it covers every site in the catalog, or the hosts passed to it.
A certificate of `*.github.io` means GitHub holds none for that name and serves its own wildcard.

[.github/workflows/monitor.yml](.github/workflows/monitor.yml) runs the check daily and fails when a site stops answering, which is also how a lapsed certificate shows up in a Full (strict) zone;
GitHub's certificate itself is listed for information.
It runs on GitHub's Azure machines, which Cloudflare's Bot Fight Mode challenges, and on the Free plan Bot Fight Mode cannot be exempted for one client, so it stays off in every zone the check covers.
GitHub emails a failed scheduled run to whoever last changed its schedule.
It is a workflow of its own because it watches the live sites rather than gating a deploy.
GitHub pauses a public repo's schedules after 60 days without a commit, so a quiet spell silences it.
