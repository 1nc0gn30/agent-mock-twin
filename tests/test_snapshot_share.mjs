import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imported = await import('../public/snapshot_share.js');
const SS = imported.default || globalThis.SnapshotShare;

const good = () => ({
  version: 1,
  name: 'demo-run',
  routes: [{ method: 'GET', path: '/api/prices', response_status: 200 }],
  config: { base_latency_ms: 50 }
});

test('single snapshot object normalizes under its own name', () => {
  const res = SS.normalizeImport ? SS.normalizeImport(JSON.stringify(good())) : SS.normalizeImport(JSON.stringify(good()));
  assert.equal(res.ok, true);
  assert.ok(res.snapshots['demo-run']);
  assert.deepEqual(res.errors, []);
});

test('name-keyed maps import with per-entry validation', () => {
  const res = SS.normalizeImport(JSON.stringify({ good: good(), bad: { version: 2, name: 7 }, empty: null }));
  assert.equal(res.ok, true);
  assert.ok(res.snapshots['demo-run']);
  assert.ok(!res.snapshots['bad'] && !res.snapshots['empty']);
  assert.ok(res.errors.length >= 1);
});

test('garbage, caps and hostile text are rejected safely', () => {
  for (const bad of ['', 'not json', '[]', '42', 'null', '{}']) {
    const res = SS.normalizeImport(bad);
    assert.equal(res.ok, false, bad);
  }
  const evil = SS.normalizeImport(JSON.stringify({ x: { version: 1, name: 'x'.repeat(500), routes: [{ method: 'GET', path: '/' }] } }));
  assert.ok(evil.snapshots['x'], 'overlong names fall back to the valid map key');
  const big = {};
  for (let i = 0; i < 80; i++) big['s' + i] = good();
  const capped = SS.normalizeImport(JSON.stringify(big));
  assert.ok(Object.keys(capped.snapshots).length <= SS.MAX_SNAPSHOTS);
});

test('export filenames are filesystem-safe slugs', () => {
  assert.equal(SS.exportFilename('My Demo 01!'), 'mocktwin-my-demo-01.json');
  assert.equal(SS.exportFilename('///'), 'mocktwin-snapshot.json');
  assert.equal(SS.exportFilename(''), 'mocktwin-snapshot.json');
});

test('deck wires export/import with textContent-safe handlers', () => {
  for (const f of ['public/snapshot_share.js', 'public/mock_engine.js', 'public/index.html']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  }
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  for (const needle of ['snapshot_share.js', 'btnImportScenario', 'fileImportScenario', 'Import .json']) {
    assert.ok(html.includes(needle), `index.html missing: ${needle}`);
  }
  const js = fs.readFileSync(path.join(ROOT, 'public', 'mock_engine.js'), 'utf8');
  for (const needle of ['SnapshotShare.normalizeImport', 'SnapshotShare.exportFilename', 'importScenariosFile', 'exportScenario', 'fileImportScenario']) {
    assert.ok(js.includes(needle), `mock_engine.js missing: ${needle}`);
  }
  const span = js.slice(js.indexOf('function exportScenario'));
  assert.ok(!/\.innerHTML\s*=/.test(span.split('function importScenariosFile')[0]), 'export path must not use innerHTML');
});
