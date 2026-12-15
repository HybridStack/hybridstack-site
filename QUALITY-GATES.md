# Quality Gates — working, copy-paste-ready version

The playbook's snippets had a few things that would not run as pasted. This file
is the corrected, tested version of the same system, wired to this repo.

## What runs today (zero dependencies)

```bash
npm run check        # static gate: links, anchors, placeholders, sw.js precache — runs in CI on every push/PR
npm run verify:seo   # live gate: robots, sitemap, h1, canonical, OG, single brand string — CI on PR + weekly
```

- `scripts/check-links.mjs` — parses `index.html`, `privacy/index.html`, `404.html` and `sw.js`; fails on
  `href="#"`, missing files, broken `#anchors`, and stale precache entries. No network, no build step.
- `scripts/verify-seo.mjs` — fetches the deployed site (`SITE_BASE` or first CLI arg, default
  `https://hybridstack.dpdns.org`) and asserts: `robots.txt` 200 + sitemap line, `sitemap.xml` 200 +
  every listed URL 200, one `<h1>`, zero placeholders, one `<title>`, self-referencing canonical,
  meta description, indexable robots meta, `og:site_name = "Hybrid Stack"`, `<html lang>`, and that
  visible text contains "Hybrid Stack" and never "HybridStack".
- `.github/workflows/quality.yml` — `static` job on push/PR, `live` job on PR, weekly schedule and
  manual dispatch. No `sleep`-and-hope deploy race.
- `package.json` — real JSON (no `//` comments). The playbook's `package.json` snippet was invalid JSON
  because of the comments; paste this one instead.

## Why the playbook snippets were changed

| Playbook snippet | Problem | Fix here |
|---|---|---|
| `package.json` with `//` comments inside the object | Invalid JSON — `npm` refuses to parse it | `package.json` is comment-free and validated by `npm ci` |
| `lhci autorun` with no target | Lighthouse CI does not know what to test | `lighthouserc.cjs` below sets `staticDistDir: "."` |
| `pa11y-ci --sitemap http://localhost:3000/sitemap.xml` | Nothing starts a server on :3000 | Serve the folder first: `npx http-server -p 3000 -c-1 .` then run pa11y |
| `linkinator . --recurse` | Crawling a folder without an origin is unreliable | `scripts/check-links.mjs` checks files directly |
| `verify-seo.mjs` only checks robots/sitemap/h1/href="#" | Missed canonical, description, OG, brand split | Full check list above |
| CI ran `verify:seo` on push before deploy finished | Flaky: production still serves the previous build | `live` job runs on PR / schedule / manual, not on push |

## Optional deeper gates (add when you want them)

`lighthouserc.cjs` — budgets on the built folder, works without a server:

```js
module.exports = {
  ci: {
    collect: {
      staticDistDir: ".",
      url: ["index.html", "privacy/index.html", "404.html"],
      numberOfRuns: 3,
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.9 }],
        "categories:accessibility": ["error", { minScore: 0.95 }],
        "categories:seo": ["error", { minScore: 0.95 }],
        "largest-contentful-paint": ["error", { maxNumericValue: 2500 }],
      },
    },
  },
};
```

To enable them, install the tools once and add scripts (not wired here to keep
`npm ci` dependency-free):

```bash
npm i -D @lhci/cli pa11y-ci http-server
npm pkg set scripts.a11y="http-server -p 3000 -c-1 . --silent & sleep 2 && pa11y-ci --sitemap http://localhost:3000/sitemap.xml"
npm pkg set scripts.lighthouse="lhci autorun"
```

## Definition of Done (this repo)

A change is done when `npm run check` passes locally and the PR's Quality Gate is green:

1. `npm run check` — no `href="#"`, no missing files, no broken anchors, sw.js precache valid.
2. Visible brand text is **Hybrid Stack** (one word-spaced string; `HybridStack` only in URLs/handles).
3. No `data-pending` / "to be added" placeholders in shipped HTML.
4. `robots.txt` + `sitemap.xml` still return 200 and list the live URLs.
5. Any new asset is referenced with a bumped `?v=` query and added to `sw.js` precache if it must work offline.
6. Internal files stay out of the public site: anything non-public goes in `.assetsignore`.
7. `npm run verify:seo` passes after deploy (or on the next PR's `live` job).

## Still dashboard-only (not code)

- Search Console: submit `https://hybridstack.dpdns.org/sitemap.xml` (this is why indexed pages = 0).
- Rate limiting on `/api/contact` (5 req/min/IP), DNSSEC DS record, Minimum TLS 1.2.
- Custom domain migration — do this **before** SPF/DKIM/DMARC: `dpdns.org` is a free public
  subdomain you cannot publish DMARC on, and Resend rejects it as a sender domain.
