import { calculate4PhaseCashflow, type PhaseCashflowItem } from '../data/buildUpgrades';
import {
  BENCHMARKS,
  FINISH_TIER_MAP,
  ROOF_MAP,
  SOIL_MAP,
  type EstimateInput,
  type EstimateOutput,
} from '../data/kenyaCatalog';
import type { FundiQuoteAuditSummary } from '../data/quoteCheckerCatalog';

export interface GoogleSheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
}

export interface SheetExportOverrides {
  phases?: PhaseCashflowItem[];
  substructureKsh?: number;
  superstructureKsh?: number;
  mepKsh?: number;
  materialsKsh?: number;
  labourKsh?: number;
}

function buildSheetBatches(
  input: EstimateInput,
  estimate: EstimateOutput,
  sheetTitles: { summary: string; stages: string; materials: string },
  overrides?: SheetExportOverrides
) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const soilLabel = SOIL_MAP[input.soilCode].label;
  const roofLabel = ROOF_MAP[input.roofType].label;
  const finishLabel = FINISH_TIER_MAP[input.finishTier].label;

  const summaryRows: (string | number)[][] = [
    ['BuildSmart Kenya — 2026 Construction Cost Estimate'],
    ['Preliminary Estimate (Cap 525 / BORAQS) — Not a Stamped BOQ'],
    ['Generated Date', dateStr],
    ['Scope / Mode', estimate.tradeName],
    ['County', `${estimate.county.name} (${estimate.county.multiplier.toFixed(2)}x)`],
    ['County Freight Note', estimate.county.note],
    [estimate.isSpaceBuilder ? 'Estimated Size' : 'Estimated Quantity', estimate.areaLabel],
    ...(estimate.isSpaceBuilder
      ? [
          [
            'Layout',
            `${input.bedrooms} Bedroom(s), ${input.bathrooms} Bathroom(s), ${input.livingSize} living/kitchen`,
          ],
          ['Ground / Soil Condition', soilLabel],
          ['Roof Specification', roofLabel],
          ['Finish Tier', finishLabel],
          ['MEP Allowance', input.includeMep ? '13% Included (7% Plumbing / 6% Electrical)' : 'Excluded'],
        ]
      : estimate.appliedSpecLabels.length > 0
      ? [['Applied Optional Specs', estimate.appliedSpecLabels.join(' · ')]]
      : [['Applied Optional Specs', 'Standard 2026 Kenya Trade Benchmarks']]),
    [''],
    ['Cost Breakdown Component', 'Amount (KSh)'],
  ];

  const breakdownStartRow = summaryRows.length + 1;
  if (estimate.isSpaceBuilder) {
    const subAmt = overrides?.substructureKsh ?? estimate.substructureKsh;
    const superAmt = overrides?.superstructureKsh ?? estimate.superstructureKsh;
    const mepAmt = !input.includeMep ? 0 : (overrides?.mepKsh ?? estimate.mepKsh);
    summaryRows.push(
      ['Substructure (Soil & County Adjusted)', subAmt],
      ['Superstructure & Finishes', superAmt],
      [
        input.includeMep
          ? 'Plumbing & Electrical (13% MEP)'
          : 'Plumbing & Electrical (Excluded)',
        mepAmt,
      ]
    );
  } else {
    summaryRows.push(
      ['Estimated Materials', overrides?.materialsKsh ?? estimate.materialsKsh],
      ['Estimated Fundi Labour', overrides?.labourKsh ?? estimate.labourKsh]
    );
  }
  const breakdownEndRow = summaryRows.length;
  summaryRows.push(['ESTIMATED GRAND TOTAL', `=SUM(B${breakdownStartRow}:B${breakdownEndRow})`]);

  const phases = overrides?.phases ?? calculate4PhaseCashflow(input, estimate);
  const stageRows: (string | number)[][] = [
    ['BuildSmart Kenya — 4-Phase Kenyan Build Cashflow & M-Pesa Tracker'],
    ['Build Phase', 'Share %', 'Budgeted (KSh)', 'Actual M-Pesa Spend', 'Remaining Balance', 'Typical Scope'],
    ...phases.map((p, idx) => {
      const r = idx + 3;
      return [
        p.label,
        p.sharePct / 100,
        p.amountKsh,
        0,
        `=C${r}-D${r}`,
        p.scopeHint,
      ];
    }),
    ['TOTAL BUILD BUDGET', '=SUM(B3:B6)', '=SUM(C3:C6)', '=SUM(D3:D6)', '=SUM(E3:E6)', ''],
  ];

  const materialRows: (string | number)[][] = [
    [`2026 Kenya Material Benchmarks — ${estimate.county.name} (${estimate.county.multiplier.toFixed(2)}x)`],
    ['Material', 'Baseline Rate (KSh)', 'County Multiplier', 'Adjusted County Rate (KSh)', 'Unit'],
    ...BENCHMARKS.map((b, idx) => {
      const r = idx + 3;
      return [b.name, b.base, estimate.county.multiplier, `=ROUND(B${r}*C${r},0)`, b.unit];
    }),
  ];

  return [
    { range: `'${sheetTitles.summary}'!A1`, values: summaryRows },
    { range: `'${sheetTitles.stages}'!A1`, values: stageRows },
    { range: `'${sheetTitles.materials}'!A1`, values: materialRows },
  ];
}

export async function exportEstimateToGoogleSheet(params: {
  accessToken: string;
  input: EstimateInput;
  estimate: EstimateOutput;
  existingSpreadsheetId?: string;
  overrides?: SheetExportOverrides;
}): Promise<GoogleSheetExportResult> {
  const { accessToken, input, estimate, existingSpreadsheetId, overrides } = params;
  const sheetTitle = `BuildSmart Kenya — ${estimate.county.name} (${estimate.areaLabel})`;

  if (existingSpreadsheetId) {
    const metaResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        existingSpreadsheetId
      )}?fields=properties.title,spreadsheetUrl,sheets.properties.title`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!metaResp.ok) {
      const errJson = await metaResp.json().catch(() => ({}));
      throw new Error(
        (errJson as { error?: { message?: string } }).error?.message ||
          'Could not access the existing Google Sheet. Try exporting as a new sheet.'
      );
    }

    const meta = (await metaResp.json()) as {
      spreadsheetUrl?: string;
      properties?: { title?: string };
      sheets?: { properties?: { title?: string } }[];
    };

    const existingTabs = (meta.sheets || [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t));

    const tabNames = {
      summary: existingTabs[0] || 'Quote Summary',
      stages: existingTabs[1] || existingTabs[0] || 'Quote Summary',
      materials: existingTabs[2] || existingTabs[0] || 'Quote Summary',
    };

    const dataBatches =
      existingTabs.length >= 3
        ? buildSheetBatches(input, estimate, tabNames, overrides)
        : [buildSheetBatches(input, estimate, tabNames, overrides)[0]];

    const updateResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        existingSpreadsheetId
      )}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: dataBatches,
        }),
      }
    );

    if (!updateResp.ok) {
      const errJson = await updateResp.json().catch(() => ({}));
      throw new Error(
        (errJson as { error?: { message?: string } }).error?.message ||
          'Failed to update Google Sheet values.'
      );
    }

    return {
      spreadsheetId: existingSpreadsheetId,
      spreadsheetUrl:
        meta.spreadsheetUrl ||
        `https://docs.google.com/spreadsheets/d/${existingSpreadsheetId}/edit`,
      title: meta.properties?.title || sheetTitle,
    };
  }

  const tabNames = {
    summary: 'Quote Summary',
    stages: '4-Phase Cashflow',
    materials: 'Material Benchmarks',
  };

  const createResp = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: sheetTitle },
      sheets: [
        { properties: { title: tabNames.summary } },
        { properties: { title: tabNames.stages } },
        { properties: { title: tabNames.materials } },
      ],
    }),
  });

  if (!createResp.ok) {
    const errJson = await createResp.json().catch(() => ({}));
    throw new Error(
      (errJson as { error?: { message?: string } }).error?.message ||
        'Could not create Google Sheet. Re-sign in to grant Google Sheets permission.'
    );
  }

  const created = (await createResp.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
  };

  const writeResp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: buildSheetBatches(input, estimate, tabNames, overrides),
      }),
    }
  );

  if (!writeResp.ok) {
    const errJson = await writeResp.json().catch(() => ({}));
    throw new Error(
      (errJson as { error?: { message?: string } }).error?.message ||
        'Created spreadsheet, but populating cells failed.'
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: sheetTitle,
  };
}

export async function exportFundiAuditToGoogleSheet(params: {
  accessToken: string;
  audit: FundiQuoteAuditSummary;
}): Promise<GoogleSheetExportResult> {
  const { accessToken, audit } = params;
  const sheetTitle = `BuildSmart Quote Audit — ${audit.countyName} (${new Date()
    .toISOString()
    .slice(0, 10)})`;

  const createResp = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: sheetTitle },
      sheets: [
        { properties: { title: 'Quote Audit' } },
        { properties: { title: 'Missing Essentials' } },
      ],
    }),
  });

  if (!createResp.ok) {
    const errJson = await createResp.json().catch(() => ({}));
    throw new Error(
      (errJson as { error?: { message?: string } }).error?.message ||
        'Could not create Google Sheet.'
    );
  }

  const created = (await createResp.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
  };

  const auditRows: (string | number)[][] = [
    ['BuildSmart Kenya — Fundi & Hardware Quote Audit'],
    ['Preliminary Cap 525 / BORAQS Guidance — Not a Formal QS Audit'],
    ['County', `${audit.countyName} (${audit.countyMultiplier.toFixed(2)}x)`],
    ['Context', audit.detectedContext],
    ['Total Quoted (KSh)', audit.totalQuotedKsh],
    ['Potential Overcharge Flagged (KSh)', audit.totalOverchargeKsh],
    [''],
    [
      'Item',
      'Qty',
      'Unit',
      'Quoted Unit Price (KSh)',
      'Quoted Total (KSh)',
      '2026 County Benchmark (KSh)',
      'Status',
      'Notes',
    ],
    ...audit.checkedItems.map((it) => [
      it.itemName,
      it.quantity,
      it.unit,
      it.quotedUnitPriceKsh,
      it.quotedTotalKsh,
      it.benchmarkUnitPriceKsh ?? 'N/A',
      it.status,
      it.guidanceNote,
    ]),
  ];

  const missingRows: (string | number)[][] = [
    ['Missing Essentials Checklist (Commonly Omitted in Informal Kenyan Quotes)'],
    ...audit.missingEssentials.map((m, idx) => [idx + 1, m]),
  ];

  const writeResp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'Quote Audit'!A1`, values: auditRows },
          { range: `'Missing Essentials'!A1`, values: missingRows },
        ],
      }),
    }
  );

  if (!writeResp.ok) {
    const errJson = await writeResp.json().catch(() => ({}));
    throw new Error(
      (errJson as { error?: { message?: string } }).error?.message ||
        'Created audit spreadsheet, but populating cells failed.'
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: sheetTitle,
  };
}
