/**
 * BuildSmart Kenya — Google Apps Script Webhook (Code.gs)
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 * 4. Ensure WEBHOOK_SECRET matches BRAND_CONFIG.appsScriptWebhookSecret in src/config/brand.ts.
 */

var WEBHOOK_SECRET = 'bsk_live_2026_kenya_sec_9f4a2c8e';

function sanitizeCell_(val) {
  if (val === null || val === undefined) return '';
  var s = String(val).trim();
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    // 1. Verify shared secret token before processing anything
    if (!data || data.secret !== WEBHOOK_SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized: invalid webhook secret' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // 2. Open target sheet ("Leads" tab if present, otherwise active sheet)
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Leads') || ss.getActiveSheet();

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        'Timestamp',
        'QuoteNumber',
        'Trade',
        'Name',
        'Phone',
        'Email',
        'County',
        'Project',
        'BusinessName',
        'Partner',
        'MaterialsKsh',
        'LabourKsh',
        'GrandTotalKsh',
        'Status',
        'WhiteLabel',
        'FinancingMode',
        'RawPayload',
      ]);
    }

    sheet.appendRow([
      new Date().toISOString(),
      sanitizeCell_(data.quoteNumber || data.id || ''),
      sanitizeCell_(data.trade || data.tradeName || ''),
      sanitizeCell_(data.name || data.customerName || ''),
      sanitizeCell_(data.phone || data.customerPhone || ''),
      sanitizeCell_(data.email || data.customerEmail || ''),
      sanitizeCell_(data.county || data.regionName || ''),
      sanitizeCell_(data.project || data.projectNotes || ''),
      sanitizeCell_(data.businessName || data.brandName || data.studioName || ''),
      sanitizeCell_(data.partner || ''),
      Number(data.materialsTotal || 0),
      Number(data.labourTotal || 0),
      Number(data.grandTotal || 0),
      sanitizeCell_(data.status || 'New'),
      Boolean(data.whiteLabel),
      sanitizeCell_(data.financingMode || ''),
      JSON.stringify(data),
    ]);

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  var action = e && e.parameter ? e.parameter.action : '';

  if (action === 'rates') {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var ratesSheet = ss.getSheetByName('Rates');
    var rates = {};

    if (ratesSheet) {
      var rows = ratesSheet.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        var key = String(rows[i][0] || '').trim();
        var val = Number(rows[i][1]);
        if (key && !isNaN(val)) {
          rates[key] = val;
        }
      }
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, rates: rates })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, service: 'BuildSmart Kenya Webhook' })
  ).setMimeType(ContentService.MimeType.JSON);
}
