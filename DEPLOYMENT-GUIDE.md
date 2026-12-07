# Hybrid Stack — Deployment Guide

Pushing to GitHub, then deploying on Cloudflare Pages, then attaching your domain.
Each part is independent: **Part A** gets the code online, **Part B** serves it, **Part C** makes it live on your own domain.

---

## Before you start

| Item | Value |
|---|---|
| Site folder | `C:\Users\AL MADINA COMPUTER\WorkBuddy AI\2026-12-03-16-16-10\hybridstack-site` |
| Domain | `hybridstack.dpdns.org` |
| Domain DNS | Already on Cloudflare ✅ |
| GitHub account | `HybridStack` (from your existing repo) |

**Already done for you:** the folder is a standalone git repo with one commit on the `main` branch, containing all 16 site files plus `.gitignore`, `_headers` and `_redirects`.

> ⚠️ **Important:** your Windows home folder (`C:\Users\AL MADINA COMPUTER`) is itself a git repository pointed at the old `HybridStack.github.io` repo. Never run `git add .` from your home folder — it would try to commit every dotfile on your machine. Always `cd` into `hybridstack-site` first. The commands below do this for you.

---

# Part A — Push the code to GitHub

## A1. Open a terminal in the site folder

Open **Git Bash** (installed with Git) and run:

```bash
cd "C:/Users/AL MADINA COMPUTER/WorkBuddy AI/2026-12-03-16-16-10/hybridstack-site"
```

Confirm you're in the right place — this should print the folder path:

```bash
pwd && git status
```

You should see `On branch main` and `nothing to commit, working tree clean`.

## A2. Set your git identity (one time only)

If you've never used git on this machine:

```bash
git config --global user.name "Tariq Mahmood"
git config --global user.email "hello@hybridstack.dpdns.org"
```

Use the **same email as your GitHub account** so commits are attributed to you.

## A3. Create the GitHub repository

**Option A — browser (easier):**

1. Go to <https://github.com/new>
2. **Repository name:** `hybridstack-site`
3. **Visibility:** Public *(required for free Cloudflare Pages)*
4. **Do NOT** check "Add a README", "Add .gitignore", or "Choose a license" — the folder already has files and these would cause a conflict
5. Click **Create repository**

**Option B — terminal (if `gh` is logged in):**

```bash
gh repo create hybridstack-site --public --source=. --remote=origin --push
```

If that succeeds, **skip to Part B** — A4 and A5 are already done.

## A4. Connect the local repo to GitHub

Replace `HybridStack` if your username differs:

```bash
git remote add origin https://github.com/HybridStack/hybridstack-site.git
git remote -v
```

The second command should show `origin` twice (fetch and push).

> If it says `remote origin already exists`, your folder was previously linked elsewhere. Fix with:
> ```bash
> git remote set-url origin https://github.com/HybridStack/hybridstack-site.git
> ```

## A5. Push

```bash
git push -u origin main
```

- A browser window may open asking you to authorise Git Credential Manager — sign in to GitHub and approve.
- On success you'll see `branch 'main' set up to track 'origin/main'`.
- Refresh the GitHub repo page: all 16 files should be listed.

## A6. Verify — and know your update loop

Check the remote is right:

```bash
git log --oneline -1
git remote -v
```

**Every future change follows these three commands:**

```bash
git add -A
git commit -m "Describe what changed"
git push
```

Cloudflare Pages will detect the push and redeploy automatically (Part B4).

---

# Part B — Set up Cloudflare Pages

Keep the existing GitHub Pages site running until Part C is finished. Nothing breaks in between.

## B1. Create the Pages project

1. Sign in at <https://dash.cloudflare.com>
2. Left sidebar → **Workers & Pages**
3. Click **Create**
4. Choose the **Pages** tab (not Workers)
5. Click **Connect to Git**

## B2. Authorise GitHub and pick the repo

1. Click **Connect GitHub** → a GitHub popup opens
2. Choose **Only select repositories** → select `hybridstack-site` → **Install & Authorise**
3. Back in Cloudflare, the repo appears in the list → select it → **Begin setup**

## B3. Build settings

This is a plain static site — there is nothing to build. Enter exactly:

| Setting | Value |
|---|---|
| Project name | `hybridstack-site` (this becomes `hybridstack-site.pages.dev`) |
| Production branch | `main` |
| Framework preset | **None** |
| Build command | *(leave completely empty)* |
| Build output directory | `/` |
| Root directory | *(leave empty)* |
| Environment variables | *(none)* |

Click **Save and Deploy**.

## B4. Wait for the first deploy

You'll see a build log. For a site this size it finishes in under a minute. Wait for **Success**.

Open the temporary URL — `https://hybridstack-site.pages.dev` — and check:

- [ ] Hero, About, Growth, Build, Contact sections all render
- [ ] Styling and fonts load (no bare HTML)
- [ ] Light/dark toggle works
- [ ] Mobile menu opens at narrow width
- [ ] Browser address bar shows a padlock (HTTPS)
- [ ] In Chrome DevTools → **Application → Manifest**, the app name and icons appear
- [ ] In **Application → Service Workers**, `sw.js` shows as activated

If any of these fail, note which one and stop before Part C.

## B5. Understand future deploys

From now on, **every push to `main` auto-deploys to production**. Pushes to other branches create preview URLs like `feature-x.hybridstack-site.pages.dev` — useful for reviewing changes before they go live.

Nothing else to configure.

---

# Part C — Attach your domain

## C1. Remove the old DNS record FIRST

This is the step people skip, and it's the one that causes errors.

1. Cloudflare dashboard → select the `dpdns.org` zone → **DNS → Records**
2. Find the record for `hybridstack` pointing to GitHub Pages (type `CNAME`, target usually `hybridstack.github.io`)
3. Click **Edit** → **Delete**
4. Confirm

If you skip this, the old record fights the new one and you get a 522 error or a stale page.

## C2. Add the custom domain in Pages

1. **Workers & Pages** → `hybridstack-site` → **Custom domains** tab
2. Click **Set up a custom domain**
3. Enter: `hybridstack.dpdns.org`
4. Click **Continue** → **Activate domain**

Because the zone is in the same Cloudflare account, Cloudflare creates the correct CNAME automatically. Do **not** add it by hand.

## C3. Wait for the certificate

Status goes **Initializing → Active**. Usually 1–5 minutes, occasionally up to 15.

If it stays *Initializing* for more than 30 minutes:

1. Confirm no leftover `hybridstack` record exists in DNS
2. Go to **SSL/TLS → Overview** and confirm the mode is **Full (strict)**
3. Remove the custom domain in Pages and re-add it

## C4. Verify the live site

Open `https://hybridstack.dpdns.org` and repeat the B4 checklist. Also test:

```bash
curl -I https://hybridstack.dpdns.org
```

Expect `HTTP/2 200` and a `server: cloudflare` header.

Then confirm the redirects work — these should each return `301`:

```bash
curl -I https://hybridstack.dpdns.org/about
curl -I https://hybridstack.dpdns.org/projects
```

## C5. Optional but recommended

**Always Use HTTPS** — **SSL/TLS → Edge Certificates** → toggle **Always Use HTTPS** on.

**Cache rules** — the included `_headers` file already sets sensible cache policy, so no dashboard changes are needed.

---

# Part D — Email (independent of hosting)

Your email is **not** affected by any of the above. It lives in Cloudflare Email Routing and keeps working whichever host serves the website.

## D1. Check Email Routing

1. Cloudflare dashboard → select the zone → **Email → Email Routing**
2. If it's not enabled, click **Enable Email Routing**
3. Under **Destination addresses**, add your real inbox (e.g. your Gmail)
4. Open that inbox and click the verification link
5. Under **Routing rules → Custom addresses**, create:
   - Custom address: `hello`
   - Action: **Send to** → your verified destination
6. Save
7. Send a test email to `hello@hybridstack.dpdns.org` and confirm it arrives

Cloudflare writes the required MX and SPF records automatically — don't edit them manually.

## D2. What breaks this later

Two things, both avoidable:

- **Replacing MX records** with another provider's — that silently stops forwarding.
- **Deleting the zone** from Cloudflare. Keep the DNS zone even if you move hosting.

## D3. Sending *from* that address

Email Routing only **receives** and forwards. To reply *as* `hello@hybridstack.dpdns.org`, add it in Gmail under **Settings → Accounts → Send mail as**, using your provider's SMTP details. Cloudflare does not provide outbound SMTP — that requires a paid mail provider.

---

# Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| **522 Connection timed out** | Old DNS record still exists, or CNAME added manually before activating in Pages | Delete the `hybridstack` DNS record, then re-add the domain in Pages |
| **404 on the root URL** | Build output directory isn't `/` | Project → Settings → Builds → set output to `/`, then retry deploy |
| **Unstyled page (bare HTML)** | Assets didn't upload | Confirm `assets/` is in the repo and that the build log lists all files |
| **Old content still showing** | Browser or service-worker cache | Hard reload (Ctrl+Shift+R), or DevTools → Application → Service Workers → Unregister |
| **Service worker not registering** | Not served over HTTPS, or `sw.js` is at the wrong path | Confirm `https://…` and that `sw.js` sits at the site root |
| **"PWA not installable" in Chrome** | Manifest icons missing or wrong sizes | DevTools → Application → Manifest; all icons must load with 192 and 512 sizes |
| **GitHub push rejected (`! [rejected]`)** | Remote has commits yours doesn't | `git pull --rebase origin main` then push again |
| **`fatal: not a git repository`** | You're not in the site folder | Re-run the `cd` command from A1 |
| **`error: remote origin already exists`** | Folder previously linked | `git remote set-url origin <correct-url>` |
| **Commits show wrong author** | Git identity unset | Run A2, then `git commit --amend --reset-author` |

---

# Recovery: roll back or go back to GitHub Pages

**Roll back a bad deploy** — **Workers & Pages → hybridstack-site → Deployments**, find the last good deployment, click **⋯ → Rollback to this deployment**. Takes seconds.

**Return to GitHub Pages** — delete the custom domain from Pages, then re-create the `hybridstack` CNAME pointing at `hybridstack.github.io`. Your old repo still exists; only DNS changed.

---

# Quick reference

```bash
# Go to the site folder (do this first, every session)
cd "C:/Users/AL MADINA COMPUTER/WorkBuddy AI/2026-12-03-16-16-10/hybridstack-site"

# One-time setup (already done)
git init
git remote add origin https://github.com/HybridStack/hybridstack-site.git
git branch -M main

# Publish a change
git add -A
git commit -m "Update hero copy"
git push

# Check what's uncommitted
git status
```

**Order of operations, condensed:** push to GitHub → create Pages project (no build command, output `/`) → delete the old `hybridstack` DNS record → add the custom domain in Pages → wait for *Active* → verify HTTPS and the `/about` redirect → confirm email still forwards.
