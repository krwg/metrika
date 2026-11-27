function locationInScope(locationId, scope, parentOf = {}) {
  if (!scope || scope.length === 0) return true;
  const id = Number(locationId);
  if (!id) return false;
  if (scope.includes(id)) return true;
  let current = id;
  const seen = new Set();
  while (current && !seen.has(current)) {
    seen.add(current);
    if (scope.includes(current)) return true;
    current = parentOf[current] ? Number(parentOf[current]) : null;
  }
  return false;
}

function requireLocationAccess(role, scope, locationId, parentOf = {}) {
  if (!role) throw new Error('Сначала выберите организацию и пользователя');
  if (role === 'admin') return;
  if (!locationInScope(locationId, scope, parentOf)) {
    throw new Error('Нет доступа к этому складу / адресу хранения');
  }
}

function expectThrow(fn, re) {
  let threw = false;
  try { fn(); } catch (e) {
    threw = true;
    if (re && !re.test(String(e.message || e))) throw new Error(`wrong error: ${e.message}`);
  }
  if (!threw) throw new Error('expected throw');
}

/* ═══════════════════════════════════════════════════════════════
   matrix — role × location scope
   ═══════════════════════════════════════════════════════════════ */

const parentOf = { 2: 1, 3: 1 };
const scopeA = [1];

requireLocationAccess('admin', scopeA, 99, parentOf);
requireLocationAccess('operator', null, 99, parentOf);
requireLocationAccess('operator', [], 99, parentOf);
requireLocationAccess('operator', scopeA, 1, parentOf);
requireLocationAccess('operator', scopeA, 2, parentOf);

expectThrow(() => requireLocationAccess('operator', scopeA, 9, parentOf), /Нет доступа/);
expectThrow(() => requireLocationAccess(null, scopeA, 1, parentOf), /Сначала выберите/);

const batchLines = [
  { location_id: 1, item_id: 10, delta: 1 },
  { location_id: 9, item_id: 11, delta: 1 },
];
expectThrow(() => {
  for (const line of batchLines) {
    requireLocationAccess('operator', scopeA, Number(line.location_id), parentOf);
  }
}, /Нет доступа/);

for (const line of [{ location_id: 1 }, { location_id: 2 }]) {
  requireLocationAccess('user', scopeA, Number(line.location_id), parentOf);
}

console.log('acl-scope-selftest: OK');
