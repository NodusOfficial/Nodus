# Vercel deployment

NODUS supports a second hosting target without replacing its existing Cloudflare runtime.

## Deployment boundary

- Vercel hosts the static public site and customer-facing HTML, CSS and browser JavaScript.
- Vercel rewrites `/api`, `/api/*`, `/billing/return` and `/billing/cancel` to the existing Cloudflare Pages application at `https://nodus-official.pages.dev`.
- Cloudflare remains responsible for the advanced-mode `_worker.js`, API execution, D1, Workers AI and the separately deployed scheduled sales Worker.
- Cloudflare configuration, Wrangler files, D1 migrations and the Cloudflare GitHub Actions workflow remain unchanged.

This is a hosting split, not a backend migration. The Vercel deployment does not execute the Cloudflare Worker and does not provision or copy D1 data.

## Build

The Vercel build runs:

```sh
npm run build:vercel
```

The script copies the approved browser assets into `dist/`. Vercel serves that directory as static output. The Cloudflare production build remains:

```sh
npm run build
```

Do not replace the Cloudflare build command with the Vercel build command in the Cloudflare Pages project.

## Project settings

Connect `NodusOfficial/Nodus` to Vercel and use:

- Production branch: `main`
- Root directory: repository root
- Framework preset: Other
- Build command: `npm run build:vercel`
- Output directory: `dist`
- Install command: leave automatic (the project has no runtime package dependencies)

The committed `vercel.json` contains the build, output, rewrite and baseline response-header settings. Git integration provides preview deployments for branch changes and production deployments from the configured production branch.

## Backend routing

The Vercel frontend relies on the Cloudflare Pages origin in `vercel.json`. If the Cloudflare Pages project or canonical backend URL changes, update the rewrite destinations and verify all API paths before deploying.

Do not point these rewrites at a preview deployment. Do not expose Cloudflare secrets or Vercel tokens in source control. No Vercel environment variables are needed for the static build.

## Verification

After deployment:

1. Confirm the Vercel deployment is Ready and uses the intended Git commit.
2. Load `/`, `/platform.html`, `/architecture.html`, `/trust.html`, `/privacy.html` and `/terms.html`.
3. Request `/api/health` through the Vercel domain and compare its response with the Cloudflare Pages origin.
4. Test a non-sensitive enquiry using test data and verify the request is stored by the Cloudflare API.
5. Confirm customer portal and billing routes reach the Cloudflare backend. Do not run live payment transactions as part of a basic hosting smoke test.
6. Confirm the original Cloudflare Pages deployment and scheduled Worker remain independently available.

A successful Vercel build alone does not prove API, D1, Workers AI, scheduled jobs, customer isolation or payment flows are production-ready.
