import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CERTIFICATES, MARQUEE_DISCIPLINES, PORTFOLIO_PROJECTS } from './portfolioData';
import { TECH_LOGOS } from './techIcons';

test('PORTFOLIO_PROJECTS have unique IDs/slugs, metrics, and valid local assets', () => {
  assert.equal(PORTFOLIO_PROJECTS.length, 5);
  const ids = new Set<string>();
  const slugs = new Set<string>();

  for (const project of PORTFOLIO_PROJECTS) {
    assert.ok(!ids.has(project.id), `duplicate project id: ${project.id}`);
    assert.ok(!slugs.has(project.slug), `duplicate project slug: ${project.slug}`);
    ids.add(project.id);
    slugs.add(project.slug);

    assert.ok(project.metrics.length > 0, `project ${project.id} should have metrics`);
    assert.ok(project.architecture.length >= 2, `project ${project.id} should document architecture`);

    if (project.repositoryUrl) {
      assert.match(project.repositoryUrl, /^https:\/\//);
    }
    if (project.liveUrl) {
      assert.match(project.liveUrl, /^https:\/\//);
    }
    if (project.imageUrl) {
      const assetPath = path.resolve(import.meta.dirname, '..', '..', 'public', project.imageUrl.replace(/^\//, ''));
      assert.ok(fs.existsSync(assetPath), `missing local screenshot: ${assetPath}`);
    }
  }
});

test('MARQUEE_DISCIPLINES entries are unique and present in TECH_LOGOS', () => {
  const seen = new Set<string>();
  for (const name of MARQUEE_DISCIPLINES) {
    assert.ok(!seen.has(name), `duplicate discipline: ${name}`);
    seen.add(name);
    assert.ok(Boolean(TECH_LOGOS[name]), `missing icon in TECH_LOGOS for: ${name}`);
  }
});

test('CERTIFICATES include issuer and valid verification links', () => {
  assert.ok(CERTIFICATES.length > 0);
  for (const cert of CERTIFICATES) {
    assert.ok(cert.title.trim().length > 0);
    assert.ok(cert.issuer.trim().length > 0);
    if (cert.verifyUrl) {
      assert.match(cert.verifyUrl, /^https:\/\//);
    }
  }
});
