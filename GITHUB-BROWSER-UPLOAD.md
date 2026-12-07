# Uploading Hybrid Stack to GitHub — Browser Only

No terminal, no Git commands. Everything below happens in your web browser.

**What you'll upload:** the folder `github-upload` in your workspace.
Full path: `C:\Users\AL MADINA COMPUTER\WorkBuddy AI\2026-12-03-16-16-10\github-upload`

It contains 17 files, 301 KB total — already checked, all paths resolve correctly.

---

## Why this specific method

GitHub's browser uploader **cannot create folders by hand**. You can only upload a file, and nested paths like `assets/css/style.css` have to come along automatically.

That leaves exactly one reliable approach: **drag the whole folder onto the upload page.** The browser reads the folder structure and recreates `assets/`, `assets/css/`, `assets/js/` and `assets/img/` for you.

Do **not** try to create `assets` as a new file named `assets/css/style.css`. It fails quietly and you get a broken site.

---

## Step 1 — Open the "new repository" page

Go to: <https://github.com/new>

Sign in as **HybridStack** (or your own account — but be consistent, because Cloudflare will ask for permission on that account later).

## Step 2 — Name the repository

| Field | Enter exactly this |
|---|---|
| **Repository name** | `hybridstack-site` |
| **Description** | *Optional — e.g. "Brand site for Hybrid Stack"* |
| **Visibility** | **Public** ← required for free Cloudflare Pages |
| **Add a README file** | **Leave unticked** |
| **Add .gitignore** | **Leave as "None"** |
| **Choose a license** | **Leave as "None"** |

**All three checkboxes must stay empty.** You already have an `index.html` and a `.gitignore`. If GitHub creates its own versions, they collide with your files and you'll have to resolve a conflict inside the browser editor.

Click **Create repository**.

## Step 3 — You'll land on a mostly-empty repo

You'll see a page saying *"Quick setup — if you've done this kind of thing before"* with code snippets. **Ignore all of it.**

Find the link near the middle that says:

> **uploading an existing file**

Click it. (Or go directly to `https://github.com/HYBRIDSTACK/hybridstack-site/upload/main` — replace `HYBRIDSTACK` with your username.)

## Step 4 — Open File Explorer next to your browser

Press **Win + E** to open File Explorer.

Paste this into the address bar and press Enter:

```
C:\Users\AL MADINA COMPUTER\WorkBuddy AI\2026-12-03-16-16-10
```

You'll see a folder named **`github-upload`**.

> ⚠️ Make sure you open **`github-upload`**, not `hybridstack-site`. The `hybridstack-site` folder contains a hidden `.git` directory with your local commit history — uploading it creates confusing nested-repo problems. `github-upload` is the clean copy, built exactly for this.

## Step 5 — Reveal hidden files first

One file, **`.gitignore`**, starts with a dot. Windows hides it by default, and it may not get dragged along.

In File Explorer: **View** tab → tick **Hidden items**.

(In Windows 11 the View menu is a dropdown labelled **View → Show → Hidden items**.)

## Step 6 — Drag the folder contents onto the page

1. Double-click into **`github-upload`** so you see the files inside it
2. Select everything: **Ctrl + A**
3. Drag the selection onto the dashed drop zone on the GitHub page

You should see GitHub list every file, including:

```
index.html
manifest.webmanifest
sw.js
robots.txt
sitemap.xml
_headers
_redirects
.gitignore
DEPLOYMENT-GUIDE.md
GITHUB-BROWSER-UPLOAD.md
assets/css/style.css
assets/js/main.js
assets/img/favicon.svg
assets/img/apple-touch-icon.png
assets/img/icon-192.png
assets/img/icon-512.png
assets/img/icon-maskable-512.png
```

**Check the count: 17 files.** If you see fewer, something didn't drag.

### If drag-and-drop refuses to work

Chrome and Edge sometimes block folder drags. Fallback:

1. Click **choose your files**
2. Navigate into `github-upload` and select the **visible root files** (`index.html`, `sw.js`, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, `_headers`, `_redirects`, `DEPLOYMENT-GUIDE.md`, `GITHUB-BROWSER-UPLOAD.md`) → Open
3. GitHub shows them as pending
4. Now do the same again, and this time navigate **into `assets`** → select `css`, `js`, `img` folders (folders can be selected in the file picker) → Open
5. `.gitignore` may be skipped by the picker — add it in Step 9

Either way, the file list on the page is your source of truth. It must show `assets/css/style.css`, not a file literally named `assets/css/style.css`.

## Step 7 — Commit message

Scroll down to **Commit changes**.

| Field | Enter |
|---|---|
| Commit message | `Initial commit: Hybrid Stack brand site (PWA-ready)` |
| Extended description | *leave empty* |
| Commit directly to the `main` branch | **selected** (default) |

Click **Commit changes**.

## Step 8 — Verify the result

You'll land on the repo file listing. Confirm:

- [ ] Root shows `index.html`, `sw.js`, `_headers`, `_redirects`, `manifest.webmanifest`
- [ ] There is an `assets` **folder** (blue folder icon) — click into it and confirm `css`, `js`, `img` all exist inside
- [ ] `assets/img` contains **5** files
- [ ] The file count in the header reads **17 files**
- [ ] Click `index.html` → it shows your HTML, not "unsupported file"

If `assets` is missing or `index.html` is absent, **delete the repo and start over**. Fixing a mis-nested upload through the browser editor is far slower than a clean retry.

## Step 9 — Add `.gitignore` manually, if it's missing

It's optional and affects nothing in production, but it keeps future uploads tidy.

1. In the repo, click **Add file → Create new file**
2. In the filename box, type exactly: `.gitignore`
3. Paste:
   ```
   .DS_Store
   Thumbs.db
   desktop.ini
   *.swp
   shots/
   node_modules/
   .env
   .env.local
   ```
4. Click **Commit changes** → **Commit directly to the main branch**

---

## Step 10 — Know your future update loop

This is the one real cost of choosing the browser route: **there is no `git push`.** Every change is another upload.

To edit a file:

1. In the repo, click the file (e.g. `index.html`)
2. Click the **pencil icon** (Edit this file)
3. Make the change → **Commit changes**

To replace images:

1. Navigate to `assets/img`
2. Click **Add file → Upload files**
3. Drag the new image in — GitHub overwrites the file of the same name
4. Commit

To add a brand-new section or swap the whole design, upload again the same way — GitHub asks you to commit the differences.

**Good news:** Cloudflare Pages watches the repo. Every commit triggers a redeploy in about 30–60 seconds. You never touch Cloudflare again after the initial setup.

---

## Common problems

| What you see | What it means | Fix |
|---|---|---|
| `assets` missing; a file named `assets/css/style.css` exists | You typed a path into the filename box instead of dragging | Delete the repo, redo Step 6 with drag-and-drop |
| Site loads with no styling | `assets/css/style.css` didn't upload | Open `assets` → confirm `css/style.css` exists |
| GitHub says *"This file already exists"* | You created a README at repo creation | Open the README, delete it, commit |
| Only ~10 files uploaded | `.gitignore` and/or `_headers` skipped by the picker | Add them manually via **Add file → Create new file** |
| Images 404 but CSS works | `assets/img` folder never uploaded | **Add file → Upload files** → navigate into `assets/img` → drag images |
| "Uploads are disabled" | Account flag or org policy | Check GitHub **Settings → Repositories** for restrictions |

---

## After the upload is confirmed

Proceed to **Part B — Cloudflare Pages** in `DEPLOYMENT-GUIDE.md`.

The only setting that matters: **build command empty, build output directory `/`**. This site has no build step, so Cloudflare just serves the files as-is.

Then Part C — and remember the order: **delete the old `hybridstack` DNS record before adding the custom domain in Pages**, or you'll get a 522 error.
