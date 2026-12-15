#!/usr/bin/env node
/**
 * Live SEO + brand consistency gate for the Hybrid Stack site.
 *
 * Zero dependencies (Node 20+ global fetch). Verifies the deployed site, not
 * the repo, so it catches drift that a local build cannot:
 *
 *   - robots.txt and sitemap.xml return 200 and agree with the base URL
 *   - every URL in the sitemap returns 200
 *   - exactly one <h1> per page, no href="#" placeholders, no "to be added"
 *   - <title>, canonical, meta description, Open Graph basics present
 *   - one brand string: visible text says "Hybrid Stack", never "HybridStack"
 *
 * Usage:
 *   node scripts/verify-seo.mjs                      # checks production
 *   node scripts/verify-seo.mjs https://example.com  # checks another origin
 *   SITE_BASE=https://example.com node scripts/verify-seo.mjs
 */

const base = (process.argv[2] || process.env.SITE_BASE || "https://hybridstack.dpdns.org")
  .replace(/\/+$/, "");

const UA = "HybridStackQualityGate/1.0 (+https://hybridstack.dpdns.org)";
const PAGES = ["/", "/privacy/"];

const results = [];
const record = (ok, label, detail = "") => {
  results.push({ ok, label, detail });
  const tag = ok ? "PASS" : "FAIL";
  console.log(`${tag}  ${label}${detail ? ` — ${detail}` : ""}`);
};

async function get(path, asText = true) {
  const res = await fetch(base + path, {
    redirect: "follow",
    headers: { "user-agent": UA, accept: "*/*" },
    signal: AbortSignal.timeout(15000),
  });
  return { res, body: asText ? await res.text() : "" };
}

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function attr(html, re) {
  const m = html.match(re);
  return m ? m[1].trim() : "";
}

// ---------- robots.txt ----------
try {
  const { res, body } = await get("/robots.txt");
  record(res.status === 200, "robots.txt returns 200", `status ${res.status}`);
  record(
    !/^\s*Disallow:\s*\/\s*$/im.test(body),
    "robots.txt does not block the whole site",
    /^\s*Disallow:\s*\/\s*$/im.test(body) ? "found 'Disallow: /'" : "",
  );
  const sitemapLine = body.match(/^\s*Sitemap:\s*(\S+)/im);
  record(
    !!sitemapLine && sitemapLine[1].replace(/\/+$/, "") === `${base}/sitemap.xml`,
    "robots.txt points at the canonical sitemap",
    sitemapLine ? sitemapLine[1] : "no Sitemap: line",
  );
} catch (err) {
  record(false, "robots.txt fetch", String(err.message || err));
}

// ---------- sitemap.xml ----------
try {
  const { res, body } = await get("/sitemap.xml");
  record(res.status === 200, "sitemap.xml returns 200", `status ${res.status}`);
  const locs = [...body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]);
  record(locs.length > 0, "sitemap.xml lists at least one URL", `${locs.length} URL(s)`);
  record(
    locs.includes(`${base}/`),
    "sitemap.xml includes the homepage",
    locs.includes(`${base}/`) ? "" : `expected ${base}/`,
  );
  const offOrigin = locs.filter((l) => !l.startsWith(`${base}/`));
  record(offOrigin.length === 0, "sitemap URLs use the canonical origin", offOrigin.join(", "));

  for (const loc of locs.slice(0, 20)) {
    const path = loc.startsWith(base) ? loc.slice(base.length) || "/" : loc;
    if (!loc.startsWith(base)) continue;
    const r = await fetch(loc, {
      redirect: "follow",
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(15000),
    });
    record(r.status === 200, `sitemap URL responds 200: ${path}`, `status ${r.status}`);
  }
} catch (err) {
  record(false, "sitemap.xml fetch", String(err.message || err));
}

// ---------- HTML pages ----------
for (const path of PAGES) {
  try {
    const { res, body } = await get(path);
    record(res.status === 200, `${path} returns 200`, `status ${res.status}`);
    if (res.status !== 200) continue;

    const h1s = body.match(/<h1\b/gi) || [];
    record(h1s.length === 1, `${path} has exactly one <h1>`, `${h1s.length} found`);

    const placeholders = (body.match(/href=["']#["']/gi) || []).length;
    record(placeholders === 0, `${path} has no href="#" placeholders`, `${placeholders} found`);

    const pending = (body.match(/data-pending|to be added/gi) || []).length;
    record(pending === 0, `${path} has no pending placeholders`, `${pending} found`);

    const titles = body.match(/<title>([\s\S]*?)<\/title>/gi) || [];
    record(
      titles.length === 1 && titles[0].replace(/<\/?title>/gi, "").trim().length > 0,
      `${path} has one non-empty <title>`,
      titles.length ? titles[0].replace(/<\/?title>/gi, "").trim() : "missing",
    );

    const canonical = attr(body, /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)
      || attr(body, /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i);
    const expectedCanonical = path === "/" ? `${base}/` : `${base}${path}`;
    record(canonical === expectedCanonical, `${path} canonical is self-referencing`, canonical || "missing");

    const desc = attr(body, /<meta[^>]+name=["']description["'][^>]*content=["']([^"']+)["']/i);
    record(desc.length >= 50, `${path} has a meta description`, desc ? `${desc.length} chars` : "missing");

    const robots = attr(body, /<meta[^>]+name=["']robots["'][^>]*content=["']([^"']+)["']/i);
    record(!/noindex/i.test(robots), `${path} is indexable (no meta noindex)`, robots || "no robots meta");

    const ogSite = attr(body, /<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i);
    record(ogSite === "Hybrid Stack", `${path} og:site_name is "Hybrid Stack"`, ogSite || "missing");

    const ogTitle = attr(body, /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
    record(!!ogTitle, `${path} has og:title`, ogTitle);

    const lang = attr(body, /<html[^>]+lang=["']([^"']+)["']/i);
    record(!!lang, `${path} declares <html lang>`, lang || "missing");

    const text = visibleText(body);
    const hasBrand = /\bHybrid Stack\b/.test(text);
    // URLs and @handles legitimately use the unspaced form (github.com/HybridStack,
    // @HybridStack) — strip them before looking for the split brand string.
    const brandText = text
      .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
      .replace(/\bgithub\.com\/\S+/gi, " ")
      .replace(/@HybridStack\b/g, " ");
    const badBrand = /\bHybridStack\b/.test(brandText);
    record(hasBrand, `${path} visible text contains "Hybrid Stack"`);
    record(!badBrand, `${path} visible text has no split "HybridStack"`, badBrand ? "found HybridStack in text" : "");

    // The wordmark is markup-split ("Hybrid<span>Stack</span>"), which
    // visibleText() would flatten with a space. Check the element itself with
    // tags stripped and NO space inserted, so a missing space is caught.
    const wordmarks = [...body.matchAll(/<span[^>]*class=["'][^"']*\bbrand-name\b[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*<\/span>/gi)]
      .map((m) => m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
    const badWordmarks = wordmarks.filter((w) => w !== "Hybrid Stack");
    record(wordmarks.length > 0, `${path} renders the "Hybrid Stack" wordmark`, `${wordmarks.length} wordmark(s)`);
    record(
      badWordmarks.length === 0,
      `${path} wordmark text is exactly "Hybrid Stack"`,
      badWordmarks.length ? `found: ${[...new Set(badWordmarks)].join(", ")}` : "",
    );
  } catch (err) {
    record(false, `${path} fetch`, String(err.message || err));
  }
}

const failed = results.filter((r) => !r.ok);
console.log("");
if (failed.length) {
  console.error(`SEO/brand verification FAILED — ${failed.length} of ${results.length} checks failed against ${base}`);
  process.exit(1);
}
console.log(`SEO/brand verification passed — ${results.length} checks green against ${base}`);
