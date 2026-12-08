import { createHash } from "node:crypto";
import { certificateFileLimit } from "@coordenafacil/shared";
import { PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";
import sharp from "sharp";
import { ApiError } from "../../errors.ts";
import type { StoredMime } from "../../storage/file-storage.ts";

export const fileHash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
export async function normalizeAttachment(
  data: Buffer,
): Promise<{ data: Buffer; mime: StoredMime }> {
  if (!data.length || data.length > certificateFileLimit) throw new ApiError(400, "FILE_TOO_LARGE");
  const jpeg = data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const png = data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  const webp = data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
  const pdf = data.toString("ascii", 0, 5) === "%PDF-";
  try {
    if (jpeg || png || webp) {
      const pipeline = sharp(data, {
        limitInputPixels: 20000000,
        failOn: "warning",
        animated: false,
      });
      const meta = await pipeline.metadata();
      if ((meta.pages ?? 1) !== 1 || !["jpeg", "png", "webp"].includes(meta.format ?? ""))
        throw new Error();
      const image = await pipeline
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 80 })
        .toBuffer();
      if (image.length > certificateFileLimit) throw new ApiError(400, "FILE_TOO_LARGE");
      return { data: image, mime: "image/jpeg" };
    }
    if (pdf) {
      const doc = await PDFDocument.load(data, {
        updateMetadata: false,
        throwOnInvalidObject: true,
      });
      if (doc.isEncrypted || doc.getPageCount() < 1 || doc.getPageCount() > 50) throw new Error();
      // Keep printable content; discard actions, scripts, embedded files and metadata.
      const forbidden = [
        "A",
        "AA",
        "OpenAction",
        "JS",
        "JavaScript",
        "EmbeddedFiles",
        "RichMedia",
        "Launch",
        "Metadata",
        "XFA",
      ];
      for (const [, object] of doc.context.enumerateIndirectObjects())
        if (object instanceof PDFDict)
          for (const name of forbidden) object.delete(PDFName.of(name));
      doc.catalog.delete(PDFName.of("Names"));
      if (doc.context.trailerInfo.Info instanceof PDFRef)
        doc.context.delete(doc.context.trailerInfo.Info);
      delete doc.context.trailerInfo.Info;
      const clean = Buffer.from(await doc.save());
      if (clean.length > certificateFileLimit) throw new ApiError(400, "FILE_TOO_LARGE");
      return { data: clean, mime: "application/pdf" };
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
  }
  throw new ApiError(400, "INVALID_FILE");
}
