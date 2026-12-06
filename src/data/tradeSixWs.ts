export interface TradeSixWsEntry {
  what: string;
  why: string;
  who: string;
  when: string;
  where: string;
  worth: string;
}

export const TRADE_SIX_WS: Record<string, TradeSixWsEntry> = {
  form01: {
    what: 'Roof trusses, purlins, fascia boards, ridge caps, valleys, gutters, and G28/G30 mabati or stone-coated sheets.',
    why: 'Seals the building against heavy rains, heat gain, and wind uplift while protecting interior ceilings and finishes.',
    who: 'An experienced roofing carpenter (fundi wa mbao) or steel-truss fabricator following structural engineer truss spacing.',
    when: 'Immediately after the ring beam has cured for at least 14 days, before plastering, ceiling, or electrical second-fix.',
    where: 'Wall plate level across main house, porch, and verandah overhangs—ensure proper tie-down straps on coastal or windy plots.',
    worth: 'Covers trusses, sheets, nails, and labour; stone-coated tiles add ~6%–15% over Gauge 28 box profile mabati.',
  },
  form02: {
    what: 'Site strip, trench excavation, strip or pad footings, hardcore, DPM, BRC slab, and quarry-dressed machine-cut stone walling.',
    why: 'Transfers the full structural weight safely into firm ground and blocks damp rising into walls and floors.',
    who: 'Certified mason crew supervised by a site foreman, with structural engineer steel checks before every concrete pour.',
    when: 'First structural phase right after setting out and soil verification—must cure properly before wall plate or slab loading.',
    where: 'Substructure footprint, perimeter load-bearing trenches, internal partition lines, lintels, and ring beam.',
    worth: 'Typically 28%–35% of total house cost; black cotton or sloped rocky plots raise excavation and steel by +18% to +28%.',
  },
  form03: {
    what: 'Subgrade excavation, murram/crushed stone base compaction, sharp river sand bedding, kerbstones, and 60mm–80mm interlocking cabro.',
    why: 'Prevents mud, rutting, and standing stormwater while giving heavy vehicles a durable, repairable driveway surface.',
    who: 'Specialized paving crew with a plate compactor and string-line drainage levels leading away from the house.',
    when: 'Final external works stage after septic tanks, water pipes, and heavy material delivery lorries have finished.',
    where: 'Driveways, parking bays, walkways, and compound aprons sloped gently toward perimeter storm drains.',
    worth: '60mm light-duty pavers suit walkways and cars; 80mm heavy-duty blocks and BRC A142 sub-base suit SUVs and trucks.',
  },
  form04: {
    what: 'Either a sealed precast/FRP 1m³–2m³ biodigester system or a masonry 2-chamber septic tank paired with a porous soak pit.',
    why: 'Treats domestic wastewater hygienically without contaminating borehole water or triggering county public-health penalties.',
    who: 'Licensed waste-treatment installer for biodigesters, or experienced waterproof masonry fundis for stone septic pits.',
    when: 'Excavate and rough-in external drain lines before final grading, cabro paving, or boundary landscaping.',
    where: 'Downhill and at least 15m–30m clear of boreholes or shallow wells, leaving easy access for sludge servicing.',
    worth: 'A 1m³ biodigester starts near KSh 72,000 installed; larger family stone septic + soak pits cost more in masonry labour.',
  },
  form05: {
    what: 'Wall sanding, gypsum/filler skimming, undercoat primer, washable interior silk vinyl, and UV-resistant exterior weatherguard.',
    why: 'Protects plaster from moisture cracks, fungal stains, and sun chalking while brightening rooms cleanly.',
    who: 'Detail-oriented painter crew working with proper ladders/scaffolding, drop cloths, and clean cutting-in lines.',
    when: 'Interior coats go on after plaster cures (21+ days), ceiling gypsum, and first-fix fittings; final touch-up happens last.',
    where: 'All interior walls, bathrooms (anti-mould paint), eaves soffits, boundary walls, and exposed exterior facades.',
    worth: 'Budget 2–3 coats over undercoat; quality Crown/Duracoat weatherguard saves repainting every 2–3 rainy seasons.',
  },
  form06: {
    what: 'Mild-steel casement or powder-coated aluminium window frames, burglar grills, clear/tinted glass, hardwood panel doors, and locks.',
    why: 'Secures the home, brings in natural daylight and cross-ventilation, and prevents wind-driven rain leaks around frames.',
    who: 'Fabrication workshop or aluminium glazier plus finishing carpenter to plumb hinges, rubber gaskets, and mortise locks.',
    when: 'Outer frames go in before final plastering and reveals; glass panes and timber door leaves fit near final handover.',
    where: 'Structural wall openings—use powder-coated aluminium near salty coastal air and solid timber/steel at main entries.',
    worth: 'Priced per standard opening; steel casements keep costs lower, while powder aluminium and mahogany doors raise budgets.',
  },
  form07: {
    what: 'Turnkey home build combining substructure, superstructure, roofing, windows/doors, plaster, tiling, painting, and 13% MEP.',
    why: 'Gives one complete cost benchmark from bare plot to key-handover so you do not run out of cash at finishes stage.',
    who: 'NCA-registered contractor or organized foreman team, backed by architectural drawings and engineer sign-off.',
    when: 'Runs sequentially across 4 stages (Substructure -> Walling/Slab -> Roofing/Windows -> Finishes/MEP) over 4–9 months.',
    where: 'Your entire plot footprint in any of the 47 counties, adjusted for county material freight and local ground soil.',
    worth: 'Economy starts near KSh 29,500/m², Standard around KSh 39,500/m², and Premium finishes reach KSh 56,000/m²+.',
  },
  form08: {
    what: 'Floor screed leveling, cementitious or polymer-modified tile adhesive, ceramic or porcelain floor/wall tiles, spacers, and grout.',
    why: 'Creates waterproof, hard-wearing floors and wet-zone walls that handle mopping, kitchen spills, and daily foot traffic.',
    who: 'Master tiler with a spirit level, wet tile cutter, and notched trowel—avoid untrained labour on large porcelain slabs.',
    when: 'After plumbing pressure tests, electrical chasing, and ceiling boards are done, right before final paint touch-ups.',
    where: 'Living/dining areas, bedrooms, kitchen splashbacks, full bathroom walls, and non-slip veranda/balcony tiles.',
    worth: 'Ceramic tiles keep bedrooms economical; dense porcelain plus polymer adhesive is worth the upgrade in wet or high-traffic zones.',
  },
  form09: {
    what: 'Galvanized steel channels/studs, 12mm standard or moisture-resistant green gypsum boards, joint tape, filler, cornices, and LED recesses.',
    why: 'Conceals roof timber and electrical conduits neatly while improving acoustic comfort and indoor ambient lighting.',
    who: 'Specialized gypsum board installer who frames true levels and tapes joints cleanly so cracks do not appear.',
    when: 'Only after the roof is 100% leak-tested and electrical ceiling conduits/drops are wired and inspected.',
    where: 'Living room bulkheads, bedroom ceilings, hallway soffits, and green moisture-board or PVC T&G in damp bathrooms.',
    worth: 'Measured per ceiling m²; plain flat gypsum saves money, while stepped cove drop-ceilings and warm LED strips add cost.',
  },
  form10: {
    what: 'Base and wall cabinets in melamine MDF or waterproof marine board, granite/quartz worktops, soft-close hinges, and pantry tall units.',
    why: 'Maximizes daily kitchen ergonomics, hides plumbing traps, and resists steam, heat, and sink moisture damage.',
    who: 'Cabinetry workshop / joinery fundi who site-measures exact plastered wall lengths after tiling is complete.',
    when: 'Fabricate off-site during finishes and install after wall/floor tiles, plumbing angle valves, and sockets are in place.',
    where: 'Kitchen sink run (always insist on marine board under wet sinks), hob island, overhead storage, and utility laundry.',
    worth: 'Priced per linear metre of cabinetry; melamine MDF suits dry uppers, while granite tops and marine carcasses protect longevity.',
  },
  form11: {
    what: 'Heat-fused PPR hot/cold supply lines, PVC waste drainage, WC suites, WHBs, mixers, floor traps, overhead tank, and solar water piping.',
    why: 'Prevents hidden behind-wall leaks that ruin paint/tiles and guarantees steady water pressure and odour-free drainage.',
    who: 'Qualified plumber using a proper PPR fusion machine and hydrostatic pressure pump before walls are closed up.',
    when: 'First-fix chases go in before plastering and floor screeding; sanitary ceramics and taps mount after tiling and painting.',
    where: 'Bathrooms, kitchen sink, laundry area, external gully traps, roof tank platform, and solar water collector loop.',
    worth: 'Priced per wet point; budgeting PPR and a 200L–300L solar pre-pipe during rough-in prevents costly wall breaking later.',
  },
  form12: {
    what: 'PVC conduits, consumer unit (DB), MCB breakers, earthing rod, 1.5mm/2.5mm/4mm copper cables, sockets, switches, and lighting points.',
    why: 'Protects family and appliances from shock, overload fires, and power surges while keeping backup inverter circuits tidy.',
    who: 'EPRA-licensed electrician who balances phase loads, sizes breakers properly, and tests earth leakage before power-on.',
    when: 'First-fix conduits and backboxes run before wall plastering; cables pull after plaster; switches/lights fit after painting.',
    where: 'Every room lighting loop, twin sockets, cooker/shower isolator, gate/security floodlights, and KPLC meter box.',
    worth: 'Priced per electrical point; genuine East African/certified copper cables and surge/inverter sub-DB wiring protect long-term safety.',
  },
};
