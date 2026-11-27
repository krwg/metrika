/**
 * Compare TS normalizeQty vs Rust metrika-core / metrika-napi against golden fixtures.
 * Rust path is skipped (with a note) if the addon is not built.
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const fixtures = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/golden/normalize_qty.json'), 'utf8'));

function tsNormalizeQty(value, decimalPlaces = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const places = Math.min(6, Math.max(0, Math.floor(Number(decimalPlaces) || 0)));
  const factor = 10 ** places;
  const rounded = Math.round((n + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function loadRust() {
  try {
    return require(path.join(root, 'crates/metrika-napi'));
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function nearlyEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= 1e-12;
}

let failed = 0;
for (const row of fixtures) {
  const got = tsNormalizeQty(row.value, row.decimalPlaces);
  if (!nearlyEqual(got, row.expected)) {
    console.error('TS mismatch', row, 'got', got);
    failed += 1;
  }
}

const rust = loadRust();
let rustCompared = 0;
if (rust.error) {
  console.log('native-golden: Rust addon not loaded (build with npm run build:native):', rust.error);
  if (process.env.METRIKA_REQUIRE_RUST_GOLDEN === '1') {
    console.error('native-golden-selftest: FAIL (Rust required by METRIKA_REQUIRE_RUST_GOLDEN=1)');
    process.exit(1);
  }
} else {
  if (rust.ping() !== 'pong') {
    console.error('Rust ping failed', rust.ping());
    failed += 1;
  }
  for (const row of fixtures) {
    const n = Number(row.value);
    if (!Number.isFinite(n) && row.value !== null && row.value !== 'nope' && row.value !== -0) {
      // non-numeric strings → TS uses Number() → NaN → 0; Rust only receives f64 from napi
    }
    const input = Number(row.value);
    const got = rust.normalizeQty(Number.isFinite(input) ? input : Number.NaN, row.decimalPlaces > 6 ? 6 : row.decimalPlaces);
    // TS clamps places internally; for decimalPlaces: 9 fixture expected already uses clamp 6
    const places = Math.min(6, Math.max(0, Math.floor(Number(row.decimalPlaces) || 0)));
    const rustGot = rust.normalizeQty(Number.isFinite(input) ? input : Number.NaN, places);
    if (!nearlyEqual(rustGot, row.expected)) {
      console.error('Rust mismatch', row, 'got', rustGot);
      failed += 1;
    } else {
      rustCompared += 1;
    }
  }
  console.log(`native-golden: Rust compared ${rustCompared} cases`);
}

if (failed) {
  console.error(`native-golden-selftest: FAIL (${failed})`);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, fixtures: fixtures.length, rustCompared, rustLoaded: !rust.error }));
