export const REGION_ORDER = Object.freeze([
  'Nairobi Metro',
  'Central',
  'Rift Valley',
  'Nyanza',
  'Western',
  'Coast',
  'Upper Eastern',
  'Lower Eastern',
  'North Eastern',
]);

export const KENYA_47_COUNTIES = Object.freeze(
  [
    { code: '047', name: 'Nairobi', region: 'Nairobi Metro', multiplier: 1.0, note: 'Baseline (mills, quarries & main depots)' },
    { code: '022', name: 'Kiambu', region: 'Nairobi Metro', multiplier: 0.99, note: 'Close to Nairobi supply & Ndarugo quarries' },
    { code: '034', name: 'Kajiado', region: 'Nairobi Metro', multiplier: 1.01, note: 'Near Kitengela/Athi River cement & sand' },
    { code: '016', name: 'Machakos', region: 'Lower Eastern', multiplier: 1.0, note: 'Near Athi River clinker & river sand sources' },
    { code: '021', name: "Murang'a", region: 'Central', multiplier: 0.98, note: 'Moderate haulage, lower local fundi rates' },
    { code: '020', name: 'Kirinyaga', region: 'Central', multiplier: 0.99, note: 'Central supply corridor' },
    { code: '019', name: 'Nyeri', region: 'Central', multiplier: 1.01, note: 'Mid-distance haulage from Nairobi/Thika' },
    { code: '018', name: 'Nyandarua', region: 'Central', multiplier: 1.03, note: 'Highland transport & cold-weather specs' },
    { code: '032', name: 'Nakuru', region: 'Rift Valley', multiplier: 0.94, note: 'Strong regional depots & lower labour' },
    { code: '027', name: 'Uasin Gishu', region: 'Rift Valley', multiplier: 0.95, note: 'Eldoret regional hub, moderate labour' },
    { code: '035', name: 'Kericho', region: 'Rift Valley', multiplier: 0.96, note: 'Moderate haulage, competitive local labour' },
    { code: '036', name: 'Bomet', region: 'Rift Valley', multiplier: 0.98, note: 'Secondary haulage from Nakuru/Kericho' },
    { code: '029', name: 'Nandi', region: 'Rift Valley', multiplier: 0.97, note: 'Supplied via Eldoret/Kisumu corridors' },
    { code: '026', name: 'Trans-Nzoia', region: 'Rift Valley', multiplier: 0.98, note: 'Kitale hub, moderate steel/cement haulage' },
    { code: '031', name: 'Laikipia', region: 'Rift Valley', multiplier: 1.04, note: 'Longer haulage from Nyeri/Nakuru' },
    { code: '033', name: 'Narok', region: 'Rift Valley', multiplier: 1.05, note: 'Long-distance aggregate & cement delivery' },
    { code: '028', name: 'Elgeyo-Marakwet', region: 'Rift Valley', multiplier: 1.03, note: 'Escarpment terrain & haulage premium' },
    { code: '030', name: 'Baringo', region: 'Rift Valley', multiplier: 1.06, note: 'Longer transport routes from Nakuru' },
    { code: '024', name: 'West Pokot', region: 'Rift Valley', multiplier: 1.12, note: 'Remote haulage & skilled labour premium' },
    { code: '025', name: 'Samburu', region: 'Rift Valley', multiplier: 1.16, note: 'Long-haul fuel & remote site logistics' },
    { code: '023', name: 'Turkana', region: 'Rift Valley', multiplier: 1.24, note: 'Arid long-haul freight (+20–25%)' },
    { code: '042', name: 'Kisumu', region: 'Nyanza', multiplier: 0.93, note: 'Regional lake hub, lower labour rates' },
    { code: '045', name: 'Kisii', region: 'Nyanza', multiplier: 0.95, note: 'Dense local labour, moderate freight' },
    { code: '046', name: 'Nyamira', region: 'Nyanza', multiplier: 0.96, note: 'Supplied via Kisii/Kericho corridors' },
    { code: '043', name: 'Homa Bay', region: 'Nyanza', multiplier: 0.98, note: 'Moderate haulage from Kisumu' },
    { code: '044', name: 'Migori', region: 'Nyanza', multiplier: 0.99, note: 'Southern Nyanza freight corridor' },
    { code: '041', name: 'Siaya', region: 'Nyanza', multiplier: 0.96, note: 'Close to Kisumu supply depots' },
    { code: '037', name: 'Kakamega', region: 'Western', multiplier: 0.94, note: 'Lower labour & strong regional hardware' },
    { code: '038', name: 'Vihiga', region: 'Western', multiplier: 0.95, note: 'Close to Kisumu/Kakamega suppliers' },
    { code: '039', name: 'Bungoma', region: 'Western', multiplier: 0.96, note: 'Main Western highway corridor' },
    { code: '040', name: 'Busia', region: 'Western', multiplier: 0.98, note: 'Border logistics & moderate freight' },
    { code: '001', name: 'Mombasa', region: 'Coast', multiplier: 1.07, note: 'Coastal logistics & anti-corrosion specs' },
    { code: '003', name: 'Kilifi', region: 'Coast', multiplier: 1.08, note: 'Coastal freight & humidity-resistant specs' },
    { code: '002', name: 'Kwale', region: 'Coast', multiplier: 1.09, note: 'South Coast ferry/highway haulage' },
    { code: '006', name: 'Taita-Taveta', region: 'Coast', multiplier: 1.05, note: 'Mombasa–Nairobi highway corridor' },
    { code: '004', name: 'Tana River', region: 'Coast', multiplier: 1.15, note: 'Long-haul delivery from Mombasa/Malindi' },
    { code: '005', name: 'Lamu', region: 'Coast', multiplier: 1.22, note: 'Island/barge freight & coastal premium' },
    { code: '014', name: 'Embu', region: 'Upper Eastern', multiplier: 1.01, note: 'Moderate haulage from Nairobi/Thika' },
    { code: '012', name: 'Meru', region: 'Upper Eastern', multiplier: 1.05, note: 'Upper Eastern shell & roofing premium' },
    { code: '013', name: 'Tharaka-Nithi', region: 'Upper Eastern', multiplier: 1.04, note: 'Supplied via Embu/Meru corridor' },
    { code: '015', name: 'Kitui', region: 'Lower Eastern', multiplier: 1.04, note: 'Moderate haulage, lower local labour' },
    { code: '017', name: 'Makueni', region: 'Lower Eastern', multiplier: 1.02, note: 'Mombasa Road corridor access' },
    { code: '011', name: 'Isiolo', region: 'Upper Eastern', multiplier: 1.12, note: 'Northern gateway haulage premium' },
    { code: '010', name: 'Marsabit', region: 'Upper Eastern', multiplier: 1.24, note: 'Remote northern freight (+20–25%)' },
    { code: '007', name: 'Garissa', region: 'North Eastern', multiplier: 1.18, note: 'Long-haul transport & harsh-climate spec' },
    { code: '008', name: 'Wajir', region: 'North Eastern', multiplier: 1.26, note: 'North Eastern freight & roofing premium' },
    { code: '009', name: 'Mandera', region: 'North Eastern', multiplier: 1.3, note: 'Highest haulage & remote labour premium' },
  ].map((c) => Object.freeze(c))
);

const COUNTY_MAP = new Map(KENYA_47_COUNTIES.map((c) => [c.code, c]));
const DEFAULT_COUNTY = COUNTY_MAP.get('047');

export function isValidCountyCode(code) {
  return typeof code === 'string' && COUNTY_MAP.has(code);
}

export function getCountyByCode(countyCode = '047') {
  return isValidCountyCode(countyCode) ? COUNTY_MAP.get(countyCode) : DEFAULT_COUNTY;
}

export function applyCountyMultiplier(amount, countyCode = '047') {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount * getCountyByCode(countyCode).multiplier);
}

export function priceLineItems(items = [], countyCode = '047') {
  const county = getCountyByCode(countyCode);
  let subtotal = 0;
  const lines = items.map((item) => {
    const qty =
      typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
        ? item.quantity
        : 0;
    const rate =
      typeof item.baseRate === 'number' && Number.isFinite(item.baseRate) && item.baseRate > 0
        ? item.baseRate
        : 0;
    const total = Math.round(qty * rate * county.multiplier);
    subtotal += total;
    return { ...item, countyCode: county.code, multiplier: county.multiplier, total };
  });
  return { county, lines, subtotal };
}

export function calculateForm07WithMEP({
  baseNairobiCost = 0,
  floorAreaSqm = 120,
  includeMEP = true,
  countyCode = '047',
} = {}) {
  const county = getCountyByCode(countyCode);
  const safeBase =
    typeof baseNairobiCost === 'number' && Number.isFinite(baseNairobiCost) && baseNairobiCost > 0
      ? baseNairobiCost
      : 0;
  const safeArea =
    typeof floorAreaSqm === 'number' && Number.isFinite(floorAreaSqm) && floorAreaSqm > 0
      ? floorAreaSqm
      : 0;
  const adjustedBase = Math.round(safeBase * county.multiplier);
  const basis = adjustedBase > 0 ? 'cost' : 'area';
  if (!includeMEP) {
    return {
      county,
      basis,
      adjustedBase,
      plumbingAllowance: 0,
      electricalAllowance: 0,
      mepTotal: 0,
      grandTotal: adjustedBase,
    };
  }
  const plumbingAllowance =
    adjustedBase > 0
      ? Math.round(adjustedBase * 0.07)
      : Math.round(safeArea * 4000 * county.multiplier);
  const electricalAllowance =
    adjustedBase > 0
      ? Math.round(adjustedBase * 0.06)
      : Math.round(safeArea * 3500 * county.multiplier);
  const mepTotal = plumbingAllowance + electricalAllowance;
  return {
    county,
    basis,
    adjustedBase,
    plumbingAllowance,
    electricalAllowance,
    mepTotal,
    grandTotal: adjustedBase + mepTotal,
  };
}
