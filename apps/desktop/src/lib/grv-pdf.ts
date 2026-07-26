import type { GrvDto } from "@yabil/contracts";
import { jsPDF } from "jspdf";

const PAGE_WIDTH = 210;
const PAGE_MARGIN = 10;
const ROW_HEIGHT = 7;
const LINES_PER_PAGE = 20;

export interface GrvPdfInput {
  companyName: string;
  grv: PrintableGrv;
  supplierCode: string | null;
}

type PrintableGrv = {
  grvNumber: string;
  note: string | null;
  receivedAt: string;
  status: "posted" | "voided";
  subtotalExcl: number;
  supplierName: string;
  supplierReference: string;
  totalIncl: number;
  vatAmount: number;
  lines: Array<Pick<GrvDto["lines"][number], "id" | "quantity" | "skuDescription" | "stockCode" | "unitCostExcl" | "unitCostIncl" | "vatAmount">>;
};

export function createGrvPdfBlob(input: GrvPdfInput): Blob {
  const document = new jsPDF({ format: "a4", unit: "mm" });
  const pages = chunk(input.grv.lines, LINES_PER_PAGE);

  pages.forEach((lines, pageIndex) => {
    if (pageIndex > 0) document.addPage();
    drawPage(document, input, lines, pageIndex + 1, pages.length, pageIndex === pages.length - 1);
  });

  return document.output("blob");
}

export function downloadGrvPdf(input: GrvPdfInput): void {
  const url = URL.createObjectURL(createGrvPdfBlob(input));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${input.grv.grvNumber}.pdf`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function drawPage(document: jsPDF, input: GrvPdfInput, lines: PrintableGrv["lines"], pageNumber: number, pageCount: number, isFinalPage: boolean) {
  const { grv } = input;
  const supplierLabel = [input.supplierCode, grv.supplierName].filter(Boolean).join(" - ");
  document.setTextColor(0, 0, 0);
  document.setFont("helvetica", "bold");
  document.setFontSize(18);
  document.text(fitText(document, input.companyName.toUpperCase(), 180), 105, 15, { align: "center" });
  document.setFont("helvetica", "normal");
  document.setFontSize(8);
  document.text("Co Reg No:", 50, 22);
  document.text("VAT Reg No:", 145, 22);
  document.setLineWidth(0.55);
  document.line(PAGE_MARGIN, 29, PAGE_WIDTH - PAGE_MARGIN, 29);

  document.setFont("helvetica", "bold");
  document.setFontSize(16);
  document.text("TAX - Goods Received", 105, 40, { align: "center" });
  document.setFontSize(11);
  document.text("ORIGINAL", 105, 46, { align: "center" });
  if (grv.status === "voided") {
    document.setTextColor(180, 25, 25);
    document.setFontSize(13);
    document.text("VOIDED", 190, 40, { align: "right" });
    document.setTextColor(0, 0, 0);
  }

  drawPanel(document, 10, 49, 88, 33, "SUPPLIER", [supplierLabel || "-", "VAT REG NO:"]);
  drawPanel(document, 111, 49, 89, 33, "DELIVER TO", [input.companyName, "Main warehouse"]);
  drawBarcode(document, grv.grvNumber, 202, 49, 19, 33);

  const metadataY = 86;
  const metadata: Array<[string, string]> = [["Supplier Ref", grv.supplierReference], ["Received Date", formatDate(grv.receivedAt)], ["Doc No", grv.grvNumber], ["Page", `${pageNumber} of ${pageCount}`]];
  const metadataWidths = [52, 42, 48, 38];
  let metadataX = PAGE_MARGIN;
  metadata.forEach(([label, value], index) => {
    const width = metadataWidths[index]!;
    document.setFillColor(190, 190, 190);
    document.rect(metadataX, metadataY, width, 7, "F");
    document.rect(metadataX, metadataY, width, 15);
    document.setFont("helvetica", "bold");
    document.setFontSize(8);
    document.text(label, metadataX + 1.5, metadataY + 4.7);
    document.setFont("helvetica", "normal");
    document.text(fitText(document, value, width - 3), metadataX + 1.5, metadataY + 11.8);
    metadataX += width;
  });

  const tableY = 105;
  const tableBottom = isFinalPage ? 250 : 278;
  const columns = [10, 20, 50, 116, 128, 145, 160, 180, 200];
  document.setFillColor(190, 190, 190);
  document.rect(10, tableY, 190, 7, "F");
  document.rect(10, tableY, 190, tableBottom - tableY);
  document.setFont("helvetica", "bold");
  document.setFontSize(8);
  ["LN", "Stock Code", "Description", "Qty", "Cost Excl", "VAT", "Price Incl", "Amount Excl"].forEach((heading, index) => {
    const x = columns[index]! + 1.2;
    const width = columns[index + 1]! - columns[index]! - 2.4;
    document.text(fitText(document, heading, width), x, tableY + 4.7);
  });
  document.setFont("helvetica", "normal");
  lines.forEach((line, index) => {
    const y = tableY + 12 + index * ROW_HEIGHT;
    const values = [String((pageNumber - 1) * LINES_PER_PAGE + index + 1), line.stockCode, line.skuDescription, formatQuantity(line.quantity), formatMoney(line.unitCostExcl), formatMoney(line.vatAmount), formatMoney(line.unitCostIncl), formatMoney(line.quantity * line.unitCostExcl)];
    values.forEach((value, columnIndex) => {
      const x = columns[columnIndex]! + 1.2;
      const width = columns[columnIndex + 1]! - columns[columnIndex]! - 2.4;
      const alignment = columnIndex >= 3 ? "right" : "left";
      document.text(fitText(document, value, width), alignment === "right" ? x + width : x, y, { align: alignment });
    });
  });
  if (isFinalPage) drawFinalTotals(document, grv, tableBottom + 5);
  document.setLineWidth(0.35);
  document.line(10, 292, 76, 292);
  document.setFont("helvetica", "bold");
  document.setFontSize(7);
  document.text("Yabil", 105, 295, { align: "center" });
}

function drawPanel(document: jsPDF, x: number, y: number, width: number, height: number, label: string, values: string[]) {
  document.rect(x, y, width, height);
  document.setFont("helvetica", "bold");
  document.setFontSize(10);
  document.text(label, x + 3, y + 5);
  document.setFontSize(9);
  values.forEach((value, index) => document.text(fitText(document, value, width - 6), x + 3, y + 12 + index * 7));
}

function drawBarcode(document: jsPDF, value: string, x: number, y: number, width: number, height: number) {
  const bars = Array.from(value).flatMap((character) => character.charCodeAt(0).toString(2).padStart(8, "0").split(""));
  const barWidth = width / bars.length;
  document.setFillColor(0, 0, 0);
  bars.forEach((bar, index) => { if (bar === "1") document.rect(x + index * barWidth, y, Math.max(barWidth * 0.7, 0.2), height, "F"); });
}

function drawFinalTotals(document: jsPDF, grv: PrintableGrv, y: number) {
  const totalsX = 135;
  const totalQuantity = grv.lines.reduce((sum, line) => sum + line.quantity, 0);
  const rows: Array<[string, string, boolean]> = [["Discount", "0.00", false], ["Sub Total", formatMoney(grv.subtotalExcl), false], ["VAT Total", formatMoney(grv.vatAmount), false], ["TOTAL", formatMoney(grv.totalIncl), true]];
  rows.forEach(([label, value, emphasized], index) => {
    const rowY = y + index * 7;
    if (emphasized) { document.setFillColor(190, 190, 190); document.rect(totalsX, rowY, 65, 7, "F"); }
    document.rect(totalsX, rowY, 65, 7);
    document.line(totalsX + 28, rowY, totalsX + 28, rowY + 7);
    document.setFont("helvetica", "bold");
    document.setFontSize(9);
    document.text(label, totalsX + 1.5, rowY + 4.7);
    document.text(value, totalsX + 63.5, rowY + 4.7, { align: "right" });
  });
  document.setFillColor(190, 190, 190);
  document.rect(80, y + 28, 50, 7, "F");
  document.rect(80, y + 28, 50, 7);
  document.line(108, y + 28, 108, y + 35);
  document.setFont("helvetica", "bold");
  document.text("Total Quantity", 81.5, y + 32.7);
  document.text(formatQuantity(totalQuantity), 128.5, y + 32.7, { align: "right" });
  if (grv.note) {
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.text("Note:", 10, y + 5);
    document.text(document.splitTextToSize(grv.note, 110), 10, y + 11);
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let index = 0; index < items.length; index += size) pages.push(items.slice(index, index + size));
  return pages.length ? pages : [[]];
}

function fitText(document: jsPDF, value: string, width: number): string {
  const ellipsis = "...";
  if (document.getTextWidth(value) <= width) return value;
  let result = value;
  while (result.length > 0 && document.getTextWidth(`${result}${ellipsis}`) > width) result = result.slice(0, -1);
  return `${result}${ellipsis}`;
}

function formatDate(value: string): string { return new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(new Date(value)); }
function formatMoney(value: number): string { return value.toFixed(2); }
function formatQuantity(value: number): string { return Number.isInteger(value) ? String(value) : value.toFixed(2); }
