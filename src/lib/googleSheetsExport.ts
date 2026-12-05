import {
  BENCHMARKS,
  FINISH_TIER_MAP,
  ROOF_MAP,
  SOIL_MAP,
  type EstimateInput,
  type EstimateOutput,
} from '../data/kenyaCatalog';

export interface GoogleSheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
}

function buildSheetBatches(
  input: EstimateInput,
  estimate: EstimateOutput,
  sheetTitles: { summary: string; stages: string; materials: string }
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
    ['Estimated Size', estimate.areaLabel],
    ...(estimate.isSpaceBuilder
      ? [
          ['Layout', `${input.bedrooms} Bedroom(s), ${input.bathrooms} Bathroom(s), ${input.livingSize} living/kitchen`],
          ['Ground / Soil Condition', soilLabel],
          ['Roof Specification', roofLabel],
          ['Finish Tier', finishLabel],
          ['MEP Allowance', input.includeMep ? '13% Included (7% Plumbing / 6% Electrical)' : 'Excluded'],
        ]
      : []),
    [''],
    ['Cost Breakdown Component', 'Amount (KSh)'],
    ['Substructure (Soil & County Adjusted)', estimate.substructureKsh],
    ['Superstructure & Finishes', estimate.superstructureKsh],
    ['Plumbing & Electrical (13% MEP)', estimate.mepKsh],
    ['ESTIMATED GRAND TOTAL', '=SUM(B15:B17)'],
  ];

  // Dynamically locate the grand total cell row index in Summary sheet
  const grandTotalRowNumber = summaryRows.length;

  const stageRows: (string | number)[][] = [
    ['BuildSmart Kenya — Construction Stage Budgets & M-Pesa Tracker'],
    ['Stage', 'Share %', 'Budgeted (KSh)', 'Actual M-Pesa Spend', 'Remaining Balance'],
    ['Substructure', 0.22, `='${sheetTitles.summary}'!B${grandTotalRowNumber}*B3`, 0, '=C3-D3'],
    ['Walling', 0.28, `='${sheetTitles.summary}'!B${grandTotalRowNumber}*B4`, 0, '=C4-D4'],
    ['Roofing', 0.16, `='${sheetTitles.summary}'!B${grandTotalRowNumber}*B5`, 0, '=C5-D5'],
    ['MEP (Plumbing & Electrical)', 0.13, `='${sheetTitles.summary}'!B${grandTotalRowNumber}*B6`, 0, '=C6-D6'],
    ['Finishes', 0.21, `='${sheetTitles.summary}'!B${grandTotalRowNumber}*B7`, 0, '=C7-D7'],
    ['TOTAL BUILD BUDGET', '=SUM(B3:B7)', '=SUM(C3:C7)', '=SUM(D3:D7)', '=SUM(E3:E7)'],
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
}): Promise<GoogleSheetExportResult> {
  const { accessToken, input, estimate, existingSpreadsheetId } = params;
  const sheetTitle = `BuildSmart Kenya — ${estimate.county.name} (${estimate.areaLabel})`;

  if (existingSpreadsheetId) {
    // Always fetch spreadsheet metadata first to discover actual tab names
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
        ? buildSheetBatches(input, estimate, tabNames)
        : [buildSheetBatches(input, estimate, tabNames)[0]];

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

  // Create a brand new 3-tab Google Sheet
  const tabNames = {
    summary: 'Quote Summary',
    stages: 'Stage Budgets',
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
        data: buildSheetBatches(input, estimate, tabNames),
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
