# alikhan-s.github.io

Portfolio of Alikhan Serik, Software & Fullstack Java Engineer: <https://portfolio.alshyn.tech/>

Built with React 19, Vite, Tailwind CSS 4, and Motion, with static HTML pre-rendering at build time for the home page, each `/projects/:slug` case study, and `404.html`. The background is a raw WebGL sumi-ink fluid simulation running inside a Web Worker; case-study modals open with a lightweight GPU smoke reveal.

![Screenshot](docs/screenshot.png)

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # dev server
npm run lint     # oxlint + strict tsc --noEmit
npm test         # physics, fluid, router & portfolio data tests
npm run build    # Vite build + static HTML pre-rendering in dist/
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: it runs `npm run lint`, `npm test`, `npm run build`, and publishes `dist/` to GitHub Pages.

## Layout

- `src/components` — page sections, header, cursor, raw WebGL background, case-study modal, error boundary & 404
- `src/shared/portfolioData.ts` — profile, projects, capabilities, experience, and certificates
- `src/shared/techIcons.ts` — stack logos (loaded lazily in a separate chunk)
- `src/utils` — ink fluid simulation, cursor droplet physics, scroll pipeline & dialog focus trap
- `scripts/prerender.mjs` — static SSR HTML pre-renderer for GitHub Pages
- `public/` — OG image (`og.png`), Apple touch icon, `robots.txt`, `sitemap.xml`, web manifest & project screenshots
