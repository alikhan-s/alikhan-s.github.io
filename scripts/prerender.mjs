import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import App from '../src/App.tsx';
import { PORTFOLIO_PROJECTS } from '../src/shared/portfolioData.ts';

const SITE_ORIGIN = 'https://portfolio.alshyn.tech';
const DIST_DIR = path.resolve(import.meta.dirname, '..', 'dist');
const TEMPLATE_PATH = path.join(DIST_DIR, 'index.html');

function escapeHtmlAttr(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function injectRouteMeta(html, { title, description, canonicalUrl, imageUrl, robots }) {
  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlAttr(title)}</title>`);
  out = out.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
  );
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
  );
  out = out.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
  );
  out = out.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
  );
  out = out.replace(
    /<meta property="og:image" content="[^"]*"\s*\/?>/,
    `<meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />`,
  );
  out = out.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`,
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
  );
  out = out.replace(
    /<meta name="twitter:image" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:image" content="${escapeHtmlAttr(imageUrl)}" />`,
  );
  if (robots) {
    out = out.replace('</head>', `  <meta name="robots" content="${escapeHtmlAttr(robots)}" />\n  </head>`);
  }
  return out;
}

function renderPage(route, template) {
  const appHtml = renderToString(React.createElement(App, { initialRoute: route }));
  if (!template.includes('<div id="root"></div>')) {
    throw new Error('Could not find <div id="root"></div> placeholder in dist/index.html');
  }
  return template.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
}

function main() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(`Missing build output at ${TEMPLATE_PATH}`);
  }
  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');

  // 1. Pre-render home page
  const homeHtml = renderPage({ kind: 'home' }, template);
  fs.writeFileSync(TEMPLATE_PATH, homeHtml, 'utf8');
  console.log('Pre-rendered dist/index.html');

  // 2. Pre-render each project case study route
  for (const project of PORTFOLIO_PROJECTS) {
    const dir = path.join(DIST_DIR, 'projects', project.slug);
    fs.mkdirSync(dir, { recursive: true });
    const rawHtml = renderPage({ kind: 'project', slug: project.slug }, template);
    const projectHtml = injectRouteMeta(rawHtml, {
      title: `${project.title} — Alikhan Serik`,
      description: `${project.subtitle}. ${project.summary}`,
      canonicalUrl: `${SITE_ORIGIN}/projects/${project.slug}`,
      imageUrl: `${SITE_ORIGIN}/og.png`,
    });
    fs.writeFileSync(path.join(dir, 'index.html'), projectHtml, 'utf8');
    console.log(`Pre-rendered dist/projects/${project.slug}/index.html`);
  }

  // 3. Pre-render 404 fallback page
  const notFoundRaw = renderPage({ kind: 'not-found', path: '/404' }, template);
  const notFoundHtml = injectRouteMeta(notFoundRaw, {
    title: 'Page Not Found — Alikhan Serik',
    description: 'The requested page does not exist on Alikhan Serik’s engineering portfolio.',
    canonicalUrl: `${SITE_ORIGIN}/`,
    imageUrl: `${SITE_ORIGIN}/og.png`,
    robots: 'noindex',
  });
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), notFoundHtml, 'utf8');
  console.log('Pre-rendered dist/404.html');
}

main();
