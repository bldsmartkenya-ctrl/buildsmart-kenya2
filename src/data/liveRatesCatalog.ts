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
    plumbing: 4000,
    electrical: 3500,
  },
} as const;

export const STRUCTURAL_LIVE_RATES: Record<'form01' | 'form02' | 'form03' | 'form04' | 'form05' | 'form06' | 'form07', LiveRateItem[]> = {
  form01: [
    { id: 'mabati-g28', category: 'material', name: 'Roofing Mabati Gauge 28 (Box Profile)', price: 580, unit: '/linear m', trendPct: 1.8, low: 555, high: 605, average: 578 },
    { id: 'mabati-g30', category: 'material', name: 'Corrugated Mabati Gauge 30', price: 520, unit: '/linear m', trendPct: 1.4, low: 495, high: 540, average: 516 },
    { id: 'mabati-g26', category: 'material', name: 'Heavy-Duty Box Profile Mabati G26', price: 720, unit: '/linear m', trendPct: 1.6, low: 695, high: 745, average: 718 },
    { id: 'stone-coated-tile', category: 'material', name: 'Stone-Coated Roofing Tiles', price: 2800, unit: '/m²', trendPct: 1.2, low: 2720, high: 2890, average: 2795 },
    { id: 'ridge-cap-g28', category: 'material', name: 'Color-Matched Ridge Cap (G28)', price: 431, unit: '/piece', trendPct: 0.9, low: 415, high: 450, average: 430 },
    { id: 'valley-flashing-g28', category: 'material', name: 'Roof Valley & Wall Flashing (G28)', price: 345, unit: '/linear m', trendPct: 0.6, low: 330, high: 360, average: 344 },
    { id: 'cypress-2x4', category: 'material', name: 'Treated Cypress Timber 2"×4"', price: 45, unit: '/ft', trendPct: 2.1, low: 42, high: 48, average: 44 },
    { id: 'upvc-gutter', category: 'material', name: 'UPVC Rainwater Gutter (Supplied & Fitted)', price: 388, unit: '/linear m', trendPct: 0.5, low: 375, high: 405, average: 387 },
    { id: 'roof-covering-labour', category: 'labour', name: 'Roof Covering Installation Labour', price: 800, unit: '/m²', trendPct: 0.0, low: 600, high: 1200, average: 800 },
    { id: 'roof-carpenter-labour', category: 'labour', name: 'Roofing Carpenter (Fundi wa Mbao)', price: 1400, unit: '/day', trendPct: 0.0, low: 1000, high: 1800, average: 1400 },
  ],
  form02: [
    { id: 'cement-325', category: 'material', name: 'Portland Cement (32.5R Masonry)', price: 760, unit: '/50kg bag', trendPct: -2.4, low: 738, high: 783, average: 760 },
    { id: 'cement-425', category: 'material', name: 'Structural Cement (42.5N Concrete)', price: 855, unit: '/50kg bag', trendPct: 1.4, low: 830, high: 880, average: 852 },
    { id: 'rebar-d12', category: 'material', name: 'Structural Steel Rebar D12 (12m)', price: 1290, unit: '/bar', trendPct: 3.2, low: 1240, high: 1335, average: 1284 },
    { id: 'rebar-d10', category: 'material', name: 'Deformed Steel Rebar D10 (12m)', price: 920, unit: '/bar', trendPct: 2.6, low: 885, high: 950, average: 915 },
    { id: 'rebar-d8', category: 'material', name: 'Steel Stirrup Bar D8 (12m)', price: 605, unit: '/bar', trendPct: 1.8, low: 580, high: 630, average: 602 },
    { id: 'river-sand', category: 'material', name: 'Clean River Sand (Delivered)', price: 2050, unit: '/tonne', trendPct: 4.1, low: 1920, high: 2150, average: 2032 },
    { id: 'ballast-34', category: 'material', name: 'Crushed Ballast 3/4" (Grade A)', price: 1800, unit: '/tonne', trendPct: 1.1, low: 1720, high: 1860, average: 1790 },
    { id: 'cut-stone', category: 'material', name: 'Machine-Cut Quarry Stone (6"×9")', price: 45, unit: '/piece', trendPct: 1.5, low: 42, high: 48, average: 45 },
    { id: 'binding-wire', category: 'material', name: 'Galvanized Binding Wire (25kg Roll)', price: 3500, unit: '/roll', trendPct: 0.8, low: 3400, high: 3620, average: 3490 },
    { id: 'hoop-iron', category: 'material', name: 'Walling Hoop Iron (20kg Roll)', price: 3000, unit: '/roll', trendPct: 0.5, low: 2900, high: 3100, average: 2995 },
    { id: 'dpm-roll', category: 'material', name: 'Damp Proof Membrane (DPM Heavy-Duty)', price: 4500, unit: '/roll', trendPct: 0.0, low: 4350, high: 4650, average: 4500 },
    { id: 'mason-labour', category: 'labour', name: 'Mason (Fundi wa Mawe)', price: 1500, unit: '/day', trendPct: 0.0, low: 1200, high: 2000, average: 1500 },
    { id: 'steel-fixer-labour', category: 'labour', name: 'Steel Fixer Labour', price: 1500, unit: '/day', trendPct: 0.0, low: 1200, high: 2000, average: 1500 },
    { id: 'trench-excavation', category: 'labour', name: 'Foundation Trench Excavation (Manual)', price: 870, unit: '/m³', trendPct: 0.0, low: 780, high: 950, average: 870 },
  ],
  form03: [
    { id: 'cabro-50mm', category: 'material', name: 'Cabro Paver Blocks 50mm (Light Duty)', price: 720, unit: '/m²', trendPct: -0.4, low: 700, high: 750, average: 722 },
    { id: 'cabro-60mm', category: 'material', name: 'Cabro Paver Blocks 60mm (Ordinary Grey)', price: 805, unit: '/m²', trendPct: -0.6, low: 790, high: 830, average: 809 },
    { id: 'cabro-80mm', category: 'material', name: 'Cabro Paver Blocks 80mm (Heavy-Duty)', price: 1100, unit: '/m²', trendPct: 0.4, low: 1060, high: 1140, average: 1098 },
    { id: 'cabro-60mm-colored', category: 'material', name: 'Colored Cabro Blocks 60mm', price: 1250, unit: '/m²', trendPct: 0.8, low: 1210, high: 1290, average: 1246 },
    { id: 'quarry-dust', category: 'material', name: 'Quarry Dust (Bedding Layer)', price: 1050, unit: '/tonne', trendPct: 1.9, low: 980, high: 1120, average: 1042 },
    { id: 'hardcore', category: 'material', name: 'Hardcore Sub-Base Fill', price: 850, unit: '/tonne', trendPct: 1.1, low: 790, high: 910, average: 845 },
    { id: 'murram', category: 'material', name: 'Compacted Murram Sub-Grade', price: 850, unit: '/tonne', trendPct: 0.7, low: 780, high: 900, average: 840 },
    { id: 'cabro-laying-labour', category: 'labour', name: 'Cabro Block Laying Labour', price: 400, unit: '/m²', trendPct: 0.0, low: 300, high: 500, average: 400 },
    { id: 'cabro-base-prep', category: 'labour', name: 'Sub-Base Prep & Compaction Labour', price: 600, unit: '/m²', trendPct: 0.0, low: 400, high: 800, average: 600 },
  ],
  form04: [
    { id: 'biodigester-1m3', category: 'material', name: 'Prefabricated Biodigester (1m³ / 15 Users)', price: 85000, unit: '/unit', trendPct: 0.8, low: 82000, high: 88000, average: 84800 },
    { id: 'biotank-compact', category: 'material', name: 'Biotank Compact Biodigester (1–10 Users)', price: 44500, unit: '/unit', trendPct: 0.5, low: 43000, high: 46000, average: 44400 },
    { id: 'plastic-septic-2000l', category: 'material', name: 'Horizontal Plastic Septic Tank (2,000L)', price: 50000, unit: '/unit', trendPct: 1.4, low: 48500, high: 52000, average: 49900 },
    { id: 'upvc-110mm', category: 'material', name: 'uPVC Soil & Waste Pipe 110mm (6m)', price: 1500, unit: '/6m length', trendPct: 1.9, low: 1420, high: 1580, average: 1490 },
    { id: 'manhole-polymer', category: 'material', name: 'Polymer Manhole Cover (600×600mm)', price: 2200, unit: '/unit', trendPct: 0.4, low: 2100, high: 2350, average: 2190 },
    { id: 'manhole-cast-iron', category: 'material', name: 'Cast Iron Manhole Grating (A15)', price: 7300, unit: '/unit', trendPct: 1.1, low: 7050, high: 7500, average: 7280 },
    { id: 'waterproof-cement', category: 'material', name: 'Waterproof Cement Compound', price: 120, unit: '/kg', trendPct: 0.0, low: 115, high: 130, average: 120 },
    { id: 'biodigester-enzymes', category: 'material', name: 'Biodigester Starter Enzymes (1kg)', price: 2500, unit: '/pack', trendPct: 1.2, low: 2350, high: 2650, average: 2490 },
    { id: 'plumber-labour', category: 'labour', name: 'Plumber / Drainage Fundi', price: 1800, unit: '/day', trendPct: 0.0, low: 1500, high: 2500, average: 1800 },
    { id: 'pit-excavation', category: 'labour', name: 'Deep Septic Pit Excavation (1.5–3m)', price: 1250, unit: '/m³', trendPct: 0.0, low: 1120, high: 1400, average: 1250 },
  ],
  form05: [
    { id: 'weatherguard-20l', category: 'material', name: 'Weatherguard Silicone Exterior Paint', price: 15500, unit: '/20L tin', trendPct: 0.9, low: 15100, high: 15850, average: 15475 },
    { id: 'silk-vinyl-20l', category: 'material', name: 'Crown Silk Vinyl Interior Emulsion', price: 14000, unit: '/20L tin', trendPct: 1.3, low: 13500, high: 14500, average: 13960 },
    { id: 'vinyl-matt-20l', category: 'material', name: 'Crown Vinyl Matt Luxury Emulsion', price: 14000, unit: '/20L tin', trendPct: 0.7, low: 13600, high: 14400, average: 13980 },
    { id: 'covermatt-20l', category: 'material', name: 'Crown Covermatt Emulsion / Undercoat', price: 4300, unit: '/20L tin', trendPct: -0.5, low: 4150, high: 4450, average: 4310 },
    { id: 'super-gloss-4l', category: 'material', name: 'Crown Super Gloss Oil Paint', price: 3200, unit: '/4L tin', trendPct: 1.1, low: 3050, high: 3350, average: 3190 },
    { id: 'ruff-n-tuff-30kg', category: 'material', name: "Ruff 'n' Tuff Textured Exterior Coat", price: 4600, unit: '/30kg bucket', trendPct: 0.6, low: 4400, high: 4850, average: 4590 },
    { id: 'wallplast-25kg', category: 'material', name: 'Wallplast Skim Coat Filler', price: 1500, unit: '/25kg bag', trendPct: 0.7, low: 1420, high: 1580, average: 1495 },
    { id: 'metal-primer-4l', category: 'material', name: 'Red/Grey Oxide Metal Primer', price: 1500, unit: '/4L tin', trendPct: 0.4, low: 1450, high: 1580, average: 1500 },
    { id: 'painter-daily-labour', category: 'labour', name: 'House Painter (Fundi Daily Rate)', price: 1150, unit: '/day', trendPct: 0.0, low: 800, high: 1500, average: 1150 },
    { id: 'painter-sqft-labour', category: 'labour', name: 'Interior/Exterior Painting Labour', price: 45, unit: '/sqft', trendPct: 0.0, low: 30, high: 60, average: 45 },
  ],
  form06: [
    { id: 'alu-sliding-win', category: 'material', name: 'Aluminium Sliding Window (Single-Glazed)', price: 8750, unit: '/m²', trendPct: 2.2, low: 8200, high: 9200, average: 8700 },
    { id: 'alu-casement-win', category: 'material', name: 'Aluminium Casement Window (Single-Glazed)', price: 7500, unit: '/m²', trendPct: 1.6, low: 7100, high: 7900, average: 7460 },
    { id: 'alu-fixed-win', category: 'material', name: 'Fixed Aluminium Window (Single-Glazed)', price: 6000, unit: '/m²', trendPct: 1.0, low: 5600, high: 6400, average: 5980 },
    { id: 'alu-double-glazed', category: 'material', name: 'Double-Glazed Sliding Window', price: 12250, unit: '/m²', trendPct: 2.8, low: 11500, high: 12900, average: 12180 },
    { id: 'alu-sliding-door', category: 'material', name: 'Double-Track Aluminium Sliding Door', price: 50000, unit: '/unit', trendPct: 2.5, low: 47500, high: 53000, average: 49800 },
    { id: 'alu-glass-door', category: 'material', name: 'Aluminium Glass Door (2,000×800mm)', price: 14500, unit: '/unit', trendPct: 1.1, low: 13900, high: 15100, average: 14450 },
    { id: 'mahogany-flush-door', category: 'material', name: 'Mahogany Flush Door (32"×80")', price: 4000, unit: '/unit', trendPct: 0.5, low: 3800, high: 4300, average: 4020 },
    { id: 'mahogany-solid-door', category: 'material', name: 'Solid Mahogany Panel Door (32"×80")', price: 21000, unit: '/unit', trendPct: 1.4, low: 19800, high: 22500, average: 20900 },
    { id: 'mortise-lock', category: 'material', name: 'Heavy-Duty Mortise Door Lock Set', price: 2900, unit: '/set', trendPct: 0.8, low: 1450, high: 3600, average: 2750 },
    { id: 'brass-hinges', category: 'material', name: 'Oxford 4" Brass Hinges', price: 230, unit: '/pair', trendPct: 0.0, low: 210, high: 250, average: 230 },
    { id: 'window-install-labour', category: 'labour', name: 'Aluminium Window Fitting Labour', price: 2500, unit: '/window', trendPct: 0.0, low: 2000, high: 3500, average: 2500 },
    { id: 'opening-prep-labour', category: 'labour', name: 'Wall-Opening Prep & Sealing Labour', price: 2000, unit: '/opening', trendPct: 0.0, low: 1500, high: 2500, average: 2000 },
  ],
  form07: [
    { id: 'cement-425-bulk', category: 'material', name: 'Structural Concrete Cement (42.5N)', price: 855, unit: '/50kg bag', trendPct: 1.4, low: 830, high: 880, average: 852 },
    { id: 'brc-a142', category: 'material', name: 'BRC Slab Mesh A142 (2.4m×1.2m)', price: 1350, unit: '/sheet', trendPct: 2.7, low: 1260, high: 1420, average: 1340 },
    { id: 'brc-a98', category: 'material', name: 'BRC Mesh A98 (Standard Roll)', price: 26000, unit: '/roll', trendPct: 2.1, low: 24800, high: 27000, average: 25800 },
    { id: 'stone-walling-laid', category: 'material', name: '200mm Machine-Cut Stone Walling (Laid)', price: 2380, unit: '/m²', trendPct: 3.0, low: 2250, high: 2450, average: 2360 },
    { id: 'haulage-20t', category: 'material', name: '20-Tonne Aggregate Haulage Truck', price: 25400, unit: '/trip', trendPct: 4.5, low: 23800, high: 26500, average: 25100 },
    { id: 'site-foreman', category: 'labour', name: 'Site Foreman / Supervisor', price: 2500, unit: '/day', trendPct: 0.0, low: 2000, high: 3500, average: 2500 },
    { id: 'fundi-labour', category: 'labour', name: 'Artisan / Fundi Grade III Labour', price: 1474, unit: '/day', trendPct: 0.0, low: 1200, high: 2000, average: 1474 },
    { id: 'casual-labour', category: 'labour', name: 'Site Casual Labourer (Gazetted)', price: 868, unit: '/day', trendPct: 0.0, low: 600, high: 1000, average: 868 },
    { id: 'turnkey-labour-only', category: 'labour', name: 'Main Contractor (Labour Only)', price: 3200, unit: '/sqft', trendPct: 0.0, low: 2500, high: 4500, average: 3200 },
  ],
};

export const MEP_INTERIOR_RATES: Record<'plumbing' | 'electrical', LiveRateItem[]> = {
  plumbing: [
    { id: 'wc-close-coupled', category: 'material', name: 'Close-Coupled WC Toilet Suite', price: 13000, unit: '/unit', trendPct: 1.1, low: 8000, high: 18000, average: 12800 },
    { id: 'wc-wall-hung', category: 'material', name: 'Wall-Hung WC + Concealed Cistern', price: 52000, unit: '/unit', trendPct: 2.3, low: 35000, high: 80000, average: 51000 },
    { id: 'frameless-shower', category: 'material', name: 'Frameless 6mm Glass Shower Enclosure', price: 55000, unit: '/unit', trendPct: 1.7, low: 40000, high: 80000, average: 54000 },
    { id: 'instant-shower-4t', category: 'material', name: '4T Fame Superducha Instant Shower', price: 2300, unit: '/unit', trendPct: 0.9, low: 2100, high: 2500, average: 2290 },
    { id: 'basin-mixer', category: 'material', name: 'Chrome Basin Mixer Tap', price: 1600, unit: '/unit', trendPct: 0.6, low: 1200, high: 2500, average: 1580 },
    { id: 'kitchen-mixer', category: 'material', name: 'Swivel Spout Kitchen Sink Mixer', price: 1500, unit: '/unit', trendPct: 0.5, low: 1300, high: 2000, average: 1490 },
    { id: 'shower-mixer', category: 'material', name: 'Wall-Mounted Hot/Cold Shower Mixer', price: 2800, unit: '/unit', trendPct: 1.0, low: 2500, high: 3500, average: 2780 },
    { id: 'ppr-pipe-20mm', category: 'material', name: 'PPR Pressure Pipe 20mm (1/2" × 4m)', price: 202, unit: '/4m length', trendPct: 0.8, low: 171, high: 220, average: 198 },
    { id: 'ppr-pipe-25mm', category: 'material', name: 'PPR Pressure Pipe 25mm (3/4" × 4m)', price: 310, unit: '/4m length', trendPct: 1.0, low: 275, high: 330, average: 305 },
    { id: 'ppr-pipe-32mm', category: 'material', name: 'PPR Pressure Pipe 32mm (1" × 4m)', price: 488, unit: '/4m length', trendPct: 1.2, low: 446, high: 520, average: 482 },
    { id: 'plumber-point-labour', category: 'labour', name: 'Plumbing Point Piping & Fitting', price: 1150, unit: '/point', trendPct: 0.0, low: 800, high: 1500, average: 1150 },
    { id: 'plumber-daily-labour', category: 'labour', name: 'Licensed Plumber (Daily Rate)', price: 2000, unit: '/day', trendPct: 0.0, low: 1500, high: 2500, average: 2000 },
  ],
  electrical: [
    { id: 'cable-25mm-single', category: 'material', name: '2.5mm Single Core Cable (90m Roll)', price: 7700, unit: '/roll', trendPct: 2.9, low: 7400, high: 7900, average: 7650 },
    { id: 'cable-15mm-twin', category: 'material', name: '1.5mm Twin & Earth Cable (90m Roll)', price: 3200, unit: '/roll', trendPct: 2.1, low: 2950, high: 3450, average: 3180 },
    { id: 'cable-15mm-single', category: 'material', name: '1.5mm Single Core Lighting Cable (90m)', price: 1550, unit: '/roll', trendPct: 1.6, low: 1390, high: 1650, average: 1530 },
    { id: 'consumer-unit-8way', category: 'material', name: '8-Way Consumer Unit (Tronic / DB Box)', price: 2590, unit: '/unit', trendPct: 1.2, low: 2300, high: 2950, average: 2560 },
    { id: 'twin-socket-13a', category: 'material', name: '13A Twin Switched Socket Outlet', price: 300, unit: '/piece', trendPct: 0.5, low: 200, high: 400, average: 295 },
    { id: 'single-socket-13a', category: 'material', name: '13A Single Switched Socket Outlet', price: 250, unit: '/piece', trendPct: 0.4, low: 200, high: 300, average: 245 },
    { id: 'switch-1gang-2way', category: 'material', name: '1-Gang 2-Way Light Switch', price: 150, unit: '/piece', trendPct: 0.0, low: 100, high: 200, average: 150 },
    { id: 'switch-2gang-2way', category: 'material', name: '2-Gang 2-Way Light Switch', price: 200, unit: '/piece', trendPct: 0.0, low: 160, high: 250, average: 200 },
    { id: 'cooker-unit-45a', category: 'material', name: '45A Cooker / Instant Shower DP Unit', price: 650, unit: '/unit', trendPct: 0.8, low: 550, high: 750, average: 645 },
    { id: 'electrician-point-labour', category: 'labour', name: 'Electrical Point Wiring & Termination', price: 750, unit: '/point', trendPct: 0.0, low: 500, high: 1000, average: 750 },
    { id: 'electrician-daily-labour', category: 'labour', name: 'EPRA-Licensed Electrician (Daily Rate)', price: 2000, unit: '/day', trendPct: 0.0, low: 1500, high: 2500, average: 2000 },
  ],
};

export const INTERIOR_LIVE_RATES: Record<'form08' | 'form09' | 'form10' | 'form11' | 'form12', LiveRateItem[]> = {
  form08: [
    { id: 'ceramic-floor-tile', category: 'material', name: 'Ceramic Floor Tiles (Standard)', price: 1100, unit: '/m²', trendPct: 1.2, low: 835, high: 1450, average: 1090 },
    { id: 'porcelain-tile', category: 'material', name: 'Porcelain Floor Tiles (Large Format)', price: 1850, unit: '/m²', trendPct: 1.8, low: 1460, high: 2200, average: 1830 },
    { id: 'bathroom-wall-tile', category: 'material', name: 'Ceramic Wall Tiles (30×60cm)', price: 1350, unit: '/m²', trendPct: 0.9, low: 1100, high: 1600, average: 1340 },
    { id: 'fluted-mdf-wall', category: 'material', name: 'Fluted MDF Feature Wall Panel', price: 5500, unit: '/m²', trendPct: 2.4, low: 4500, high: 7000, average: 5450 },
    { id: 'stone-cladding', category: 'material', name: 'Natural / Artificial Stone Wall Cladding', price: 3800, unit: '/m²', trendPct: 1.5, low: 2500, high: 6000, average: 3750 },
    { id: 'tiler-sqm-labour', category: 'labour', name: 'Floor & Wall Tiling Labour', price: 450, unit: '/m²', trendPct: 0.0, low: 300, high: 600, average: 450 },
    { id: 'tiler-daily-labour', category: 'labour', name: 'Tiler (Fundi Daily Rate)', price: 1600, unit: '/day', trendPct: 0.0, low: 1200, high: 2000, average: 1600 },
  ],
  form09: [
    { id: 'gypsum-hada-9mm', category: 'material', name: 'Hada Gypsum Board (9mm, 4ft×8ft)', price: 750, unit: '/board', trendPct: 0.8, low: 720, high: 800, average: 750 },
    { id: 'gypsum-knauf-9mm', category: 'material', name: 'Knauf Gypsum Board (9.5mm)', price: 1200, unit: '/board', trendPct: 1.4, low: 1050, high: 1300, average: 1190 },
    { id: 'gypsum-gyproc-12mm', category: 'material', name: 'Gyproc Gypsum Board (12mm)', price: 1550, unit: '/board', trendPct: 1.1, low: 1450, high: 1650, average: 1540 },
    { id: 'gypsum-fire-125mm', category: 'material', name: 'Fire-Rated Gypsum Board (12.5mm)', price: 1600, unit: '/board', trendPct: 1.3, low: 1500, high: 1700, average: 1590 },
    { id: 'fibre-cement-board', category: 'material', name: 'Fibre Cement Board (Wet Areas)', price: 3900, unit: '/board', trendPct: 1.7, low: 3700, high: 4100, average: 3880 },
    { id: 'pvc-ceiling-panel', category: 'material', name: 'PVC Ceiling Panel (250mm×5.8m)', price: 850, unit: '/panel', trendPct: 0.6, low: 800, high: 920, average: 845 },
    { id: 'pu-cornice', category: 'material', name: 'Fiber / PU Decorative Cornice', price: 600, unit: '/piece', trendPct: 0.5, low: 550, high: 650, average: 595 },
    { id: 'gypsum-skimming', category: 'material', name: 'Gypsum Skimming Filler (5–10kg)', price: 850, unit: '/pack', trendPct: 0.4, low: 780, high: 920, average: 845 },
    { id: 'gypsum-install-labour', category: 'labour', name: 'Gypsum Ceiling Installation Labour', price: 1000, unit: '/m²', trendPct: 0.0, low: 850, high: 1200, average: 1000 },
  ],
  form10: [
    { id: 'mdf-18mm', category: 'material', name: 'Plain MDF Board (18mm, 8×4ft)', price: 3000, unit: '/sheet', trendPct: 1.2, low: 2850, high: 3200, average: 2980 },
    { id: 'melamine-18mm', category: 'material', name: 'Melamine-Faced Board (18mm, 8×4ft)', price: 3900, unit: '/sheet', trendPct: 1.5, low: 3750, high: 4300, average: 3920 },
    { id: 'blockboard-18mm', category: 'material', name: 'Blockboard (18mm, 8×4ft)', price: 3400, unit: '/sheet', trendPct: 0.9, low: 3300, high: 3500, average: 3390 },
    { id: 'marine-board-18mm', category: 'material', name: 'Marine Plywood Board (18mm)', price: 2700, unit: '/sheet', trendPct: 1.1, low: 2400, high: 3000, average: 2680 },
    { id: 'granite-countertop', category: 'material', name: 'Local Granite Countertop (Supply & Install)', price: 20000, unit: '/m²', trendPct: 2.0, low: 15000, high: 25000, average: 19800 },
    { id: 'quartz-countertop', category: 'material', name: 'Engineered Quartz Countertop', price: 30000, unit: '/m²', trendPct: 2.6, low: 22000, high: 40000, average: 29500 },
    { id: 'mdf-base-cabinet', category: 'material', name: '18mm MDF Base Cabinet (Soft-Close)', price: 21500, unit: '/linear m', trendPct: 1.4, low: 18000, high: 25000, average: 21200 },
    { id: 'mdf-wardrobe', category: 'material', name: '18mm MDF Full-Height Wardrobe', price: 16500, unit: '/linear m', trendPct: 1.0, low: 15000, high: 18000, average: 16400 },
    { id: 'cabinet-carpenter-labour', category: 'labour', name: 'Cabinetry & Joinery Carpenter', price: 1500, unit: '/day', trendPct: 0.0, low: 1000, high: 1800, average: 1500 },
  ],
  form11: MEP_INTERIOR_RATES.plumbing,
  form12: MEP_INTERIOR_RATES.electrical,
};

export const FORM_LIVE_RATES: Record<string, LiveRateItem[]> = {
  ...STRUCTURAL_LIVE_RATES,
  ...INTERIOR_LIVE_RATES,
};
