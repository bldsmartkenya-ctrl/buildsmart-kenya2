import ExcelJS from 'exceljs';

function triggerWorkbookDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function styleHeaderRow(row: ExcelJS.Row, bgArgb = 'FF0F172A', fgArgb = 'FFFFFFFF') {
  row.font = { bold: true, color: { argb: fgArgb }, size: 11 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 24;
}

function applyKshFormat(cell: ExcelJS.Cell) {
  cell.numFmt = '"KSh "#,##0';
}

export async function downloadTradeMaterialCalculatorXlsx(): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BuildSmart Kenya';
  wb.created = new Date();

  // Tab 1: Roofing
  const roof = wb.addWorksheet('1. Roofing');
  roof.columns = [
    { width: 34 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 20 },
  ];
  roof.addRow(['BuildSmart Kenya — 1. Roofing Material Calculator', '', '', '', '']);
  roof.mergeCells('A1:E1');
  styleHeaderRow(roof.getRow(1), 'FFD97706', 'FFFFFFFF');

  roof.addRow(['Input Parameter', 'Value', 'Unit', 'Notes', '']);
  styleHeaderRow(roof.getRow(2));
  roof.addRow(['Building Length', 12, 'm', 'External length + overhang', '']);
  roof.addRow(['Building Width', 9, 'm', 'External width + overhang', '']);
  roof.addRow(['Roof Pitch Multiplier', 1.22, 'factor', 'Standard 25° pitched roof', '']);
  roof.addRow(['Mabati Effective Width', 0.76, 'm', 'Gauge 28 Box Profile', '']);

  roof.addRow([]);
  const roofOutHdr = roof.addRow(['Material Item', 'Quantity', 'Unit', 'Unit Rate (KSh)', 'Total (KSh)']);
  styleHeaderRow(roofOutHdr);

  roof.addRow(['Total Roof Slope Area', { formula: 'B3*B4*B5' }, 'm²', 0, 0]);
  roof.addRow(['Mabati Sheets (G28 3m)', { formula: 'ROUNDUP(B9/(B6*3),0)' }, 'sheets', 1740, { formula: 'B10*D10' }]);
  roof.addRow(['Ridge Caps (2m)', { formula: 'ROUNDUP(B3/1.8,0)' }, 'pcs', 850, { formula: 'B11*D11' }]);
  roof.addRow(['Cypress Timber 4x2 Trusses', { formula: 'ROUNDUP(B9*2.6,0)' }, 'ft', 85, { formula: 'B12*D12' }]);
  roof.addRow(['Cypress Timber 3x2 Purlins', { formula: 'ROUNDUP(B9*2.2,0)' }, 'ft', 65, { formula: 'B13*D13' }]);
  roof.addRow(['Roofing Nails & Washers', { formula: 'ROUNDUP(B10/8,0)' }, 'kg', 380, { formula: 'B14*D14' }]);
  const roofTotalRow = roof.addRow(['Estimated Roofing Total', '', '', '', { formula: 'SUM(E10:E14)' }]);
  roofTotalRow.font = { bold: true };
  for (let r = 10; r <= 15; r++) {
    applyKshFormat(roof.getCell(`D${r}`));
    applyKshFormat(roof.getCell(`E${r}`));
  }

  // Tab 2: Foundation & Walling
  const wall = wb.addWorksheet('2. Foundation & Walling');
  wall.columns = [{ width: 34 }, { width: 16 }, { width: 14 }, { width: 18 }, { width: 20 }];
  wall.addRow(['BuildSmart Kenya — 2. Foundation & Walling Calculator', '', '', '', '']);
  wall.mergeCells('A1:E1');
  styleHeaderRow(wall.getRow(1), 'FFD97706', 'FFFFFFFF');
  wall.addRow(['Input Parameter', 'Value', 'Unit', 'Notes', '']);
  styleHeaderRow(wall.getRow(2));
  wall.addRow(['Total Wall Length (Perimeter + Partitions)', 68, 'm', 'Linear meters', '']);
  wall.addRow(['Wall Height', 3.0, 'm', 'Floor to ring beam', '']);
  wall.addRow(['Doors & Windows Deduction', 22, 'm²', 'Openings area', '']);
  wall.addRow([]);
  const wallHdr = wall.addRow(['Material Item', 'Quantity', 'Unit', 'Unit Rate (KSh)', 'Total (KSh)']);
  styleHeaderRow(wallHdr);
  wall.addRow(['Net Wall Area', { formula: 'MAX(1,(B3*B4)-B5)' }, 'm²', 0, 0]);
  wall.addRow(['Machine-Cut Stones (6x9)', { formula: 'ROUNDUP(B8*13.5,0)' }, 'pcs', 68, { formula: 'B9*D9' }]);
  wall.addRow(['Portland Cement (50kg Bags)', { formula: 'ROUNDUP(B8*0.85,0)' }, 'bags', 760, { formula: 'B10*D10' }]);
  wall.addRow(['Clean River Sand', { formula: 'ROUNDUP(B8*0.18,1)' }, 'tonnes', 2050, { formula: 'B11*D11' }]);
  wall.addRow(['Graded Ballast 3/4"', { formula: 'ROUNDUP(B8*0.22,1)' }, 'tonnes', 1800, { formula: 'B12*D12' }]);
  wall.addRow(['Deformed Rebar D12 (12m)', { formula: 'ROUNDUP(B3*0.45,0)' }, 'bars', 1290, { formula: 'B13*D13' }]);
  const wallTotal = wall.addRow(['Estimated Walling Total', '', '', '', { formula: 'SUM(E9:E13)' }]);
  wallTotal.font = { bold: true };
  for (let r = 9; r <= 14; r++) {
    applyKshFormat(wall.getCell(`D${r}`));
    applyKshFormat(wall.getCell(`E${r}`));
  }

  // Tab 3: Cabro & Driveways
  const cabro = wb.addWorksheet('3. Cabro & Driveways');
  cabro.columns = [{ width: 34 }, { width: 16 }, { width: 14 }, { width: 18 }, { width: 20 }];
  cabro.addRow(['BuildSmart Kenya — 3. Cabro Paving & Driveway Calculator', '', '', '', '']);
  cabro.mergeCells('A1:E1');
  styleHeaderRow(cabro.getRow(1), 'FFD97706', 'FFFFFFFF');
  cabro.addRow(['Input Parameter', 'Value', 'Unit', 'Notes', '']);
  styleHeaderRow(cabro.getRow(2));
  cabro.addRow(['Paved Driveway Area', 85, 'm²', '60mm / 80mm heavy duty', '']);
  cabro.addRow(['Perimeter Edge Kerbs', 34, 'm', 'Standard concrete kerbs', '']);
  cabro.addRow([]);
  styleHeaderRow(cabro.addRow(['Material Item', 'Quantity', 'Unit', 'Unit Rate (KSh)', 'Total (KSh)']));
  cabro.addRow(['Cabro Pavers (incl. 5% cuts)', { formula: 'ROUNDUP(B3*1.05,0)' }, 'm²', 1150, { formula: 'B7*D7' }]);
  cabro.addRow(['Quarry Dust Bedding', { formula: 'ROUNDUP(B3*0.11,1)' }, 'tonnes', 1650, { formula: 'B8*D8' }]);
  cabro.addRow(['Hardcore Base Fill', { formula: 'ROUNDUP(B3*0.25,1)' }, 'tonnes', 1450, { formula: 'B9*D9' }]);
  cabro.addRow(['Precast Road Kerbs', { formula: 'ROUNDUP(B4,0)' }, 'pcs', 480, { formula: 'B10*D10' }]);
  const cabroTotal = cabro.addRow(['Estimated Cabro Total', '', '', '', { formula: 'SUM(E7:E10)' }]);
  cabroTotal.font = { bold: true };
  for (let r = 7; r <= 11; r++) {
    applyKshFormat(cabro.getCell(`D${r}`));
    applyKshFormat(cabro.getCell(`E${r}`));
  }

  // Tab 4: Painting
  const paint = wb.addWorksheet('4. Painting');
  paint.columns = [{ width: 34 }, { width: 16 }, { width: 14 }, { width: 18 }, { width: 20 }];
  paint.addRow(['BuildSmart Kenya — 4. House Painting Calculator', '', '', '', '']);
  paint.mergeCells('A1:E1');
  styleHeaderRow(paint.getRow(1), 'FFD97706', 'FFFFFFFF');
  paint.addRow(['Input Parameter', 'Value', 'Unit', 'Notes', '']);
  styleHeaderRow(paint.getRow(2));
  paint.addRow(['Total Wall Area (Int + Ext)', 320, 'm²', '2 finish coats', '']);
  paint.addRow([]);
  styleHeaderRow(paint.addRow(['Material Item', 'Quantity', 'Unit', 'Unit Rate (KSh)', 'Total (KSh)']));
  paint.addRow(['Undercoat Primer (20L)', { formula: 'ROUNDUP(B3/140,0)' }, 'tins', 7800, { formula: 'B6*D6' }]);
  paint.addRow(['Crown Silk / Weatherguard (20L)', { formula: 'ROUNDUP((B3*2)/160,0)' }, 'tins', 14500, { formula: 'B7*D7' }]);
  paint.addRow(['Wall Skim Coat / Filler (25kg)', { formula: 'ROUNDUP(B3/28,0)' }, 'bags', 1650, { formula: 'B8*D8' }]);
  const paintTotal = paint.addRow(['Estimated Painting Total', '', '', '', { formula: 'SUM(E6:E8)' }]);
  paintTotal.font = { bold: true };
  for (let r = 6; r <= 9; r++) {
    applyKshFormat(paint.getCell(`D${r}`));
    applyKshFormat(paint.getCell(`E${r}`));
  }

  // Tab 5: Tiling
  const tile = wb.addWorksheet('5. Tiling');
  tile.columns = [{ width: 34 }, { width: 16 }, { width: 14 }, { width: 18 }, { width: 20 }];
  tile.addRow(['BuildSmart Kenya — 5. Tiling & Flooring Calculator', '', '', '', '']);
  tile.mergeCells('A1:E1');
  styleHeaderRow(tile.getRow(1), 'FFD97706', 'FFFFFFFF');
  tile.addRow(['Input Parameter', 'Value', 'Unit', 'Notes', '']);
  styleHeaderRow(tile.getRow(2));
  tile.addRow(['Floor & Wet Wall Area', 110, 'm²', 'Includes 10% wastage', '']);
  tile.addRow(['Coverage per Box', 1.44, 'm²/box', 'Standard 60x60cm porcelain', '']);
  tile.addRow([]);
  styleHeaderRow(tile.addRow(['Material Item', 'Quantity', 'Unit', 'Unit Rate (KSh)', 'Total (KSh)']));
  tile.addRow(['Porcelain / Ceramic Tile Boxes', { formula: 'ROUNDUP((B3*1.1)/B4,0)' }, 'boxes', 2150, { formula: 'B7*D7' }]);
  tile.addRow(['Tile Adhesive (20kg Bags)', { formula: 'ROUNDUP(B3/4.5,0)' }, 'bags', 720, { formula: 'B8*D8' }]);
  tile.addRow(['Tile Grout (5kg Packs)', { formula: 'ROUNDUP(B3/18,0)' }, 'packs', 450, { formula: 'B9*D9' }]);
  const tileTotal = tile.addRow(['Estimated Tiling Total', '', '', '', { formula: 'SUM(E7:E9)' }]);
  tileTotal.font = { bold: true };
  for (let r = 7; r <= 10; r++) {
    applyKshFormat(tile.getCell(`D${r}`));
    applyKshFormat(tile.getCell(`E${r}`));
  }

  // Tab 6: Gypsum Ceiling
  const gypsum = wb.addWorksheet('6. Gypsum Ceiling');
  gypsum.columns = [{ width: 34 }, { width: 16 }, { width: 14 }, { width: 18 }, { width: 20 }];
  gypsum.addRow(['BuildSmart Kenya — 6. Gypsum Ceiling Calculator', '', '', '', '']);
  gypsum.mergeCells('A1:E1');
  styleHeaderRow(gypsum.getRow(1), 'FFD97706', 'FFFFFFFF');
  gypsum.addRow(['Input Parameter', 'Value', 'Unit', 'Notes', '']);
  styleHeaderRow(gypsum.getRow(2));
  gypsum.addRow(['Ceiling Area', 110, 'm²', 'Standard 1.2m x 2.4m board', '']);
  gypsum.addRow([]);
  styleHeaderRow(gypsum.addRow(['Material Item', 'Quantity', 'Unit', 'Unit Rate (KSh)', 'Total (KSh)']));
  gypsum.addRow(['Gypsum Boards (9mm)', { formula: 'ROUNDUP((B3*1.08)/2.88,0)' }, 'boards', 950, { formula: 'B6*D6' }]);
  gypsum.addRow(['Galvanized Studs & Channels', { formula: 'ROUNDUP(B3*1.15,0)' }, 'lengths', 420, { formula: 'B7*D7' }]);
  gypsum.addRow(['Gypsum Filler & Tape', { formula: 'ROUNDUP(B3/25,0)' }, 'sets', 1450, { formula: 'B8*D8' }]);
  const gypTotal = gypsum.addRow(['Estimated Gypsum Total', '', '', '', { formula: 'SUM(E6:E8)' }]);
  gypTotal.font = { bold: true };
  for (let r = 6; r <= 9; r++) {
    applyKshFormat(gypsum.getCell(`D${r}`));
    applyKshFormat(gypsum.getCell(`E${r}`));
  }

  const buffer = await wb.xlsx.writeBuffer();
  triggerWorkbookDownload(buffer as ArrayBuffer, 'BuildSmart-Kenya-6-in-1-Trade-Calculator.xlsx');
}

export async function downloadHomeBuilderTrackerXlsx(
  initialBudgetKsh = 5952000
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BuildSmart Kenya';
  wb.created = new Date();

  const dash = wb.addWorksheet('1. Dashboard Summary');
  const ledger = wb.addWorksheet('2. M-Pesa & Till Ledger');
  const stages = wb.addWorksheet('3. Stage Budgets');
  const deliveries = wb.addWorksheet('4. Material Deliveries');
  const diaspora = wb.addWorksheet('5. Diaspora Remittance Log');

  // Tab 1: Dashboard Summary
  dash.columns = [{ width: 34 }, { width: 22 }, { width: 28 }];
  dash.addRow(['BuildSmart Kenya — 2026 Home Builder & M-Pesa Tracker', '', '']);
  dash.mergeCells('A1:C1');
  styleHeaderRow(dash.getRow(1), 'FF0F172A', 'FFFFFFFF');
  dash.addRow(['Metric', 'Amount / Value', 'Notes']);
  styleHeaderRow(dash.getRow(2), 'FFD97706', 'FFFFFFFF');
  dash.addRow(['Total Approved Build Budget', { formula: "SUM('3. Stage Budgets'!C4:C8)" }, 'Linked to Stage Budgets']);
  dash.addRow(['Total M-Pesa & Till Spend', { formula: "SUM('2. M-Pesa & Till Ledger'!F4:F30)" }, 'Linked to M-Pesa Ledger']);
  dash.addRow(['Remaining Budget Balance', { formula: 'B3-B4' }, 'Positive = Under budget']);
  dash.addRow(['Budget Utilized (%)', { formula: 'IF(B3>0,B4/B3,0)' }, 'Percentage spent']);
  dash.addRow(['Diaspora Funds Received (KSh)', { formula: "SUM('5. Diaspora Remittance Log'!E4:E20)" }, 'Linked to FX Log']);
  applyKshFormat(dash.getCell('B3'));
  applyKshFormat(dash.getCell('B4'));
  applyKshFormat(dash.getCell('B5'));
  dash.getCell('B6').numFmt = '0.0%';
  applyKshFormat(dash.getCell('B7'));

  // Tab 2: M-Pesa & Till Ledger
  ledger.columns = [
    { width: 14 },
    { width: 18 },
    { width: 26 },
    { width: 20 },
    { width: 18 },
    { width: 18 },
  ];
  ledger.addRow(['M-Pesa & Hardware Till Payment Ledger', '', '', '', '', '']);
  ledger.mergeCells('A1:F1');
  styleHeaderRow(ledger.getRow(1), 'FF0F172A', 'FFFFFFFF');
  ledger.addRow([]);
  styleHeaderRow(
    ledger.addRow(['Date', 'M-Pesa Ref', 'Payee / Fundi / Store', 'Build Stage', 'Category', 'Amount (KSh)'])
  );
  ledger.addRow(['2026-12-01', 'SLK8492ABC', 'Ndarugo Quarry Ltd', 'Substructure', 'Materials', 148000]);
  ledger.addRow(['2026-12-03', 'SLK9104XYZ', 'Kamau Foundation Crew', 'Substructure', 'Fundi Labour', 64000]);
  ledger.addRow(['2026-12-04', 'SLK9312QWE', 'Athi River Cement Depot', 'Walling', 'Materials', 114000]);
  for (let r = 4; r <= 6; r++) applyKshFormat(ledger.getCell(`F${r}`));

  // Tab 3: Stage Budgets
  stages.columns = [{ width: 28 }, { width: 14 }, { width: 20 }, { width: 20 }, { width: 20 }];
  stages.addRow(['Construction Stage Budgets vs. Actuals', '', '', '', '']);
  stages.mergeCells('A1:E1');
  styleHeaderRow(stages.getRow(1), 'FF0F172A', 'FFFFFFFF');
  stages.addRow([]);
  styleHeaderRow(stages.addRow(['Build Stage', 'Share %', 'Budgeted (KSh)', 'Actual Spend', 'Remaining']));
  const stageRows: [string, number][] = [
    ['Substructure', 0.22],
    ['Walling', 0.28],
    ['Roofing', 0.16],
    ['MEP (Plumbing & Elec)', 0.13],
    ['Finishes', 0.21],
  ];
  stageRows.forEach(([stageName, share], idx) => {
    const r = idx + 4;
    stages.addRow([
      stageName,
      share,
      Math.round(initialBudgetKsh * share),
      { formula: `SUMIF('2. M-Pesa & Till Ledger'!D4:D30,A${r},'2. M-Pesa & Till Ledger'!F4:F30)` },
      { formula: `C${r}-D${r}` },
    ]);
    stages.getCell(`B${r}`).numFmt = '0%';
    applyKshFormat(stages.getCell(`C${r}`));
    applyKshFormat(stages.getCell(`D${r}`));
    applyKshFormat(stages.getCell(`E${r}`));
  });

  // Tab 4: Material Deliveries
  deliveries.columns = [{ width: 28 }, { width: 14 }, { width: 16 }, { width: 16 }, { width: 16 }];
  deliveries.addRow(['Site Material Delivery Log', '', '', '', '']);
  deliveries.mergeCells('A1:E1');
  styleHeaderRow(deliveries.getRow(1), 'FF0F172A', 'FFFFFFFF');
  deliveries.addRow([]);
  styleHeaderRow(deliveries.addRow(['Material', 'Unit', 'BOQ Target', 'Delivered', 'Balance']));
  deliveries.addRow(['Cement 32.5N / 42.5N', 'bags', 320, 150, { formula: 'C4-D4' }]);
  deliveries.addRow(['Machine-Cut Stones 6x9', 'pcs', 2400, 1200, { formula: 'C5-D5' }]);
  deliveries.addRow(['Clean River Sand', 'tonnes', 42, 18, { formula: 'C6-D6' }]);
  deliveries.addRow(['Deformed Steel Rebar D12', 'bars', 95, 45, { formula: 'C7-D7' }]);

  // Tab 5: Diaspora Remittance Log
  diaspora.columns = [{ width: 16 }, { width: 14 }, { width: 18 }, { width: 16 }, { width: 22 }];
  diaspora.addRow(['Diaspora Remittance & FX Tracker', '', '', '', '']);
  diaspora.mergeCells('A1:E1');
  styleHeaderRow(diaspora.getRow(1), 'FF0F172A', 'FFFFFFFF');
  diaspora.addRow([]);
  styleHeaderRow(diaspora.addRow(['Date', 'Currency', 'Foreign Amount', 'FX Rate', 'Received (KSh)']));
  diaspora.addRow(['2026-12-01', 'USD', 2500, 129.5, { formula: 'C4*D4' }]);
  applyKshFormat(diaspora.getCell('E4'));

  const buffer = await wb.xlsx.writeBuffer();
  triggerWorkbookDownload(buffer as ArrayBuffer, 'BuildSmart-Kenya-2026-Budget-MPesa-Tracker.xlsx');
}
