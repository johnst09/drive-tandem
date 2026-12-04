# drive-tandem

Owner-operator recruiting sites and tools for Tandem.

## Layout

| Path | What it is | Deployed to |
|------|------------|-------------|
| `site/` | Static driver apply site (plain HTML, no build step) | Cloudflare Pages, `drive.tandemtms.com` |
| `app/` | Reserved for the onboarding app (React, later) | Not yet |

### `site/`

- `index.html`: programs page that links to each carrier and market.
- `us1-chicago/index.html`: US1 Logistics, Chicago intermodal apply page.
- `_redirects`: Cloudflare Pages redirects (`/us1_chicago` and `/us1` go to `/us1-chicago/`).

The apply form posts to the Supabase edge function `submit-lead` in the OO_Recruiting project, using the
project's public anon key. That key is meant to be public. Never commit a service role key or other secret here.

Add `?src=craigslist`, `?src=facebook`, and so on to a link to tag where a lead came from.

### Add a carrier or market

1. Copy `site/us1-chicago/` to a new folder named for the program, for example `site/acme-joliet/`.
2. Change the terms on the page and the program slug it sends (lowercase letters, numbers and dashes, 3 to 40 characters).
3. Add a link to it on `site/index.html`.
4. Push. Cloudflare Pages deploys on its own.

## Deploy settings (Cloudflare Pages)

- Framework preset: None
- Build command: (empty)
- Build output directory: `site`
- Production branch: `main`
