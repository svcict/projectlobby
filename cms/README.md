# Lobby CMS

An editing app for the kiosk and phone page, so staff can change the words, figures, photos and programs at any time, without GitHub accounts and without a developer.

```
staff browser ──▶ Cloudflare Worker (this folder) ──▶ GitHub repository ──▶ GitHub Pages ──▶ kiosk (every ~5 min) and phones
   sign in with      checks the sign-in, checks the        one commit per save,        the lobby TV picks the new files up by itself
   an emailed code   content, saves it                     so every change is kept
```

- **Editing app** (`admin/`, React): forms for the home text, each pillar, each program and each of its tabs, with a live phone preview, photo upload, a "what is wrong" list, and history.
- **Service** (`worker/`): signs people in, refuses content that would break a screen (`../shared/content-schema.mjs`, the same check the website's build uses), and saves to GitHub in a single commit. Staff never see GitHub.
- **Content** lives in `../data/copy.json` and `../data/programs.json`; `copy.js` and `programs.js` are generated from them (by the service on every save, by `node tools/build-content.mjs` by hand).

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

## Put it online (one-off, about 30 minutes)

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

`npm test` runs the service against a pretend GitHub and pretend Cloudflare Access: sign-in checks, saving, refusal of bad content, conflicts, uploads, history and restore.
