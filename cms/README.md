# Lobby CMS

An editing app for the kiosk and phone page, so staff can change the words, figures, photos and programs at any time, without a developer. It can run straight from the GitHub page (editors use their own GitHub token) or, if editors should not need GitHub accounts, through a small Cloudflare service (emailed sign-in code).

```
staff browser ──▶ Cloudflare Worker (this folder) ──▶ GitHub repository ──▶ GitHub Pages ──▶ kiosk (every ~5 min) and phones
   sign in with      checks the sign-in, checks the        one commit per save,        the lobby TV picks the new files up by itself
   an emailed code   content, saves it                     so every change is kept
```

- **Editing app** (`admin/`, React): forms for the home text, each pillar, each program and each of its tabs, with a live phone preview, photo upload, a "what is wrong" list, and history.
- **Service** (`worker/`): signs people in, refuses content that would break a screen (`../shared/content-schema.mjs`, the same check the website's build uses), and saves to GitHub in a single commit. Staff never see GitHub.
- **Content** lives in `../data/copy.json` and `../data/programs.json`; `copy.js` and `programs.js` are generated from them (by the service on every save, by `node tools/build-content.mjs` by hand).

## Two ways to run it

| | **GitHub only** (what you chose) | **Cloudflare service** |
|---|---|---|
| Where the editing app lives | your GitHub page, `/admin/` | a Cloudflare Worker |
| Editors need | a free GitHub account with write access, and their own access token | only an email address (emailed sign-in code) |
| Extra hosting | none | a free Cloudflare account, about 30 minutes of setup |
| What an editor's access can do | anything in the repository (the CMS only writes content, but the token is not limited to that) | only edit content and add photos |
| Build the app with | `npm run build:github` (writes `../admin/`) | `npm run build` (writes `dist/`) |

Both run the same checks and make the same single commit per save (`core/cms-core.mjs`).

## GitHub-only mode: set up and use

**One-off (an owner of the repository):**
1. Give each editor a free GitHub account, and add them to the repository (Settings → Collaborators, or an organisation team) with **Write** access. Turn on two-factor sign-in for them (GitHub → Settings → Password and authentication).
2. Build and publish the app: `cd cms && npm install && npm run build:github`, then commit the new `admin/` folder and push. It appears at `https://svcict.github.io/projectlobby/admin/` a minute later. Do this again only when the app itself changes.

**Each editor, once (and again when the token expires):**
1. Open the page. It explains how to create a *fine-grained token*: only the website repository, **Contents: Read and write**, with an expiry.
2. Paste the token, press *Sign in*. It is kept for this browser tab only, unless "Remember it on this computer" is ticked.
3. Edit, then press *Save and publish*. The kiosk updates within about 5 minutes.

**Things to know:**
- Anyone can open the page and see the sign-in box, but it does nothing without a token that has write access.
- A token is as powerful as the account that made it, limited to this repository. Treat it like a password: short expiry, never pasted anywhere else, revoke it (GitHub → Settings → Developer settings) if a computer is lost.
- The page shares the web address `svcict.github.io` with the organisation's other GitHub Pages sites. Do not tick "Remember it on this computer" on a shared computer, and keep scripts from other sites off this repository.
- Commits are credited to the editor's GitHub name, so the history shows who changed what.
- Because write access to the repository is write access to everything, consider turning on two-factor sign-in for all editors and keeping the list short (this is the first point of `security_best_practices_report.md`).

## What editors can change

Every word of interface text; pillar names and descriptions; programs (add, rename, reorder, delete, switch the page on or off); each program's main photo, introduction, tabs (impact figures, features, pilot results, packages, lists, about, three-step cycles) and contact box; and upload new photos (png, jpg, webp, up to 4 MB).

Not in the CMS (a developer changes these): colours and layout, the list of drawn icons, the chart drawings, the logo and animations, the QR codes.

## Try it on your own computer (no accounts needed)

```
cd cms
npm install
npm run build
node test/serve-fake.mjs        # then open http://127.0.0.1:8790/
```

This runs the real app and service against an in-memory pretend repository, signed in as a pretend editor. Nothing real is touched.

## Cloudflare service: put it online (one-off, about 30 minutes)

You need: a free [Cloudflare](https://dash.cloudflare.com) account, someone who can create a GitHub token for the repository, and the list of staff email addresses.

1. **A GitHub token for the service.** GitHub → Settings → Developer settings → Personal access tokens → *Fine-grained tokens* → Generate. Resource owner: the organisation. *Only select repositories*: `svcict/projectlobby` and nothing else. Permissions: **Contents: Read and write** (Metadata: Read is added automatically). Set an expiry and put the renewal date in a calendar: when it lapses, saving stops (the kiosk keeps showing its last content).
2. **Deploy the service.**
   ```
   cd cms
   npm install
   npx wrangler login
   npx wrangler secret put GITHUB_TOKEN        # paste the token when asked
   ```
   Edit `wrangler.toml`: set `ADMINS` to the email addresses of the people who may also restore earlier versions. Then `npm run deploy`. It prints the address, like `https://lobby-cms.<your-account>.workers.dev`.
3. **Put the sign-in in front of it (do not skip: until this is done the service refuses everyone).** In Cloudflare: *Zero Trust → Access → Applications → Add an application → Self-hosted*. Use the service's address. Add one *Allow* policy listing the staff emails (or the organisation's email domain) with the **One-time PIN** login method (staff get a six-digit code by email; no passwords exist anywhere). Save, then copy two values into `wrangler.toml` and run `npm run deploy` again:
   - `ACCESS_AUD`: the application's *Audience (AUD) tag*
   - `ACCESS_TEAM_DOMAIN`: your team domain, like `ayala.cloudflareaccess.com`
4. **Check it.** Open the service's address in a private window. You should be asked for your email, receive a code, and land on the editor. Make a small change, press *Save and publish*, and look for the commit in the repository's history ("Content: … (edited in the CMS by name)"). The kiosk picks it up within about 5 minutes.

Adding or removing an editor is only a change to the Access policy; nothing else needs touching.

## How safe is it?

- Only people on the Access list get in; every request is checked again by the service (signature, audience, issuer, expiry).
- Anything that is not a valid edit is refused with the exact place to fix, before anything is saved: missing figures, photos that are not on the site, links that are not `https:`, `mailto:` or `tel:` (no `javascript:`), over-long text that would not fit.
- Uploads are checked by their real contents (png, jpg or webp only; no SVG, which can carry script) and size.
- One save is one commit, so there is always a history. Two people editing at once cannot overwrite each other: the second is told to reload. Administrators can put any earlier version back.
- The GitHub token is only held by the service, limited to this repository.
- The service's own page sets a strict Content Security Policy (`admin/public/_headers`).
- Commit history on a public repository shows the editor's name before the `@` only, never the full email.
- What this does **not** do: it cannot stop an authorised editor from publishing something wrong, because a save goes live without approval (that was the choice made). The history makes a mistake easy to undo,.

## Tests

`npm test` runs both modes against a pretend GitHub (and pretend Cloudflare Access for the service): sign-in checks, saving, refusal of bad content, conflicts, uploads, history and restore.
