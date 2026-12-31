# NexDev Studio — Independent Cloudflare deployment

This edition lets you own the code in GitHub and run the public portfolio and private admin dashboard in your own Cloudflare account. It is separate from the original ChatGPT-hosted portfolio. It does not reuse its sign-in or database.

## How the project works

```text
Visitors ──> Browser ──> Cloudflare Worker ──> D1 database
Owner ──> Cloudflare Access sign-in ──> /admin ──> Worker API ──> D1
                                           └──> R2 image storage
GitHub ──> source code / changes ──> Wrangler ──> Worker
```

| File | Purpose |
| --- | --- |
| `web/portfolio.html`, `style.css`, `script.js` | Public portfolio layout and interactions |
| `web/admin.html`, `admin.css`, `admin.js` | Dashboard and API calls |
| `web/defaults.json` | Starting profile, experience, skills and projects |
| `worker/index.js` | Server-side routes, authorization, validation, persistence and rendering |
| `drizzle/0000_portfolio.sql` | Database schema |
| `wrangler.jsonc` | Cloudflare deployment and resource bindings |
| `scripts/dev.mjs` | LOOPBACK-ONLY local preview and SQLite storage |
| `tests/portfolio.test.mjs` | Automated API and authorization checks |

## Phase 1 — Run locally in VS Code (Windows)

Install Git, Node.js 24 or newer, and VS Code. Extract the ZIP, then open the **NexDev-Studio-Cloudflare** folder (not the ZIP itself). Open Terminal → New Terminal.

```powershell
node -v
npm -v
git --version
npm run dev
```

Open [portfolio](http://127.0.0.1:4173/) and [admin](http://127.0.0.1:4173/admin). Edit your profile or add a project, then click **Publish changes**. Refresh the home page. Local test content is stored under `.local-data/`, not in Cloudflare. Stop with Ctrl+C.

The local Node adapter simulates the owner through an in-process context and binds only to loopback. Do not run it on any public server, tunnel it, or set up port forwarding to it. The actual deployed Worker never uses the local adapter.

If PowerShell blocks npm or npx scripts, use `npm.cmd` or `npx.cmd` instead.

Run the checks any time with:

```powershell
npm test
npm run validate
```

## Phase 2 — Save source code to your GitHub

Create a **new private** repository named `nexdev-portfolio-cloudflare` at https://github.com/new. Do not overwrite your earlier portfolio repository. Leave the README, license, and .gitignore initialization unchecked because those files already exist here.

In the project terminal, install the pinned Wrangler deployment CLI from the included lockfile, then initialize Git.

```powershell
npm ci
git init
git add .
git commit -m "Initial NexDev portfolio"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/nexdev-portfolio-cloudflare.git
git push -u origin main
```

Replace YOUR_GITHUB_USERNAME with your GitHub username. Authenticate via Git Credential Manager or the browser if requested. A private repository can still serve a public website. Keep secrets and local data out of Git; the included .gitignore excludes them. If Git requests your name/email, configure your Git identity first.

## Phase 3 — Create your Cloudflare resources

Create/sign in to your account at https://dash.cloudflare.com. In the same terminal:

```powershell
npx wrangler login
npx wrangler whoami
npx wrangler d1 create nexdev-portfolio-db
npx wrangler r2 bucket create nexdev-portfolio-media
```

If you have more than one Cloudflare account, select the one you own and want to use. If the name exists, select a new unique name or deliberately use an empty resource you own. Do not use somebody else's existing database.

D1 is the database; R2 stores photos and project images. R2 may require payment/billing setup: review Cloudflare's pricing and terms before enabling it. Do not enable public bucket access or a public R2 domain; the Worker serves only published images to visitors.

The D1 creation output includes your database ID. Open `wrangler.jsonc` and replace `PASTE_D1_DATABASE_ID_HERE` with that ID. If you chose different resource names, update both `database_name` and `bucket_name`. Keep the binding names `DB` and `MEDIA` as written.

Create the table and deploy the bundled front-end/backend:

```powershell
npx wrangler d1 migrations apply nexdev-portfolio-db --remote
npm run deploy
```

Use your actual database name if changed. The migration creates the table if absent; it does not erase saved content. If Wrangler asks you to select/set up a workers.dev subdomain, follow its prompt. Keep the URL it returns, for example `https://nexdev-portfolio.YOUR_SUBDOMAIN.workers.dev` (an example, not a live link).

**At this stage the homepage works and the owner dashboard fails closed with 403 until you configure the following sign-in steps.** Never deploy the local server or remove the authentication checks to make the dashboard load.

## Phase 4 — Protect the admin with Cloudflare Access

1. In your Cloudflare dashboard enable Zero Trust if not already enabled. Review any account/plan setup prompts.
2. Go to **Zero Trust → Access controls → Applications → Create new application**. Choose **Self-hosted and private** (self-hosted Access application).
3. Add your actual Worker **public hostname** without the scheme, with these two destinations in the *same* Access application:
   - `YOUR_WORKER_HOSTNAME/admin`
   - `YOUR_WORKER_HOSTNAME/admin/*`
   The second covers admin JS, API and private image previews. The exact path covers the dashboard entry. Do not protect the whole Worker, since recruiters should be able to see `/` without signing in. Cloudflare supports hostname/path protection for workers.dev URLs as well as custom domains; use your actual hostname, not the placeholder.
4. Name the application **NexDev Admin**. Add an **Allow** policy whose Include rule is **Emails** with *only your specific owner email*. Do not choose Everyone or an entire email domain. Select a sign-in method you can use, such as One-time PIN by email; MFA can be required if supported by your configured method.
5. Save the application. Open its settings and copy its **Application Audience (AUD) Tag** from Additional settings.
6. Go back to the VS Code terminal and set both runtime secrets:

```powershell
npx wrangler secret put PORTFOLIO_OWNER_EMAIL
npx wrangler secret put CF_ACCESS_AUD
```

When prompted, type/paste your exact owner email and then the AUD tag from the same Access application, respectively. Do not put these values in Git or the browser's JS. The command updates your Worker. No passwords or development identity are deployed; Cloudflare Access supplies verified identity through `ctx.access`. The Worker requires both the correct application audience and owner email on every admin route.

Cloudflare's help: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ and https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/

## Phase 5 — Verify before sharing

1. In an incognito window go to your Worker URL. Homepage should display without a login.
2. Open its `/admin` URL. You should get the Cloudflare Access login or access denied.
3. Open `/admin/api/content` incognito without signing in. It must not return portfolio admin JSON. The same applies to `/admin/app.js` and all admin API requests.
4. In another browser window sign into `/admin` with your owner email. Edit a harmless text field, publish, refresh the public page, and revert the test edit.
5. Upload a test image; check its preview, publish, and verify it displays publicly only after publishing. Remove the test image reference afterward.
6. Sign out or use a new incognito window and confirm the admin is still protected. Share only the homepage URL with recruiters.

If a deployed dashboard still displays 403 after signing in: check the actual hostname and both Access paths, that the paths belong to one Access application, exact email, AUD, and that the deployment has no static assets binding (this project embeds all assets inside the Worker so Access context reaches it). Do not bypass the server checks. Cloudflare's Access identity API supplies the trusted context on authenticated requests, as documented at the link in Phase 4.

## Phase 6 — Manage your portfolio day to day

| What you want to change | Where to do it |
| --- | --- |
| Job experience, projects, profile, skills, education, photo | Online `/admin` dashboard, then Publish changes |
| Logo, design, layout, feature, API | Edit source in VS Code, test, commit, deploy |
| Domain name or hosting | Cloudflare dashboard |
| Text backup | Admin → Overview → Download current content |

Your portfolio saves published content to D1 immediately; a new Git commit or deployment is not needed for ordinary content updates. To migrate changes from the original hosted portfolio or local preview, export a JSON backup from that dashboard, then import it into the new admin dashboard and publish. Image backups store image URLs only: old uploaded `/media/` paths point to files in the old host and must be re-uploaded in the new dashboard. External HTTPS URLs can remain unchanged. The initial seed is already included.

To publish new functionality or design updates:

```powershell
npm test
git add .
git commit -m "Update portfolio"
git push
npm run deploy
```

The same cloud database and bucket are reused, so changing code does not reset your saved content. A change in `web/defaults.json` affects only a database with no saved record; use the admin dashboard for live content changes. Back up content before a major schema change. Never commit secret values. Optional later: connect the private GitHub repo to Cloudflare Workers Builds for automatic deployment on push using build command `npm run build` and deploy command `npx wrangler deploy` (after initial resource and Access configuration).

## How frontend and backend connect

The browser sends same-origin requests to the Worker, for example:

```js
const response = await fetch('/admin/api/content');
const { data, revision } = await response.json();
```

When you publish, the client sends the complete updated portfolio and current revision:

```js
const response = await fetch('/admin/api/content', {
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ data, revision })
});
if (!response.ok) throw Error('Publish failed');
```

The server checks the Access identity, exact audience, owner email, origin, input and revision. It uses parameterized SQL to write to D1; public routes render only the latest published record. The upload endpoint accepts only limited-size image files. The browser can preview draft images using authenticated `/admin/media/...` routes, while visitors can access only referenced published images at `/media/...`.

## Troubleshooting

- **npm/npx blocked in PowerShell:** use `npm.cmd` / `npx.cmd`.
- **Database ID invalid:** paste the real UUID in wrangler.jsonc.
- **503 public homepage:** check the DB binding and apply the remote migration; inspect Cloudflare Worker logs.
- **403 admin:** correct Access app paths and both runtime secrets; do not disable authorization.
- **Image upload fails:** ensure R2 is enabled, created and bound as MEDIA, and file size/type is allowed.
- **No new content after code deploy:** edit existing saved content via the dashboard.
- **Local vs production content differs:** they're intentionally separate.

## Official documentation

- [Deploying Workers](https://developers.cloudflare.com/workers/static-assets/get-started/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [R2 Worker binding](https://developers.cloudflare.com/r2/get-started/workers-api/)
- [Cloudflare Access and verified identity](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [Access paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)
- [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

Local build and five automated API tests were run successfully, including checks for fake headers, wrong owner/audience, cross-origin updates and private media. Actual hosted deployment, Cloudflare login and billing are not yet tested because they depend on your account.

Wrangler 4.177.0 also packaged the Worker successfully in a dry-run and applied the SQL migration to a test database. Native Wrangler dev could not start on the test computer due to its restricted network-interface access; the portable local Node preview and API integration checks did pass.
