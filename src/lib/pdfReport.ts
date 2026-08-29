import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { ScanResult } from '../context/LabelGuardContext';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLORS = {
  text: rgb(0.1, 0.1, 0.1),
  muted: rgb(0.45, 0.45, 0.45),
  light: rgb(0.93, 0.93, 0.93),
  teal: rgb(0.08, 0.72, 0.65),
  pass: rgb(0.06, 0.6, 0.36),
  fail: rgb(0.86, 0.16, 0.16),
  review: rgb(0.92, 0.57, 0.05),
  white: rgb(1, 1, 1),
};

function statusColor(status: string) {
  if (status === 'PASS') return COLORS.pass;
  if (status === 'FAIL') return COLORS.fail;
  return COLORS.review;
}

const FIELD_LABELS: Record<string, string> = {
  product_name: 'Product Name',
  manufacturer: 'Manufacturer',
  manufacturer_address: 'Address',
  net_quantity: 'Net Quantity',
  mrp: 'MRP',
  country_of_origin: 'Country of Origin',
  manufacturing_date: 'Manufacturing Date',
  best_before: 'Best Before',
  consumer_care: 'Consumer Care',
  unit_sale_price: 'Unit Sale Price',
};

type Row = { label: string; value: string };

export async function generatePDFReport(result: ScanResult): Promise<Blob> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const passed = result.compliance.checks.filter(c => c.status === 'PASS').length;
  const failed = result.compliance.checks.filter(c => c.status === 'FAIL').length;
  const review = result.compliance.checks.filter(c => c.status === 'REVIEW').length;

  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

  // Header band
  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 90, width: PAGE_WIDTH, height: 90, color: COLORS.teal });
  page.drawText('LabelGuard AI - Compliance Report', {
    x: MARGIN, y: PAGE_HEIGHT - 48, size: 22, font: fontBold, color: COLORS.white,
  });
  page.drawText(
    `Generated: ${new Date(result.timestamp).toLocaleString()}   |   Scan ID: ${result.id}`,
    { x: MARGIN, y: PAGE_HEIGHT - 72, size: 10, font, color: COLORS.white },
  );

  let y = PAGE_HEIGHT - 120;

  // Summary card
  page.drawRectangle({ x: MARGIN, y: y - 64, width: CONTENT_WIDTH, height: 64, color: COLORS.light });
  page.drawText('COMPLIANCE SUMMARY', { x: MARGIN + 12, y: y - 15, size: 11, font: fontBold, color: COLORS.muted });
  page.drawText(`${result.compliance.score}/100`, { x: MARGIN + 12, y: y - 46, size: 22, font: fontBold, color: COLORS.teal });
  page.drawText(`Risk Level: ${result.compliance.risk_level}`, {
    x: MARGIN + 130, y: y - 40, size: 13, font: fontBold,
    color: statusColor(result.compliance.risk_level === 'LOW' ? 'PASS' : result.compliance.risk_level === 'HIGH' ? 'FAIL' : 'REVIEW'),
  });
  page.drawText(`${passed} PASS  |  ${failed} FAIL  |  ${review} REVIEW`, {
    x: MARGIN + 320, y: y - 40, size: 10, font, color: COLORS.muted,
  });
  y -= 96;

  // Product details
  page.drawText('PRODUCT DETAILS', { x: MARGIN, y, size: 13, font: fontBold, color: COLORS.teal });
  y -= 22;
  const productRows: Row[] = Object.entries(result.product)
    .filter(([, v]) => v)
    .map(([key, value]) => ({ label: FIELD_LABELS[key] || key.replace(/_/g, ' '), value: String(value) }));

  for (const row of productRows) {
    if (y < 130) break;
    page.drawText(`${row.label}:`, { x: MARGIN, y, size: 10, font: fontBold, color: COLORS.muted });
    const value = row.value.length > 80 ? row.value.slice(0, 78) + '...' : row.value;
    page.drawText(value, { x: MARGIN + 160, y, size: 10, font, color: COLORS.text });
    y -= 17;
  }
  y -= 16;

  // Compliance checks
  const riskText = result.compliance.checks.length > 0 ? result.compliance.checks.length : 0;
  page.drawText(`COMPLIANCE CHECKS (${passed}/${riskText} passed)`, { x: MARGIN, y, size: 13, font: fontBold, color: COLORS.teal });
  y -= 22;

  for (const check of result.compliance.checks) {
    if (y < 120) break;
    drawCheckRow(page, font, fontBold, check, MARGIN, y);
    y -= 26;
  }
  y -= 16;

  // Disclaimer
  const disclaimerY = Math.max(y, 100);
  page.drawText('DISCLAIMER', { x: MARGIN, y: disclaimerY, size: 11, font: fontBold, color: COLORS.review });
  page.drawText('AI-assisted compliance assessment for educational purposes only.', {
    x: MARGIN, y: disclaimerY - 16, size: 10, font, color: COLORS.muted,
  });
  page.drawText('Final legal determination rests with an authorized officer under the Legal Metrology Act, 2009.', {
    x: MARGIN, y: disclaimerY - 30, size: 10, font, color: COLORS.muted,
  });

  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

function drawCheckRow(
  page: import('pdf-lib').PDFPage,
  font: import('pdf-lib').PDFFont,
  fontBold: import('pdf-lib').PDFFont,
  check: ScanResult['compliance']['checks'][number],
  x: number,
  y: number,
) {
  const color = statusColor(check.status);
  page.drawRectangle({ x, y: y - 4, width: 6, height: 16, color });
  page.drawText(check.status, { x: x + 14, y, size: 10, font: fontBold, color });
  const label = FIELD_LABELS[check.field] || check.field.replace(/_/g, ' ');
  page.drawText(label, { x: x + 70, y, size: 10, font: fontBold, color: COLORS.text });
  const valueText = check.value ? String(check.value) : 'NOT FOUND';
  page.drawText(valueText.length > 60 ? valueText.slice(0, 58) + '...' : valueText, {
    x: x + 250, y, size: 10, font, color: COLORS.muted,
  });
  page.drawText(`${Math.round(check.confidence * 100)}%`, {
    x: x + CONTENT_WIDTH - 34, y, size: 10, font, color: COLORS.muted,
  });
}