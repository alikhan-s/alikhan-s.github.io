# alikhan-s.github.io

Portfolio of Alikhan Serik, Software & Fullstack Java Engineer: <https://alikhan-s.github.io/>

Built with React 19, Vite, Tailwind CSS 4 and motion. The background is a WebGL ink-tray fluid simulation (three.js); the case-study panels open with a GPU smoke reveal.

![Screenshot](docs/screenshot.png)

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # dev server
npm run lint     # type check
npm test         # fluid and cursor physics tests
npm run build    # production build in dist/
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: it type-checks, runs the tests, builds and publishes `dist/` to GitHub Pages. In the repository settings, **Pages → Source** must be set to **GitHub Actions**.

## Layout

- `src/components` — page sections, header, cursor, background, case-study modal
- `src/shared/portfolioData.ts` — profile, projects and stack shown on the site
- `src/shared/techIcons.ts` — stack logos (generated from Simple Icons / Devicon)
- `src/utils` — ink fluid and cursor droplet physics

## License

Source code is licensed under the [MIT License](LICENSE).

All texts, photos, certificates, and personal branding are © 2026 Alikhan Serik, all rights reserved.
