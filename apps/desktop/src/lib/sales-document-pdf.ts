import type { InvoiceDto, SalesOrderDto } from "@yabil/contracts";
import { jsPDF } from "jspdf";

import shopToShopQrUrl from "../assets/shop-to-shop-qr.jpg";

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 10;
const ROW_HEIGHT = 6;
const LINES_PER_PAGE = 22;

const COMPANY = {
  address: ["7 HIBUSCUS ROAD", "KWA-DUKUZA (STANGER)"],
  bank: ["Acc Name: YABIL DISTRIBUTORS PTY LTD", "Bank: ABSA BANK", "Acc No: 411 112 7781", "Branch: 632005 (Kwa Dukuza Stanger)"],
  email: "sales@stangersweets.com",
  name: "YABIL DISTRIBUTORS PTY LTD",
  salesOrderPhone: "032 940 4542",
  invoicePhone: "032 940 4543",
  station: "YABIL",
  vatNumber: "4940303953",
  warehouseCode: "01"
} as const;

type SalesDocument = SalesOrderDto | InvoiceDto;
type PrintableDocument = SalesDocument & {
  customerContactName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  customerTerms: string | null;
  discountExcl: number;
  preparedBy: string;
  salesRepresentative: string;
  station: string;
  totalBoxes: number;
  totalWeightKg: number;
  warehouseCode: string;
  lines: Array<SalesDocument["lines"][number] & { boxCount: number; uom: string; weightKg: number }>;
};
// Contract defaults make older persisted print fields optional at the client boundary.
// normalizeDocument restores their printable values before generating the PDF.
type PdfOptionalField = "customerContactName" | "customerEmail" | "customerPhone" | "customerTerms" | "discountExcl" | "preparedBy" | "salesRepresentative" | "station" | "totalBoxes" | "totalWeightKg" | "warehouseCode";
type PdfLineInput = Omit<SalesDocument["lines"][number], "boxCount" | "uom" | "weightKg"> & { boxCount?: number | undefined; uom?: string | undefined; weightKg?: number | undefined; };
type PdfInput<T> = Omit<T, PdfOptionalField | "lines"> & { [Key in PdfOptionalField]?: PrintableDocument[Key] | undefined; } & { lines: PdfLineInput[]; };
type SalesOrderPdfInput = PdfInput<SalesOrderDto>;
type InvoicePdfInput = PdfInput<InvoiceDto>;

export async function createSalesOrderPdfBlob(order: SalesOrderPdfInput): Promise<Blob> {
  return createDocumentPdf(normalizeDocument(order as unknown as SalesDocument), "sales-order");
}

export async function createInvoicePdfBlob(invoice: InvoicePdfInput): Promise<Blob> {
  return createDocumentPdf(normalizeDocument(invoice as unknown as SalesDocument), "invoice");
}

export async function downloadSalesOrderPdf(order: SalesOrderPdfInput): Promise<void> {
  downloadBlob(await createSalesOrderPdfBlob(order), order.salesOrderNumber);
}

export async function downloadInvoicePdf(invoice: InvoicePdfInput): Promise<void> {
  downloadBlob(await createInvoicePdfBlob(invoice), invoice.invoiceNumber);
}

async function createDocumentPdf(document: PrintableDocument, type: "invoice" | "sales-order"): Promise<Blob> {
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const pages = chunk(document.lines, LINES_PER_PAGE);
  const qrDataUrl = await loadDataUrl(shopToShopQrUrl);

  pages.forEach((lines, index) => {
    if (index > 0) pdf.addPage();
    drawPage(pdf, document, lines, type, index + 1, pages.length, index === pages.length - 1, qrDataUrl);
  });

  return pdf.output("blob");
}

function drawPage(
  pdf: jsPDF,
  document: PrintableDocument,
  lines: PrintableDocument["lines"],
  type: "invoice" | "sales-order",
  pageNumber: number,
  pageCount: number,
  isFinalPage: boolean,
  qrDataUrl: string
) {
  drawCompanyHeader(pdf, type, pageNumber, pageCount);
  const headerBottom = type === "invoice"
    ? drawInvoiceDetails(pdf, document as PrintableDocument & InvoiceDto)
    : drawSalesOrderDetails(pdf, document as PrintableDocument & SalesOrderDto, pageNumber, pageCount);
  // Keep the final-page totals and signature area clear of the banking footer.
  const tableBottom = isFinalPage ? 210 : 274;
  drawLinesTable(pdf, document, lines, type, headerBottom + 4, tableBottom, pageNumber);
  if (isFinalPage) drawTotalsAndFooter(pdf, document, type, tableBottom + 4, qrDataUrl);
}

function drawCompanyHeader(pdf: jsPDF, type: "invoice" | "sales-order", pageNumber: number, pageCount: number) {
  pdf.setTextColor(0, 0, 0);
  pdf.setLineWidth(0.4);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(type === "invoice" ? 16 : 18);
  pdf.text(COMPANY.name, type === "invoice" ? 12 : 105, 16, type === "invoice" ? {} : { align: "center" });
  pdf.setFontSize(9);
  if (type === "invoice") {
    pdf.text([...COMPANY.address], 12, 21);
    pdf.text(`Tel: ${COMPANY.invoicePhone}`, 150, 21);
    pdf.setTextColor(0, 0, 190);
    pdf.text(COMPANY.email, 150, 25);
    pdf.setTextColor(0, 0, 0);
    pdf.text(`Page ${pageNumber} of ${pageCount}`, 198, 8, { align: "right" });
    pdf.setFontSize(15);
    pdf.text("TAX - Invoice", 105, 31, { align: "center" });
    pdf.setFontSize(8);
    pdf.text(`Vat Reg No: ${COMPANY.vatNumber}`, 105, 36, { align: "center" });
    pdf.rect(MARGIN, 7, 190, 32);
    return;
  }

  pdf.text([...COMPANY.address], 105, 22, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.text(`Vat Reg No: ${COMPANY.vatNumber}`, 12, 33);
  pdf.text(`Tel No: ${COMPANY.salesOrderPhone}`, 198, 33, { align: "right" });
  pdf.line(5, 35, 205, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.text("Sales - Order Note", 105, 42, { align: "center" });
  pdf.line(5, 45, 205, 45);
}

function drawSalesOrderDetails(pdf: jsPDF, document: PrintableDocument & SalesOrderDto, pageNumber: number, pageCount: number): number {
  drawPanel(pdf, 10, 51, 94, 46, "Customer Details", [
    `Name: ${document.customerName}`,
    `Acc No: ${document.customerCode}`,
    `Address: ${document.customerBillingAddress ?? "-"}`,
    `Tel: ${document.customerPhone ?? "-"}`,
    `Email: ${document.customerEmail ?? "-"}`
  ]);
  drawPanel(pdf, 106, 51, 94, 46, "Document Details", [
    `Doc No: ${document.salesOrderNumber}`,
    `Date: ${formatDate(document.orderDate)}`,
    `Time: ${formatTime(document.orderDate)}`,
    `Agent: ${document.salesRepresentative}`,
    `Page ${pageNumber} of ${pageCount}`
  ]);
  return 101;
}

function drawInvoiceDetails(pdf: jsPDF, document: PrintableDocument & InvoiceDto): number {
  const invoice = document;
  drawPanel(pdf, 20, 42, 84, 63, "Sold To", [
    document.customerName,
    document.customerBillingAddress ?? "-",
    `Customer VAT: ${document.customerVatNumber ?? "-"}`
  ]);
  drawPanel(pdf, 20, 105, 84, 28, "Deliver To", [document.customerDeliveryAddress ?? "-"]);
  drawPanel(pdf, 106, 42, 94, 91, "Document Details", [
    `Document No: ${invoice.invoiceNumber}`,
    `Document Date: ${formatDate(invoice.issuedAt)}`,
    `Order Date: ${formatDate(document.orderDate)}`,
    `Order No: ${invoice.sourceSalesOrderNumber}`,
    `Your Order No: ${document.customerReference}`,
    `Terms: ${document.customerTerms ?? "-"}`,
    `Warehouse Code: ${document.warehouseCode || COMPANY.warehouseCode}`,
    `Account No: ${document.customerCode}`,
    `Sales Rep Name: ${document.salesRepresentative}`
  ]);
  return 137;
}

function drawLinesTable(pdf: jsPDF, document: PrintableDocument, lines: PrintableDocument["lines"], type: "invoice" | "sales-order", y: number, bottom: number, pageNumber: number) {
  const columns = type === "invoice"
    ? [10, 20, 36, 108, 126, 146, 174, 200]
    : [10, 20, 47, 112, 127, 145, 165, 182, 200];
  const headings = type === "invoice"
    ? ["LN", "Code", "Description", "No boxes", "Quantity", "Unit Price Incl", "Total"]
    : ["LN", "Stock Code", "Description", "Unit", "Quantity", "Price Incl", "Unit Price", "Net Amount"];
  pdf.setLineWidth(0.35);
  pdf.rect(MARGIN, y, 190, bottom - y);
  pdf.setFillColor(235, 235, 235);
  pdf.rect(MARGIN, y, 190, 7, "F");
  columns.slice(1, -1).forEach((x) => pdf.line(x, y, x, bottom));
  pdf.line(MARGIN, y + 7, 200, y + 7);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.4);
  headings.forEach((heading, index) => drawCell(pdf, heading, columns[index]!, columns[index + 1]!, y + 4.6, index > 2));
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  lines.forEach((line, index) => {
    const values = type === "invoice"
      ? [String((pageNumber - 1) * LINES_PER_PAGE + index + 1), line.stockCode, line.skuDescription, formatNumber(line.boxCount), formatNumber(line.quantity), money(line.unitPriceIncl), money(line.quantity * line.unitPriceIncl)]
      : [String((pageNumber - 1) * LINES_PER_PAGE + index + 1), line.stockCode, line.skuDescription, line.uom, formatNumber(line.quantity), money(line.unitPriceIncl), money(line.unitPriceExcl), money(line.quantity * line.unitPriceExcl)];
    values.forEach((value, valueIndex) => drawCell(pdf, value, columns[valueIndex]!, columns[valueIndex + 1]!, y + 12 + index * ROW_HEIGHT, valueIndex > 2));
  });
}

function drawTotalsAndFooter(pdf: jsPDF, document: PrintableDocument, type: "invoice" | "sales-order", y: number, qrDataUrl: string) {
  const totalsX = 130;
  const totals: Array<[string, string]> = [
    ["Discount excl VAT", money(document.discountExcl)],
    ["Sub Total excl VAT", money(document.subtotalExcl)],
    ["VAT", money(document.vatAmount)],
    ["TOTAL incl VAT", money(document.totalIncl)]
  ];
  totals.forEach(([label, value], index) => {
    const rowY = y + index * 7;
    if (index === totals.length - 1) {
      pdf.setFillColor(205, 205, 205);
      pdf.rect(totalsX, rowY, 70, 7, "F");
    }
    pdf.rect(totalsX, rowY, 70, 7);
    pdf.line(totalsX + 40, rowY, totalsX + 40, rowY + 7);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.text(label, totalsX + 2, rowY + 4.7);
    pdf.text(value, 198, rowY + 4.7, { align: "right" });
  });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text(`Total Quantity: ${formatNumber(document.lines.reduce((sum, line) => sum + line.quantity, 0))}`, 12, y + 8);
  pdf.text(`No of Items: ${document.lines.length}`, 12, y + 14);
  pdf.text(`Total Weight: ${formatNumber(document.totalWeightKg)} kg`, 12, y + 20);
  if (type === "invoice") {
    pdf.text("Name:", 12, y + 31);
    pdf.line(30, y + 31, 120, y + 31);
    pdf.text("Signature:", 12, y + 39);
    pdf.line(30, y + 39, 120, y + 39);
  } else {
    pdf.setFontSize(10);
    pdf.text("NOT FOR DESPATCHING", 105, y + 39, { align: "center" });
    pdf.setFontSize(7);
    pdf.text(`Prepared By: ${document.preparedBy}`, 12, y + 46);
    pdf.text(`Station: ${document.station || COMPANY.station}`, 198, y + 46, { align: "right" });
  }
  drawBankingFooter(pdf, qrDataUrl);
}

function drawBankingFooter(pdf: jsPDF, qrDataUrl: string) {
  const y = 265;
  pdf.setLineWidth(0.35);
  pdf.rect(MARGIN, y, 190, 29);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("BANKING DETAILS", 45, y + 5, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  COMPANY.bank.forEach((line, index) => pdf.text(line, 14, y + 10 + index * 4));
  pdf.addImage(qrDataUrl, "JPEG", 123, y + 6, 20, 20);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.text("SHOP TO SHOP", 162, y + 12, { align: "center" });
  pdf.text("YABIL DISTRIBUTORS", 162, y + 16, { align: "center" });
  pdf.text("PTY LTD (RF1ICW)", 162, y + 20, { align: "center" });
}

function drawPanel(pdf: jsPDF, x: number, y: number, width: number, height: number, title: string, values: string[]) {
  pdf.rect(x, y, width, height);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(title, x + width / 2, y + 5, { align: "center" });
  pdf.line(x, y + 7, x + width, y + 7);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  values.forEach((value, index) => {
    const rows = pdf.splitTextToSize(value, width - 4) as string[];
    pdf.text(rows.slice(0, 2), x + 2, y + 12 + index * 7);
  });
}

function drawCell(pdf: jsPDF, value: string, left: number, right: number, y: number, alignRight: boolean) {
  const maxWidth = right - left - 2;
  const output = fitText(pdf, value, maxWidth);
  pdf.text(output, alignRight ? right - 1 : left + 1, y, { align: alignRight ? "right" : "left" });
}

function fitText(pdf: jsPDF, value: string, width: number): string {
  if (pdf.getTextWidth(value) <= width) return value;
  let output = value;
  while (output.length > 0 && pdf.getTextWidth(`${output}...`) > width) output = output.slice(0, -1);
  return `${output}...`;
}

function chunk<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let index = 0; index < items.length; index += size) pages.push(items.slice(index, index + size));
  return pages.length ? pages : [[]];
}

function downloadBlob(blob: Blob, number: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${number}.pdf`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function loadDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function money(value: number): string { return `R ${value.toFixed(2)}`; }
function formatNumber(value: number): string { return Number.isInteger(value) ? String(value) : value.toFixed(2); }
function formatDate(value: string): string { return new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(new Date(value)); }
function formatTime(value: string): string { return new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit" }).format(new Date(value)); }

function normalizeDocument(document: SalesDocument): PrintableDocument {
  return {
    ...document,
    customerContactName: document.customerContactName ?? null,
    customerEmail: document.customerEmail ?? null,
    customerPhone: document.customerPhone ?? null,
    customerTerms: document.customerTerms ?? null,
    discountExcl: document.discountExcl ?? 0,
    preparedBy: document.preparedBy ?? "System",
    salesRepresentative: document.salesRepresentative ?? "Unassigned",
    station: document.station ?? COMPANY.station,
    totalBoxes: document.totalBoxes ?? document.lines.reduce((sum, line) => sum + (line.boxCount ?? line.quantity), 0),
    totalWeightKg: document.totalWeightKg ?? document.lines.reduce((sum, line) => sum + (line.weightKg ?? 0), 0),
    warehouseCode: document.warehouseCode ?? COMPANY.warehouseCode,
    lines: document.lines.map((line) => ({
      ...line,
      boxCount: line.boxCount ?? line.quantity,
      uom: line.uom ?? "ea",
      weightKg: line.weightKg ?? 0
    }))
  } as PrintableDocument;
}
