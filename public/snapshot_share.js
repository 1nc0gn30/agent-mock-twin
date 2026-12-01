/**
 * Scenario snapshot exchange: normalize imported JSON and name export files.
 * Browser: <script src="snapshot_share.js"></script> exposes window.SnapshotShare.
 * Node: require('./snapshot_share.js') returns the same API (unit-tested).
 * Pure functions — no DOM, no network, no secrets. Shape checks mirror
 * validateSnapshotClient's top-level rules (version/name/routes); the page
 * re-validates every route before restoring.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.SnapshotShare = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX_SNAPSHOTS = 50;
  var MAX_NAME = 80;

  function cleanName(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s || s.length > MAX_NAME) return null;
    return s;
  }

  function looksLikeSnapshot(v) {
    return !!(v && typeof v === 'object' && !Array.isArray(v)
      && v.version === 1 && typeof v.name === 'string'
      && Array.isArray(v.routes) && v.routes.length > 0);
  }

  function normalizeImport(text) {
    var out = { ok: false, snapshots: {}, errors: [] };
    var data;
    try {
      data = JSON.parse(String(text == null ? '' : text));
    } catch (e) {
      out.errors.push('not valid JSON');
      return out;
    }
    var found = 0;
    var consider = function (key, snap) {
      if (found >= MAX_SNAPSHOTS) return;
      if (!looksLikeSnapshot(snap)) {
        if (key != null) out.errors.push('skipped invalid snapshot: ' + String(key).slice(0, 40));
        return;
      }
      var name = cleanName(snap.name) || cleanName(key);
      if (!name) {
        out.errors.push('skipped snapshot with bad name');
        return;
      }
      out.snapshots[name] = snap;
      found++;
    };
    if (looksLikeSnapshot(data)) {
      consider(data.name, data);
    } else if (data && typeof data === 'object' && !Array.isArray(data)) {
      var keys = Object.keys(data);
      if (data.snapshots && typeof data.snapshots === 'object') keys = Object.keys(data.snapshots).map(function (k) { return 'snapshots.' + k; });
      var get = function (k) {
        return k.indexOf('snapshots.') === 0 ? data.snapshots[k.slice(10)] : data[k];
      };
      keys.slice(0, MAX_SNAPSHOTS + 5).forEach(function (k) {
        var rawKey = k.indexOf('snapshots.') === 0 ? k.slice(10) : k;
        consider(rawKey, get(k));
      });
    } else {
      out.errors.push('expected a snapshot object or a name-to-snapshot map');
    }
    out.ok = Object.keys(out.snapshots).length > 0;
    if (!out.ok && !out.errors.length) out.errors.push('no usable snapshots found');
    return out;
  }

  function exportFilename(name) {
    var base = String(name == null ? '' : name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    if (!base) base = 'snapshot';
    return 'mocktwin-' + base + '.json';
  }

  return {
    normalizeImport: normalizeImport,
    exportFilename: exportFilename,
    MAX_SNAPSHOTS: MAX_SNAPSHOTS
  };
});
