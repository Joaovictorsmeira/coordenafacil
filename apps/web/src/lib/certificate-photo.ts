import { certificateFileLimit } from "@coordenafacil/shared";
import { HttpError } from "./http.ts";

export type CertificatePhoto = {
  contentBase64: string;
  preview: string | null;
  image: Blob | null;
};
async function base64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new HttpError("INVALID_FILE"));
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.readAsDataURL(blob);
  });
}
export async function prepareCertificatePhoto(
  file: Blob,
  rotate = false,
): Promise<CertificatePhoto> {
  if (file.size > certificateFileLimit) throw new HttpError("FILE_TOO_LARGE");
  if (file.type === "application/pdf")
    return { contentBase64: await base64(file), preview: null, image: null };
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new HttpError("INVALID_FILE");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new HttpError("INVALID_FILE");
  }
  try {
    if (bitmap.width * bitmap.height > 20000000) throw new HttpError("FILE_TOO_LARGE");
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * ratio),
      height = Math.round(bitmap.height * ratio),
      canvas = document.createElement("canvas");
    canvas.width = rotate ? height : width;
    canvas.height = rotate ? width : height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new HttpError("INVALID_FILE");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (rotate) {
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    const image = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new HttpError("INVALID_FILE"))),
        "image/jpeg",
        0.8,
      ),
    );
    if (image.size > certificateFileLimit) throw new HttpError("FILE_TOO_LARGE");
    return { image, contentBase64: await base64(image), preview: URL.createObjectURL(image) };
  } finally {
    bitmap.close();
  }
}
export function certificateEndDate(start: string, daysToAdd: number) {
  const date = new Date(`${start}T12:00:00Z`);
  if (!Number.isFinite(date.getTime())) return start;
  date.setUTCDate(date.getUTCDate() + daysToAdd);
  return date.toISOString().slice(0, 10);
}
