#!/usr/bin/env node
/**
 * Static link / anchor / placeholder gate for the Hybrid Stack site.
 *
 * Zero dependencies. Runs against the files in this repo, so it works in CI
 * before anything is deployed.
 *
 *   node scripts/check-links.mjs
 *
 * Checks every <a href> and <img src>/<link href>/<script src> in the HTML
 * pages, plus the service worker precache list:
 *   - no href="#" / empty href placeholders
 *   - every internal path resolves to a file in the repo
 *   - every #fragment resolves to an id (or name) on the target page
 *   - every precached URL in sw.js exists on disk
 */

import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["index.html", "privacy/index.html", "404.html"];
const SKIP_SCHEMES = /^(https?:|mailto:|tel:|data:|javascript:|blob:)/i;

const errors = [];
let checked = 0;

const rel = (p) => relative(ROOT, p).split(sep).join("/") || ".";

function readPage(relPath) {
  const abs = join(ROOT, relPath);
  if (!existsSync(abs)) {
    errors.push(`${relPath}: page file is missing`);
    return null;
  }
  return readFileSync(abs, "utf8");
}

function idsIn(html) {
  const ids = new Set();
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) ids.add(m[1]);
  for (const m of html.matchAll(/<a[^>]*\sname="([^"]+)"/gi)) ids.add(m[1]);
  return ids;
}

/** Resolve a root-relative or relative URL path to a file on disk, or null. */
function resolveFile(urlPath, fromPage) {
  const clean = decodeURIComponent(urlPath.split("#")[0].split("?")[0]);
  if (!clean) return null;
  let target;
  if (clean.startsWith("/")) {
    target = join(ROOT, clean);
  } else {
    target = resolve(join(ROOT, dirname(fromPage)), clean);
  }
  if (!target.startsWith(ROOT)) return null;
  if (existsSync(target) && statSync(target).isDirectory()) {
    target = join(target, "index.html");
  }
  return existsSync(target) ? target : null;
}

// Preload pages so cross-page anchors can be checked.
const pageHtml = new Map();
const pageIds = new Map();
for (const p of PAGES) {
  const html = readPage(p);
  if (html !== null) {
    pageHtml.set(p, html);
    pageIds.set(p, idsIn(html));
  }
}

for (const page of PAGES) {
  const html = pageHtml.get(page);
  if (!html) continue;

  // Strip comments so commented-out links are not linted.
  const live = html.replace(/<!--[\s\S]*?-->/g, "");
  const refs = [
    ...live.matchAll(/\shref="([^"]*)"/gi),
    ...live.matchAll(/\ssrc="([^"]*)"/gi),
  ].map((m) => m[1].trim());

  for (const raw of refs) {
    if (raw === "" || raw === "#") {
      errors.push(`${page}: placeholder link (href="${raw}")`);
      continue;
    }
    if (SKIP_SCHEMES.test(raw)) continue;

    checked++;
    const [pathAndQuery, hash = ""] = raw.split("#");
    const pathPart = pathAndQuery.split("?")[0];

    if (!pathPart) {
      // Same-page fragment.
      if (hash && !pageIds.get(page).has(hash)) {
        errors.push(`${page}: broken anchor #${hash}`);
      }
      continue;
    }

    const file = resolveFile(pathPart, page);
    if (!file) {
      errors.push(`${page}: missing target ${raw}`);
      continue;
    }

    // If the target is one of our HTML pages and a fragment is given, check it.
    if (hash) {
      const targetRel = rel(file);
      const targetIds = pageIds.get(targetRel) ?? idsIn(readFileSync(file, "utf8"));
      if (!targetIds.has(hash)) {
        errors.push(`${page}: broken anchor ${raw} (no id="${hash}" in ${targetRel})`);
      }
    }
  }
}

// Service worker precache list must point at real files.
const swPath = join(ROOT, "sw.js");
if (existsSync(swPath)) {
  const sw = readFileSync(swPath, "utf8");
  const block = sw.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\]/);
  if (block) {
    for (const m of block[1].matchAll(/"([^"]+)"/g)) {
      const url = m[1];
      checked++;
      if (!resolveFile(url, "index.html")) {
        errors.push(`sw.js: precache entry ${url} does not exist`);
      }
    }
  }
}

if (errors.length) {
  console.error(`\nLink check FAILED — ${errors.length} problem(s):\n`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error("");
  process.exit(1);
}

console.log(`Link check passed — ${checked} internal references across ${PAGES.length} pages, 0 placeholders, 0 broken targets.`);
