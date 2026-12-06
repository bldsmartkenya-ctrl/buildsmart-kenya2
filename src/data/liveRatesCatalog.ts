export interface LiveRateItem {
  id: string;
  category: 'material' | 'labour';
  name: string;
  price: number;
  unit: string;
  trendPct: number;
  low: number;
  high: number;
  average: number;
}

export const FORM07_MEP_BENCHMARKS = {
  plumbingShare: 0.07,
  electricalShare: 0.06,
  perSqmFallback: {
    plumbing: 3300,
    electrical: 2900,
  },
} as const;

export const STRUCTURAL_LIVE_RATES: Record<'form01' | 'form02' | 'form03' | 'form04' | 'form05' | 'form06' | 'form07', LiveRateItem[]> = {
  form01: [
    { id: 'mabati-g28', category: 'material', name: 'Roofing Mabati Gauge 28 (Box Profile)', price: 490, unit: '/linear m', trendPct: 1.2, low: 465, high: 520, average: 490 },
    { id: 'mabati-g30', category: 'material', name: 'Corrugated Mabati Gauge 30', price: 430, unit: '/linear m', trendPct: 0.9, low: 410, high: 460, average: 430 },
    { id: 'mabati-g26', category: 'material', name: 'Heavy-Duty Box Profile Mabati G26', price: 610, unit: '/linear m', trendPct: 1.3, low: 585, high: 640, average: 610 },
    { id: 'stone-coated-tile', category: 'material', name: 'Stone-Coated Roofing Tiles', price: 2350, unit: '/m²', trendPct: 0.8, low: 2200, high: 2500, average: 2350 },
    { id: 'ridge-cap-g28', category: 'material', name: 'Color-Matched Ridge Cap (G28)', price: 360, unit: '/piece', trendPct: 0.5, low: 340, high: 385, average: 360 },
    { id: 'valley-flashing-g28', category: 'material', name: 'Roof Valley & Wall Flashing (G28)', price: 290, unit: '/linear m', trendPct: 0.4, low: 270, high: 315, average: 290 },
    { id: 'cypress-2x4', category: 'material', name: 'Treated Cypress Timber 2"×4"', price: 38, unit: '/ft', trendPct: 1.5, low: 35, high: 42, average: 38 },
    { id: 'upvc-gutter', category: 'material', name: 'UPVC Rainwater Gutter (Supplied & Fitted)', price: 320, unit: '/linear m', trendPct: 0.5, low: 300, high: 345, average: 320 },
    { id: 'roof-covering-labour', category: 'labour', name: 'Roof Covering Installation Labour', price: 650, unit: '/m²', trendPct: 0.0, low: 500, high: 850, average: 650 },
    { id: 'roof-carpenter-labour', category: 'labour', name: 'Roofing Carpenter (Fundi wa Mbao)', price: 1200, unit: '/day', trendPct: 0.0, low: 1000, high: 1500, average: 1200 },
  ],
  form02: [
    { id: 'cement-325', category: 'material', name: 'Portland Cement (32.5R Masonry)', price: 680, unit: '/50kg bag', trendPct: -1.8, low: 650, high: 710, average: 680 },
    { id: 'cement-425', category: 'material', name: 'Structural Cement (42.5N Concrete)', price: 760, unit: '/50kg bag', trendPct: 1.0, low: 730, high: 790, average: 760 },
    { id: 'rebar-d12', category: 'material', name: 'Structural Steel Rebar D12 (12m)', price: 1100, unit: '/bar', trendPct: 2.1, low: 1050, high: 1160, average: 1100 },
    { id: 'rebar-d10', category: 'material', name: 'Deformed Steel Rebar D10 (12m)', price: 790, unit: '/bar', trendPct: 1.7, low: 760, high: 830, average: 790 },
    { id: 'rebar-d8', category: 'material', name: 'Steel Stirrup Bar D8 (12m)', price: 520, unit: '/bar', trendPct: 1.2, low: 495, high: 550, average: 520 },
    { id: 'river-sand', category: 'material', name: 'Clean River Sand (Delivered)', price: 1750, unit: '/tonne', trendPct: 2.4, low: 1600, high: 1900, average: 1750 },
    { id: 'ballast-34', category: 'material', name: 'Crushed Ballast 3/4" (Grade A)', price: 1550, unit: '/tonne', trendPct: 0.9, low: 1450, high: 1650, average: 1550 },
    { id: 'cut-stone', category: 'material', name: 'Machine-Cut Quarry Stone (6"×9")', price: 38, unit: '/piece', trendPct: 1.1, low: 34, high: 42, average: 38 },
    { id: 'binding-wire', category: 'material', name: 'Galvanized Binding Wire (25kg Roll)', price: 2950, unit: '/roll', trendPct: 0.6, low: 2800, high: 3100, average: 2950 },
    { id: 'hoop-iron', category: 'material', name: 'Walling Hoop Iron (20kg Roll)', price: 2550, unit: '/roll', trendPct: 0.4, low: 2450, high: 2700, average: 2550 },
    { id: 'dpm-roll', category: 'material', name: 'Damp Proof Membrane (DPM Heavy-Duty)', price: 3800, unit: '/roll', trendPct: 0.0, low: 3600, high: 4000, average: 3800 },
    { id: 'mason-labour', category: 'labour', name: 'Mason (Fundi wa Mawe)', price: 1250, unit: '/day', trendPct: 0.0, low: 1000, high: 1600, average: 1250 },
    { id: 'steel-fixer-labour', category: 'labour', name: 'Steel Fixer Labour', price: 1250, unit: '/day', trendPct: 0.0, low: 1000, high: 1600, average: 1250 },
    { id: 'trench-excavation', category: 'labour', name: 'Foundation Trench Excavation (Manual)', price: 720, unit: '/m³', trendPct: 0.0, low: 620, high: 820, average: 720 },
  ],
  form03: [
    { id: 'cabro-50mm', category: 'material', name: 'Cabro Paver Blocks 50mm (Light Duty)', price: 620, unit: '/m²', trendPct: -0.4, low: 590, high: 660, average: 620 },
    { id: 'cabro-60mm', category: 'material', name: 'Cabro Paver Blocks 60mm (Ordinary Grey)', price: 690, unit: '/m²', trendPct: -0.5, low: 660, high: 730, average: 690 },
    { id: 'cabro-80mm', category: 'material', name: 'Cabro Paver Blocks 80mm (Heavy-Duty)', price: 940, unit: '/m²', trendPct: 0.4, low: 900, high: 990, average: 940 },
    { id: 'cabro-60mm-colored', category: 'material', name: 'Colored Cabro Blocks 60mm', price: 1050, unit: '/m²', trendPct: 0.7, low: 1000, high: 1120, average: 1050 },
    { id: 'quarry-dust', category: 'material', name: 'Quarry Dust (Bedding Layer)', price: 900, unit: '/tonne', trendPct: 1.3, low: 820, high: 980, average: 900 },
    { id: 'hardcore', category: 'material', name: 'Hardcore Sub-Base Fill', price: 720, unit: '/tonne', trendPct: 0.9, low: 650, high: 790, average: 720 },
    { id: 'murram', category: 'material', name: 'Compacted Murram Sub-Grade', price: 720, unit: '/tonne', trendPct: 0.6, low: 650, high: 780, average: 720 },
    { id: 'cabro-laying-labour', category: 'labour', name: 'Cabro Block Laying Labour', price: 320, unit: '/m²', trendPct: 0.0, low: 250, high: 400, average: 320 },
    { id: 'cabro-base-prep', category: 'labour', name: 'Sub-Base Prep & Compaction Labour', price: 480, unit: '/m²', trendPct: 0.0, low: 350, high: 620, average: 480 },
  ],
  form04: [
    { id: 'biodigester-1m3', category: 'material', name: 'Prefabricated Biodigester (1m³ / 15 Users)', price: 72000, unit: '/unit', trendPct: 0.6, low: 68000, high: 76000, average: 72000 },
    { id: 'biotank-compact', category: 'material', name: 'Biotank Compact Biodigester (1–10 Users)', price: 38000, unit: '/unit', trendPct: 0.5, low: 36000, high: 41000, average: 38000 },
    { id: 'plastic-septic-2000l', category: 'material', name: 'Horizontal Plastic Septic Tank (2,000L)', price: 42000, unit: '/unit', trendPct: 1.0, low: 40000, high: 45000, average: 42000 },
    { id: 'upvc-110mm', category: 'material', name: 'uPVC Soil & Waste Pipe 110mm (6m)', price: 1280, unit: '/6m length', trendPct: 1.4, low: 1200, high: 1380, average: 1280 },
    { id: 'manhole-polymer', category: 'material', name: 'Polymer Manhole Cover (600×600mm)', price: 1850, unit: '/unit', trendPct: 0.3, low: 1750, high: 2000, average: 1850 },
    { id: 'manhole-cast-iron', category: 'material', name: 'Cast Iron Manhole Grating (A15)', price: 6100, unit: '/unit', trendPct: 0.9, low: 5800, high: 6400, average: 6100 },
    { id: 'waterproof-cement', category: 'material', name: 'Waterproof Cement Compound', price: 100, unit: '/kg', trendPct: 0.0, low: 90, high: 115, average: 100 },
    { id: 'biodigester-enzymes', category: 'material', name: 'Biodigester Starter Enzymes (1kg)', price: 2100, unit: '/pack', trendPct: 0.8, low: 1950, high: 2300, average: 2100 },
    { id: 'plumber-labour', category: 'labour', name: 'Plumber / Drainage Fundi', price: 1500, unit: '/day', trendPct: 0.0, low: 1200, high: 2000, average: 1500 },
    { id: 'pit-excavation', category: 'labour', name: 'Deep Septic Pit Excavation (1.5–3m)', price: 1050, unit: '/m³', trendPct: 0.0, low: 920, high: 1200, average: 1050 },
  ],
  form05: [
    { id: 'weatherguard-20l', category: 'material', name: 'Weatherguard Silicone Exterior Paint', price: 12800, unit: '/20L tin', trendPct: 0.7, low: 12200, high: 13500, average: 12800 },
    { id: 'silk-vinyl-20l', category: 'material', name: 'Crown Silk Vinyl Interior Emulsion', price: 11600, unit: '/20L tin', trendPct: 1.0, low: 11000, high: 12300, average: 11600 },
    { id: 'vinyl-matt-20l', category: 'material', name: 'Crown Vinyl Matt Luxury Emulsion', price: 11600, unit: '/20L tin', trendPct: 0.6, low: 11000, high: 12200, average: 11600 },
    { id: 'covermatt-20l', category: 'material', name: 'Crown Covermatt Emulsion / Undercoat', price: 3600, unit: '/20L tin', trendPct: -0.4, low: 3400, high: 3850, average: 3600 },
    { id: 'super-gloss-4l', category: 'material', name: 'Crown Super Gloss Oil Paint', price: 2650, unit: '/4L tin', trendPct: 0.8, low: 2500, high: 2850, average: 2650 },
    { id: 'ruff-n-tuff-30kg', category: 'material', name: "Ruff 'n' Tuff Textured Exterior Coat", price: 3900, unit: '/30kg bucket', trendPct: 0.5, low: 3700, high: 4150, average: 3900 },
    { id: 'wallplast-25kg', category: 'material', name: 'Wallplast Skim Coat Filler', price: 1250, unit: '/25kg bag', trendPct: 0.5, low: 1180, high: 1350, average: 1250 },
    { id: 'metal-primer-4l', category: 'material', name: 'Red/Grey Oxide Metal Primer', price: 1250, unit: '/4L tin', trendPct: 0.3, low: 1180, high: 1350, average: 1250 },
    { id: 'painter-daily-labour', category: 'labour', name: 'House Painter (Fundi Daily Rate)', price: 950, unit: '/day', trendPct: 0.0, low: 700, high: 1200, average: 950 },
    { id: 'painter-sqft-labour', category: 'labour', name: 'Interior/Exterior Painting Labour', price: 36, unit: '/sqft', trendPct: 0.0, low: 25, high: 50, average: 36 },
  ],
  form06: [
    { id: 'alu-sliding-win', category: 'material', name: 'Aluminium Sliding Window (Single-Glazed)', price: 7200, unit: '/m²', trendPct: 1.6, low: 6800, high: 7700, average: 7200 },
    { id: 'alu-casement-win', category: 'material', name: 'Aluminium Casement Window (Single-Glazed)', price: 6200, unit: '/m²', trendPct: 1.2, low: 5800, high: 6600, average: 6200 },
    { id: 'alu-fixed-win', category: 'material', name: 'Fixed Aluminium Window (Single-Glazed)', price: 5000, unit: '/m²', trendPct: 0.8, low: 4600, high: 5400, average: 5000 },
    { id: 'alu-double-glazed', category: 'material', name: 'Double-Glazed Sliding Window', price: 10200, unit: '/m²', trendPct: 2.0, low: 9500, high: 10900, average: 10200 },
    { id: 'alu-sliding-door', category: 'material', name: 'Double-Track Aluminium Sliding Door', price: 41500, unit: '/unit', trendPct: 1.8, low: 39000, high: 44500, average: 41500 },
    { id: 'alu-glass-door', category: 'material', name: 'Aluminium Glass Door (2,000×800mm)', price: 12000, unit: '/unit', trendPct: 0.9, low: 11400, high: 12800, average: 12000 },
    { id: 'mahogany-flush-door', category: 'material', name: 'Mahogany Flush Door (32"×80")', price: 3400, unit: '/unit', trendPct: 0.4, low: 3150, high: 3700, average: 3400 },
    { id: 'mahogany-solid-door', category: 'material', name: 'Solid Mahogany Panel Door (32"×80")', price: 17500, unit: '/unit', trendPct: 1.1, low: 16200, high: 19000, average: 17500 },
    { id: 'mortise-lock', category: 'material', name: 'Heavy-Duty Mortise Door Lock Set', price: 2350, unit: '/set', trendPct: 0.6, low: 1300, high: 3000, average: 2350 },
    { id: 'brass-hinges', category: 'material', name: 'Oxford 4" Brass Hinges', price: 190, unit: '/pair', trendPct: 0.0, low: 170, high: 215, average: 190 },
    { id: 'window-install-labour', category: 'labour', name: 'Aluminium Window Fitting Labour', price: 2000, unit: '/window', trendPct: 0.0, low: 1500, high: 2800, average: 2000 },
    { id: 'opening-prep-labour', category: 'labour', name: 'Wall-Opening Prep & Sealing Labour', price: 1600, unit: '/opening', trendPct: 0.0, low: 1200, high: 2100, average: 1600 },
  ],
  form07: [
    { id: 'cement-425-bulk', category: 'material', name: 'Structural Concrete Cement (42.5N)', price: 760, unit: '/50kg bag', trendPct: 1.0, low: 730, high: 790, average: 760 },
    { id: 'brc-a142', category: 'material', name: 'BRC Slab Mesh A142 (2.4m×1.2m)', price: 1150, unit: '/sheet', trendPct: 2.0, low: 1080, high: 1230, average: 1150 },
    { id: 'brc-a98', category: 'material', name: 'BRC Mesh A98 (Standard Roll)', price: 21800, unit: '/roll', trendPct: 1.6, low: 20600, high: 23000, average: 21800 },
    { id: 'stone-walling-laid', category: 'material', name: '200mm Machine-Cut Stone Walling (Laid)', price: 1950, unit: '/m²', trendPct: 2.2, low: 1850, high: 2100, average: 1950 },
    { id: 'haulage-20t', category: 'material', name: '20-Tonne Aggregate Haulage Truck', price: 21000, unit: '/trip', trendPct: 3.1, low: 19500, high: 22500, average: 21000 },
    { id: 'site-foreman', category: 'labour', name: 'Site Foreman / Supervisor', price: 2000, unit: '/day', trendPct: 0.0, low: 1600, high: 2800, average: 2000 },
    { id: 'fundi-labour', category: 'labour', name: 'Artisan / Fundi Grade III Labour', price: 1200, unit: '/day', trendPct: 0.0, low: 1000, high: 1600, average: 1200 },
    { id: 'casual-labour', category: 'labour', name: 'Site Casual Labourer (Gazetted)', price: 720, unit: '/day', trendPct: 0.0, low: 550, high: 850, average: 720 },
    { id: 'turnkey-labour-only', category: 'labour', name: 'Main Contractor (Labour Only)', price: 2600, unit: '/sqft', trendPct: 0.0, low: 2100, high: 3600, average: 2600 },
  ],
};

export const MEP_INTERIOR_RATES: Record<'plumbing' | 'electrical', LiveRateItem[]> = {
  plumbing: [
    { id: 'wc-close-coupled', category: 'material', name: 'Close-Coupled WC Toilet Suite', price: 10800, unit: '/unit', trendPct: 0.8, low: 7000, high: 15000, average: 10800 },
    { id: 'wc-wall-hung', category: 'material', name: 'Wall-Hung WC + Concealed Cistern', price: 42000, unit: '/unit', trendPct: 1.8, low: 30000, high: 65000, average: 42000 },
    { id: 'frameless-shower', category: 'material', name: 'Frameless 6mm Glass Shower Enclosure', price: 44000, unit: '/unit', trendPct: 1.3, low: 32000, high: 65000, average: 44000 },
    { id: 'instant-shower-4t', category: 'material', name: '4T Fame Superducha Instant Shower', price: 1950, unit: '/unit', trendPct: 0.7, low: 1800, high: 2200, average: 1950 },
    { id: 'basin-mixer', category: 'material', name: 'Chrome Basin Mixer Tap', price: 1350, unit: '/unit', trendPct: 0.5, low: 1000, high: 2000, average: 1350 },
    { id: 'kitchen-mixer', category: 'material', name: 'Swivel Spout Kitchen Sink Mixer', price: 1250, unit: '/unit', trendPct: 0.4, low: 1050, high: 1700, average: 1250 },
    { id: 'shower-mixer', category: 'material', name: 'Wall-Mounted Hot/Cold Shower Mixer', price: 2300, unit: '/unit', trendPct: 0.8, low: 2000, high: 2900, average: 2300 },
    { id: 'ppr-pipe-20mm', category: 'material', name: 'PPR Pressure Pipe 20mm (1/2" × 4m)', price: 170, unit: '/4m length', trendPct: 0.6, low: 145, high: 190, average: 170 },
    { id: 'ppr-pipe-25mm', category: 'material', name: 'PPR Pressure Pipe 25mm (3/4" × 4m)', price: 260, unit: '/4m length', trendPct: 0.8, low: 230, high: 285, average: 260 },
    { id: 'ppr-pipe-32mm', category: 'material', name: 'PPR Pressure Pipe 32mm (1" × 4m)', price: 410, unit: '/4m length', trendPct: 1.0, low: 375, high: 445, average: 410 },
    { id: 'plumber-point-labour', category: 'labour', name: 'Plumbing Point Piping & Fitting', price: 950, unit: '/point', trendPct: 0.0, low: 700, high: 1250, average: 950 },
    { id: 'plumber-daily-labour', category: 'labour', name: 'Licensed Plumber (Daily Rate)', price: 1650, unit: '/day', trendPct: 0.0, low: 1300, high: 2100, average: 1650 },
  ],
  electrical: [
    { id: 'cable-25mm-single', category: 'material', name: '2.5mm Single Core Cable (90m Roll)', price: 6400, unit: '/roll', trendPct: 2.1, low: 6100, high: 6750, average: 6400 },
    { id: 'cable-15mm-twin', category: 'material', name: '1.5mm Twin & Earth Cable (90m Roll)', price: 2650, unit: '/roll', trendPct: 1.5, low: 2450, high: 2900, average: 2650 },
    { id: 'cable-15mm-single', category: 'material', name: '1.5mm Single Core Lighting Cable (90m)', price: 1300, unit: '/roll', trendPct: 1.2, low: 1180, high: 1420, average: 1300 },
    { id: 'consumer-unit-8way', category: 'material', name: '8-Way Consumer Unit (Tronic / DB Box)', price: 2150, unit: '/unit', trendPct: 0.9, low: 1900, high: 2450, average: 2150 },
    { id: 'twin-socket-13a', category: 'material', name: '13A Twin Switched Socket Outlet', price: 250, unit: '/piece', trendPct: 0.4, low: 180, high: 340, average: 250 },
    { id: 'single-socket-13a', category: 'material', name: '13A Single Switched Socket Outlet', price: 210, unit: '/piece', trendPct: 0.3, low: 160, high: 260, average: 210 },
    { id: 'switch-1gang-2way', category: 'material', name: '1-Gang 2-Way Light Switch', price: 125, unit: '/piece', trendPct: 0.0, low: 90, high: 165, average: 125 },
    { id: 'switch-2gang-2way', category: 'material', name: '2-Gang 2-Way Light Switch', price: 165, unit: '/piece', trendPct: 0.0, low: 135, high: 210, average: 165 },
    { id: 'cooker-unit-45a', category: 'material', name: '45A Cooker / Instant Shower DP Unit', price: 540, unit: '/unit', trendPct: 0.6, low: 460, high: 630, average: 540 },
    { id: 'electrician-point-labour', category: 'labour', name: 'Electrical Point Wiring & Termination', price: 600, unit: '/point', trendPct: 0.0, low: 450, high: 800, average: 600 },
    { id: 'electrician-daily-labour', category: 'labour', name: 'EPRA-Licensed Electrician (Daily Rate)', price: 1650, unit: '/day', trendPct: 0.0, low: 1300, high: 2100, average: 1650 },
  ],
};

export const INTERIOR_LIVE_RATES: Record<'form08' | 'form09' | 'form10' | 'form11' | 'form12', LiveRateItem[]> = {
  form08: [
    { id: 'ceramic-floor-tile', category: 'material', name: 'Ceramic Floor Tiles (Standard)', price: 920, unit: '/m²', trendPct: 0.9, low: 720, high: 1200, average: 920 },
    { id: 'porcelain-tile', category: 'material', name: 'Porcelain Floor Tiles (Large Format)', price: 1520, unit: '/m²', trendPct: 1.4, low: 1250, high: 1850, average: 1520 },
    { id: 'bathroom-wall-tile', category: 'material', name: 'Ceramic Wall Tiles (30×60cm)', price: 1120, unit: '/m²', trendPct: 0.7, low: 920, high: 1350, average: 1120 },
    { id: 'fluted-mdf-wall', category: 'material', name: 'Fluted MDF Feature Wall Panel', price: 4500, unit: '/m²', trendPct: 1.8, low: 3800, high: 5800, average: 4500 },
    { id: 'stone-cladding', category: 'material', name: 'Natural / Artificial Stone Wall Cladding', price: 3100, unit: '/m²', trendPct: 1.1, low: 2200, high: 4800, average: 3100 },
    { id: 'tiler-sqm-labour', category: 'labour', name: 'Floor & Wall Tiling Labour', price: 360, unit: '/m²', trendPct: 0.0, low: 250, high: 480, average: 360 },
    { id: 'tiler-daily-labour', category: 'labour', name: 'Tiler (Fundi Daily Rate)', price: 1300, unit: '/day', trendPct: 0.0, low: 1000, high: 1650, average: 1300 },
  ],
  form09: [
    { id: 'gypsum-hada-9mm', category: 'material', name: 'Hada Gypsum Board (9mm, 4ft×8ft)', price: 640, unit: '/board', trendPct: 0.6, low: 600, high: 690, average: 640 },
    { id: 'gypsum-knauf-9mm', category: 'material', name: 'Knauf Gypsum Board (9.5mm)', price: 1000, unit: '/board', trendPct: 1.0, low: 900, high: 1100, average: 1000 },
    { id: 'gypsum-gyproc-12mm', category: 'material', name: 'Gyproc Gypsum Board (12mm)', price: 1280, unit: '/board', trendPct: 0.8, low: 1180, high: 1380, average: 1280 },
    { id: 'gypsum-fire-125mm', category: 'material', name: 'Fire-Rated Gypsum Board (12.5mm)', price: 1320, unit: '/board', trendPct: 1.0, low: 1220, high: 1420, average: 1320 },
    { id: 'fibre-cement-board', category: 'material', name: 'Fibre Cement Board (Wet Areas)', price: 3250, unit: '/board', trendPct: 1.3, low: 3050, high: 3450, average: 3250 },
    { id: 'pvc-ceiling-panel', category: 'material', name: 'PVC Ceiling Panel (250mm×5.8m)', price: 710, unit: '/panel', trendPct: 0.5, low: 660, high: 780, average: 710 },
    { id: 'pu-cornice', category: 'material', name: 'Fiber / PU Decorative Cornice', price: 500, unit: '/piece', trendPct: 0.4, low: 450, high: 550, average: 500 },
    { id: 'gypsum-skimming', category: 'material', name: 'Gypsum Skimming Filler (5–10kg)', price: 700, unit: '/pack', trendPct: 0.3, low: 640, high: 770, average: 700 },
    { id: 'gypsum-install-labour', category: 'labour', name: 'Gypsum Ceiling Installation Labour', price: 820, unit: '/m²', trendPct: 0.0, low: 700, high: 1000, average: 820 },
  ],
  form10: [
    { id: 'mdf-18mm', category: 'material', name: 'Plain MDF Board (18mm, 8×4ft)', price: 2500, unit: '/sheet', trendPct: 0.9, low: 2350, high: 2700, average: 2500 },
    { id: 'melamine-18mm', category: 'material', name: 'Melamine-Faced Board (18mm, 8×4ft)', price: 3250, unit: '/sheet', trendPct: 1.1, low: 3050, high: 3600, average: 3250 },
    { id: 'blockboard-18mm', category: 'material', name: 'Blockboard (18mm, 8×4ft)', price: 2850, unit: '/sheet', trendPct: 0.7, low: 2700, high: 3000, average: 2850 },
    { id: 'marine-board-18mm', category: 'material', name: 'Marine Plywood Board (18mm)', price: 2250, unit: '/sheet', trendPct: 0.8, low: 2000, high: 2500, average: 2250 },
    { id: 'granite-countertop', category: 'material', name: 'Local Granite Countertop (Supply & Install)', price: 16500, unit: '/m²', trendPct: 1.5, low: 13000, high: 21000, average: 16500 },
    { id: 'quartz-countertop', category: 'material', name: 'Engineered Quartz Countertop', price: 24500, unit: '/m²', trendPct: 2.0, low: 18500, high: 32000, average: 24500 },
    { id: 'mdf-base-cabinet', category: 'material', name: '18mm MDF Base Cabinet (Soft-Close)', price: 17500, unit: '/linear m', trendPct: 1.1, low: 15000, high: 20500, average: 17500 },
    { id: 'mdf-wardrobe', category: 'material', name: '18mm MDF Full-Height Wardrobe', price: 13500, unit: '/linear m', trendPct: 0.8, low: 12000, high: 15000, average: 13500 },
    { id: 'cabinet-carpenter-labour', category: 'labour', name: 'Cabinetry & Joinery Carpenter', price: 1250, unit: '/day', trendPct: 0.0, low: 900, high: 1550, average: 1250 },
  ],
  form11: MEP_INTERIOR_RATES.plumbing,
  form12: MEP_INTERIOR_RATES.electrical,
};

export const FORM_LIVE_RATES: Record<string, LiveRateItem[]> = {
  ...STRUCTURAL_LIVE_RATES,
  ...INTERIOR_LIVE_RATES,
};
