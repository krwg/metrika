import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));

let rust;
try {
  rust = require(path.join(root, 'crates/metrika-napi'));
} catch (error) {
  const msg = error instanceof Error ? error.message : String(error);
  console.log('rust-phase2-selftest: addon missing:', msg);
  if (process.env.METRIKA_REQUIRE_RUST_PHASE2 === '1') process.exit(1);
  console.log(JSON.stringify({ ok: true, skipped: true }));
  process.exit(0);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(Math.abs(rust.kitComponentDemandQty(10, 10, 1) - 11) < 1e-9, 'kit scrap 10%');
assert(Math.abs(rust.kitComponentDemandQty(2, 0, 1.5) - 3) < 1e-9, 'kit factor');
assert(typeof rust.getReservedQty === 'function', 'getReservedQty export');
assert(typeof rust.autoReleaseHungReserves === 'function', 'autoRelease export');
assert(typeof rust.receiveSerials === 'function', 'receiveSerials export');

console.log(JSON.stringify({ ok: true, kit: rust.kitComponentDemandQty(10, 10, 1) }));
