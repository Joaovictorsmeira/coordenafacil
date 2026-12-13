import { createRequire } from "node:module";
import type { DocumentSnapshot } from "@coordenafacil/shared";
import PDFDocument from "pdfkit";
import { PNG } from "pngjs";
import QRCode from "qrcode";

const require = createRequire(import.meta.url);
const font = require.resolve(
  "@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-400-normal.woff",
);
// Only image content enters the PDF; text and ancillary PNG metadata are discarded.
export function sanitizeLogo(base64: string | null): string | null {
  if (!base64) return null;
  const input = Buffer.from(base64, "base64");
  if (input.length > 128000 || input.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
    throw new Error("INVALID_LOGO");
  if (
    input.readUInt32BE(16) > 1200 ||
    input.readUInt32BE(20) > 1200 ||
    !input.readUInt32BE(16) ||
    !input.readUInt32BE(20)
  )
    throw new Error("INVALID_LOGO");
  const decoded = PNG.sync.read(input, { checkCRC: true });
  const result = PNG.sync.write(decoded);
  if (result.length > 128000) throw new Error("INVALID_LOGO");
  return result.toString("base64");
}
export async function renderDocument(snapshot: DocumentSnapshot, logo?: Buffer): Promise<Buffer> {
  const qr = await QRCode.toBuffer(snapshot.verificationUrl, {
    width: 160,
    margin: 2,
    errorCorrectionLevel: "M",
  });
  const pdf = new PDFDocument({
    size: "A4",
    margins: { top: 48, left: 54, right: 54, bottom: 60 },
    font,
    info: {
      Title: snapshot.title,
      Author: snapshot.school.name,
      CreationDate: new Date(snapshot.issuedAt),
      ModDate: new Date(snapshot.issuedAt),
    },
  });
  const output = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("error", reject);
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
  });
  try {
    if (logo) {
      pdf.image(logo, 267, 45, { fit: [60, 60] });
      pdf.y = 115;
    }
    pdf.fontSize(17).text(snapshot.school.name, { align: "center" });
    if (snapshot.school.header) pdf.fontSize(11).text(snapshot.school.header, { align: "center" });
    pdf.moveDown().fontSize(16).text(snapshot.title, { align: "center" });
    pdf
      .moveTo(54, pdf.y + 12)
      .lineTo(541, pdf.y + 12)
      .strokeColor("#9bada3")
      .stroke();
    pdf
      .moveDown(2)
      .fontSize(12)
      .fillColor("#151515")
      .text(snapshot.body, { align: "justify", lineGap: 5 });
    pdf.moveDown().text(`${snapshot.school.city}, ${snapshot.dateText}.`, { align: "right" });
    if (pdf.y > 545) pdf.addPage();
    pdf.moveDown(3).text("________________________________________________", { align: "center" });
    pdf.text(snapshot.school.directionName, { align: "center" });
    pdf.fontSize(10).text("Direção / responsável pela emissão", { align: "center" });
    if (snapshot.kind === "occurrence_report") {
      pdf.moveDown(2).text("________________________________________________", { align: "center" });
      pdf.text("Responsável pelo aluno / participante", { align: "center" });
    }
    if (pdf.y > 630) pdf.addPage();
    const y = Math.max(pdf.y + 20, 650);
    pdf.image(qr, 54, y, { width: 82 });
    pdf
      .fontSize(9)
      .text(
        `Confira a autenticidade:\n${snapshot.verificationUrl}\nCódigo: ${snapshot.code}`,
        145,
        y + 8,
        { width: 395 },
      );
    if (snapshot.demo) {
      pdf
        .fontSize(8)
        .fillColor("#435b51")
        .text("Exemplar de teste · Dados fictícios · Sem validade escolar", 54, y + 88, {
          width: 487,
          align: "center",
        });
    }
    if (snapshot.kind === "occurrence_report") {
      pdf
        .fontSize(8)
        .fillColor("#435b51")
        .text("MODELO PROVISÓRIO — sujeito à validação da escola", 54, y + 102, {
          width: 487,
          align: "center",
        });
    }
    pdf.end();
  } catch (error) {
    pdf.destroy(error instanceof Error ? error : new Error("PDF_FAILED"));
  }
  return output;
}
