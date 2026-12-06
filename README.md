# drive-tandem

Owner-operator recruiting sites and tools for Tandem.

## Layout

| Path | What it is | Deployed to |
|------|------------|-------------|
| `site/` | Static driver apply site (plain HTML, no build step) | Cloudflare Workers (static assets), `drive.tandemtms.com` |
| `app/` | Owner-operator onboarding staff app (Vite + React). See `app/README.md`. Database migrations in `app/supabase/migrations/` | Cloudflare Workers, `onboard.tandemtms.com` (not yet deployed) |

### `site/`

- `index.html`: programs page that links to each carrier and market.
- `us1-chicago/index.html`: US1 Logistics, Chicago intermodal apply page.
- `_redirects`: redirects (`/us1_chicago` and `/us1` go to `/us1-chicago/`).

The apply form posts to the Supabase edge function `submit-lead` in the OO_Recruiting project, using the
project's public anon key. That key is meant to be public. Never commit a service role key or other secret here.

Add `?src=craigslist`, `?src=facebook`, and so on to a link to tag where a lead came from.

### Add a carrier or market

1. Copy `site/us1-chicago/` to a new folder named for the program, for example `site/acme-joliet/`.
2. Change the terms on the page and the program slug it sends (lowercase letters, numbers and dashes, 3 to 40 characters).
3. Add a link to it on `site/index.html`.
4. Merge to `main`. Cloudflare deploys on its own.

## Deploy (Cloudflare Workers, static assets)

`wrangler.jsonc` serves `site/` as static assets from a Worker named `drive-tandem`. There is no build.

- Build command: (empty)
- Deploy command: `npx wrangler deploy`
- Production branch: `main`
- Custom domain: `drive.tandemtms.com`

`site/_redirects` works the same on Workers static assets as it did on Pages.
