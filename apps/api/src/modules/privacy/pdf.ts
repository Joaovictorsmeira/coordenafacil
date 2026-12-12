import { createRequire } from "node:module";
import PDFDocument from "pdfkit";

const require = createRequire(import.meta.url);
const font = require.resolve(
  "@fontsource/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-400-normal.woff",
);
export function privateDataPdf(
  data: unknown,
  attachments: { id: string; mime: string; bytes: Buffer }[],
) {
  const pdf = new PDFDocument({ size: "A4", margin: 48, font, info: { Title: "Dados do aluno" } });
  const result = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  pdf.fontSize(17).text("Exportação de dados do aluno");
  pdf
    .moveDown()
    .fontSize(10)
    .text(
      "Documento privado. Confira o destinatário antes de entregar. Anexos constam como arquivos incorporados ao PDF e na exportação JSON.",
    );
  pdf
    .moveDown()
    .fontSize(9)
    .text(JSON.stringify(data, null, 2));
  for (const attachment of attachments)
    pdf.file(attachment.bytes, {
      name: `anexo-${attachment.id}.${attachment.mime === "application/pdf" ? "pdf" : "jpg"}`,
    });
  pdf.end();
  return result;
}
