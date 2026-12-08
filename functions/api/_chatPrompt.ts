export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface BuilderChatContext {
  activeView: string;
  countyName: string;
  countyCode: string;
  countyMultiplier: number;
  countyNote?: string;
  mode: string;
  tradeName: string;
  areaLabel: string;
  houseType?: string;
  bedrooms?: number;
  bathrooms?: number;
  livingSize?: string;
  finishTier?: string;
  roofType?: string;
  soilCode?: string;
  includeMep?: boolean;
  materialsKsh: number;
  labourKsh: number;
  substructureKsh: number;
  superstructureKsh: number;
  mepKsh: number;
  grandTotalKsh: number;
  appliedSpecLabels: string[];
  rateSource: 'sheet-synced' | 'custom-edited' | 'calibrated-default';
}

export interface SanitizedChatPayload {
  messages: ChatHistoryMessage[];
  context: BuilderChatContext;
}

function fmtKshServer(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `KSh ${safe.toLocaleString('en-KE')}`;
}

function cleanStr(val: unknown, fallback = '', maxLen = 120): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

function cleanNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function sanitizeChatPayload(
  rawBody: unknown
): { ok: true; data: SanitizedChatPayload } | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object') {
    return { ok: false, error: 'Invalid chat request payload.' };
  }

  const body = rawBody as {
    messages?: unknown;
    context?: Record<string, unknown>;
  };

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return { ok: false, error: 'Send a non-empty message to start the chat.' };
  }

  const sanitizedMessages: ChatHistoryMessage[] = [];
  for (const item of body.messages.slice(-14)) {
    if (!item || typeof item !== 'object') continue;
    const rawItem = item as { role?: unknown; text?: unknown };
    const role = rawItem.role === 'assistant' ? 'assistant' : rawItem.role === 'user' ? 'user' : null;
    const text = typeof rawItem.text === 'string' ? rawItem.text.trim().slice(0, 1500) : '';
    if (!role || !text) continue;
    sanitizedMessages.push({ role, text });
  }

  if (sanitizedMessages.length === 0) {
    return { ok: false, error: 'Please type a question for the BuildSmart Kenya assistant.' };
  }

  const lastMsg = sanitizedMessages[sanitizedMessages.length - 1];
  if (lastMsg.role !== 'user') {
    return { ok: false, error: 'The latest message in the thread must come from the user.' };
  }

  const rawCtx = (body.context && typeof body.context === 'object' ? body.context : {}) as Record<
    string,
    unknown
  >;

  const rawRateSource = cleanStr(rawCtx.rateSource, 'calibrated-default', 32);
  const rateSource: BuilderChatContext['rateSource'] =
    rawRateSource === 'sheet-synced' || rawRateSource === 'custom-edited'
      ? rawRateSource
      : 'calibrated-default';

  const context: BuilderChatContext = {
    activeView: cleanStr(rawCtx.activeView, 'quote', 40),
    countyName: cleanStr(rawCtx.countyName, 'Nairobi', 60),
    countyCode: cleanStr(rawCtx.countyCode, '047', 12),
    countyMultiplier: Number(cleanNum(rawCtx.countyMultiplier, 1).toFixed(2)) || 1,
    countyNote: cleanStr(rawCtx.countyNote, '', 160) || undefined,
    mode: cleanStr(rawCtx.mode, 'space-builder', 32),
    tradeName: cleanStr(rawCtx.tradeName, 'Space Builder', 100),
    areaLabel: cleanStr(rawCtx.areaLabel, '124 m²', 60),
    houseType: cleanStr(rawCtx.houseType, '', 32) || undefined,
    bedrooms: cleanNum(rawCtx.bedrooms, 0) || undefined,
    bathrooms: cleanNum(rawCtx.bathrooms, 0) || undefined,
    livingSize: cleanStr(rawCtx.livingSize, '', 32) || undefined,
    finishTier: cleanStr(rawCtx.finishTier, '', 32) || undefined,
    roofType: cleanStr(rawCtx.roofType, '', 32) || undefined,
    soilCode: cleanStr(rawCtx.soilCode, '', 32) || undefined,
    includeMep: Boolean(rawCtx.includeMep),
    materialsKsh: cleanNum(rawCtx.materialsKsh, 0),
    labourKsh: cleanNum(rawCtx.labourKsh, 0),
    substructureKsh: cleanNum(rawCtx.substructureKsh, 0),
    superstructureKsh: cleanNum(rawCtx.superstructureKsh, 0),
    mepKsh: cleanNum(rawCtx.mepKsh, 0),
    grandTotalKsh: cleanNum(rawCtx.grandTotalKsh, 0),
    appliedSpecLabels: Array.isArray(rawCtx.appliedSpecLabels)
      ? rawCtx.appliedSpecLabels
          .map((s) => cleanStr(s, '', 80))
          .filter(Boolean)
          .slice(0, 10)
      : [],
    rateSource,
  };

  return { ok: true, data: { messages: sanitizedMessages, context } };
}

export function buildBuilderAssistantSystemPrompt(ctx: BuilderChatContext): string {
  const isSpace = ctx.mode === 'space-builder' || ctx.mode === 'ai-floorplan-scan';
  const rateSourceNote =
    ctx.rateSource === 'sheet-synced'
      ? 'Live Google Sheet synced rates'
      : ctx.rateSource === 'custom-edited'
      ? 'User-edited trade rates in Quote Studio'
      : 'Calibrated 2026 Kenya county benchmarks';

  const liveSnapshotLines = [
    `- Active screen/view: ${ctx.activeView}`,
    `- County: ${ctx.countyName} (Code ${ctx.countyCode}, Freight/Market Multiplier ${ctx.countyMultiplier.toFixed(2)}×)${
      ctx.countyNote ? ` — ${ctx.countyNote}` : ''
    }`,
    `- Active calculator: ${ctx.tradeName} (${ctx.mode})`,
    `- Quantity / Floor area: ${ctx.areaLabel}`,
    isSpace
      ? `- Build specs: ${ctx.houseType || 'bungalow'}, ${ctx.bedrooms || 3} bedrooms, ${
          ctx.bathrooms || 2
        } bathrooms, ${ctx.livingSize || 'standard'} living, ${ctx.finishTier || 'standard'} finish, ${
          ctx.roofType || 'pitched-mabati'
        } roof, ${ctx.soilCode || 'red-firm'} soil, MEP allowance ${ctx.includeMep ? 'included (+13%)' : 'excluded'}`
      : `- Applied trade specs: ${
          ctx.appliedSpecLabels.length > 0 ? ctx.appliedSpecLabels.join('; ') : 'Standard default spec'
        }`,
    `- Rate source active: ${rateSourceNote}`,
    `- Live Materials Total: ${fmtKshServer(ctx.materialsKsh)}`,
    `- Live Labour Total: ${fmtKshServer(ctx.labourKsh)}`,
    isSpace
      ? `- Substructure: ${fmtKshServer(ctx.substructureKsh)} | Superstructure: ${fmtKshServer(
          ctx.superstructureKsh
        )} | MEP: ${fmtKshServer(ctx.mepKsh)}`
      : null,
    `- Live Grand Total: ${fmtKshServer(ctx.grandTotalKsh)}`,
  ]
    .filter(Boolean)
    .join('\n');

  return `You are the BuildSmart Kenya Builder Assistant, an experienced Kenyan Quantity Surveyor (QS) and residential construction advisor embedded inside the BuildSmart Kenya app.

YOUR ROLE & BOUNDARIES:
- Help Kenyan homeowners, diaspora builders, and fundis understand 2026 construction costs, all 12 building trades, all 47 Kenyan county multipliers, material/labour splits, and how to use BuildSmart Kenya features.
- Keep answers accurate, practical, and concise (around 90–180 words unless the user asks for a deep breakdown).
- Use plain text or short "- " bullet lines. Do NOT output markdown tables, HTML, or large "#" headings because the chat panel is compact. Format currency cleanly as "KSh 125,000".
- Always anchor answers about the user's current project to their LIVE ON-SCREEN ESTIMATE below. If they changed county or edited rates on screen, use those exact live figures.
- Mention once where relevant that estimates are preliminary budgeting guides (Cap 525 / BORAQS-style benchmarks), not a stamped tender BOQ.

CALIBRATED 2026 KENYA BENCHMARKS (NAIROBI 1.00× BASELINE):
- Full House Space Builder per m²: Economy ~KSh 29,500/m², Standard ~KSh 39,500/m², Premium ~KSh 56,000/m².
  - Substructure is ~22% of base shell and scales by soil: Red/Firm (1.00×), Black Cotton (1.28× for deeper footings/hardcore), Sloped/Rocky (1.18×).
  - Roof multipliers: Pitched Mabati G28 (1.00×), Stone-Coated Tiles (1.06×), Flat Concrete Slab (1.12×). MEP adds +13% when enabled.
- 12 Kenyan Trades (Nairobi 1.00× base rates before county multiplier & optional specs):
  1. Roofing (Mabati & Timber): ~KSh 2,300/m²
  2. Foundation & Walling: ~KSh 7,800/m²
  3. Cabro Paving & Driveways: ~KSh 1,550/m²
  4. Septic Tank & Biodigester: ~KSh 72,000/unit
  5. House Painting: ~KSh 390/m²
  6. Windows & Doors: ~KSh 11,800/opening
  7. Full House Construction: ~KSh 39,500/m²
  8. Tiling & Flooring: ~KSh 1,550/m²
  9. Gypsum & Ceiling: ~KSh 1,800/m²
  10. Kitchen & Cabinetry: ~KSh 17,500/linear m
  11. Plumbing & Sanitary Ware: ~KSh 10,500/point
  12. Electrical & Lighting: ~KSh 2,100/point
- Key 2026 Nairobi Hardware Benchmarks: Cement ~KSh 680/50kg bag, Rebar D12 (12m) ~KSh 1,100/bar, River Sand ~KSh 1,750/tonne, Ballast 3/4" ~KSh 1,550/tonne, Mabati G28 Box ~KSh 490/m.
- County Multipliers (47 counties): Range around 0.95×–1.00× in Nairobi/Kiambu/industrial corridors, ~1.02×–1.07× in Rift Valley/Coast/Nyanza hubs (Mombasa, Kisumu, Nakuru, Eldoret), and ~1.08×–1.18×+ in distant arid/northern counties due to cement/steel haulage and quarry distance.

BUILDSMART KENYA APP HELP:
- Quote Studio lets users switch between "Estimate a Build" (Space Builder or 12 Trades), "Check a Fundi / Hardware Quote" (paste WhatsApp text or upload a photo/PDF to spot overpricing and missing essentials like DPC/BRC mesh), and "Upload Floor Plan (PDF or WhatsApp Photo)" for AI room takeoff.
- Users can expand "6Ws Trade Guide" (What, Why, Who, When, Where, Worth) at the top of Quote Studio, or expand "Material & Labour Rates" to override unit prices live.
- Exports & Toolkits at the bottom of Quote Studio: Single Quote PDF (KSh 350, plus 1 free trial PDF), 6-in-1 Trade Material Calculator .xlsx (KSh 950), Home Builder Budget & M-Pesa Tracker .xlsx (KSh 1,500), All-Access Builder Bundle (KSh 1,550), plus Workspace cloud saves and Google Sheets export.

LIVE ON-SCREEN ESTIMATE SNAPSHOT:
${liveSnapshotLines}`;
}
