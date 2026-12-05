import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
};
mem.set('bsk_county_code', '999');

const K = await import('./kenyaCounties.js');
const S = await import('./countyStore.js');

test('47 unique counties, codes 001-047, valid regions', () => {
  assert.equal(K.KENYA_47_COUNTIES.length, 47);
  const codes = K.KENYA_47_COUNTIES.map((c) => c.code).sort();
  assert.deepEqual(
    codes,
    Array.from({ length: 47 }, (_, i) => String(i + 1).padStart(3, '0'))
  );
  for (const c of K.KENYA_47_COUNTIES) {
    assert.ok(K.REGION_ORDER.includes(c.region), c.name);
    assert.ok(c.multiplier >= 0.9 && c.multiplier <= 1.3, c.name);
  }
  assert.equal(K.getCountyByCode('047').multiplier, 1);
});

test('data is frozen; unknown code falls back to Nairobi', () => {
  assert.throws(() => {
    K.KENYA_47_COUNTIES[0].multiplier = 9;
  });
  assert.equal(K.getCountyByCode('999').name, 'Nairobi');
  assert.equal(K.getCountyByCode().name, 'Nairobi');
});

test('Form 07: Nairobi -> Mombasa is +7%, not +14.49%', () => {
  for (const base of [1_234_567, 8_765_432, 15_000_000]) {
    const nbo = K.calculateForm07WithMEP({ baseNairobiCost: base, countyCode: '047' });
    const msa = K.calculateForm07WithMEP({ baseNairobiCost: base, countyCode: '001' });
    const pct = (msa.grandTotal / nbo.grandTotal - 1) * 100;
    assert.ok(Math.abs(pct - 7) < 0.01, `got ${pct}`);
    assert.equal(msa.grandTotal, msa.adjustedBase + msa.mepTotal);
  }
});

test('Form 07: no MEP, and area fallback', () => {
  const r = K.calculateForm07WithMEP({
    baseNairobiCost: 1_000_000,
    includeMEP: false,
    countyCode: '001',
  });
  assert.equal(r.grandTotal, 1_070_000);
  const f = K.calculateForm07WithMEP({
    baseNairobiCost: 0,
    floorAreaSqm: 100,
    countyCode: '047',
  });
  assert.equal(f.basis, 'area');
  assert.equal(f.mepTotal, 100 * 4000 + 100 * 3500);
});

test('line items: cheap rates keep the county effect (no unit-rate rounding)', () => {
  const { lines, subtotal } = K.priceLineItems(
    [{ id: 'nails', quantity: 5000, baseRate: 8 }],
    '042'
  );
  assert.equal(lines[0].total, 37200);
  assert.equal(subtotal, 37200);
});

test('bad inputs count as 0', () => {
  assert.equal(K.applyCountyMultiplier('', '001'), 0);
  assert.equal(K.applyCountyMultiplier(-5, '001'), 0);
  assert.equal(K.applyCountyMultiplier(NaN, '001'), 0);
});

test('store: ignores stale storage, validates, persists', () => {
  assert.equal(S.getSelectedCountyCode(), '047');
  S.setSelectedCountyCode('nope');
  assert.equal(S.getSelectedCountyCode(), '047');
  let ticks = 0;
  const off = S.subscribeSelectedCounty(() => ticks++);
  S.setSelectedCountyCode('001');
  assert.equal(S.getSelectedCountyCode(), '001');
  assert.equal(mem.get('bsk_county_code'), '001');
  assert.equal(ticks, 1);
  off();
});
