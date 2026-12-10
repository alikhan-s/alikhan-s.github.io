import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRoute, routeTitle } from './router';

test('parseRoute resolves home, valid project slugs, legacy section paths, and 404s', () => {
  assert.deepEqual(parseRoute('/'), { kind: 'home' });
  assert.deepEqual(parseRoute(''), { kind: 'home' });

  assert.deepEqual(parseRoute('/projects/defi-superapp'), {
    kind: 'project',
    slug: 'defi-superapp',
  });
  assert.deepEqual(parseRoute('/projects/job-level-classifier/'), {
    kind: 'project',
    slug: 'job-level-classifier',
  });

  assert.deepEqual(parseRoute('/about'), { kind: 'legacy-section', section: 'about' });
  assert.deepEqual(parseRoute('/projects'), { kind: 'legacy-section', section: 'projects' });
  assert.deepEqual(parseRoute('/certificates'), { kind: 'legacy-section', section: 'certificates' });

  assert.deepEqual(parseRoute('/projects/does-not-exist'), {
    kind: 'not-found',
    path: '/projects/does-not-exist',
  });
  assert.deepEqual(parseRoute('/random-404'), {
    kind: 'not-found',
    path: '/random-404',
  });
});

test('routeTitle formats titles cleanly for every route kind', () => {
  assert.equal(routeTitle({ kind: 'home' }), 'Alikhan Serik — Software & Fullstack Java Engineer');
  assert.equal(
    routeTitle({ kind: 'project', slug: 'job-level-classifier' }),
    'Job Level Classifier — Alikhan Serik',
  );
  assert.equal(routeTitle({ kind: 'not-found', path: '/nope' }), 'Page Not Found — Alikhan Serik');
});
