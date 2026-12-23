const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_SIDE = 1920;
const OPTIMIZE_ABOVE_BYTES = 1024 * 1024;
const IMAGE_EXTENSION = /\.(jpe?g|png|webp|heic|heif)$/i;

export const IMAGE_UPLOAD_ACCEPT = ".jpg,.jpeg,.png,.webp,.heic,.heif";
export const SALON_GALLERY_LIMIT = 5;

export function validateImageUpload(file: File): string | null {
  if (file.size === 0) return "فایل تصویر خالی است.";
  if (!IMAGE_EXTENSION.test(file.name)) {
    return "فرمت تصویر باید JPEG، PNG، WebP یا HEIC/HEIF باشد.";
  }
  return null;
}

export async function prepareImageUpload(file: File): Promise<File> {
  const invalid = validateImageUpload(file);
  if (invalid) throw new Error(invalid);
  if (file.size <= OPTIMIZE_ABOVE_BYTES) return file;

  let bitmap: ImageBitmap | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let prepared = file;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (context) {
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const mimeType = /\.(jpe?g|hei[cf])$/i.test(file.name)
        ? "image/jpeg"
        : "image/webp";
      const output = canvas;
      const blob = await new Promise<Blob | null>((resolve) =>
        output.toBlob(resolve, mimeType, 0.92),
      );
      if (blob?.type === mimeType && blob.size > 0 && blob.size < file.size) {
        const extension = mimeType === "image/jpeg" ? ".jpg" : ".webp";
        prepared = new File([blob], file.name.replace(IMAGE_EXTENSION, extension), {
          type: mimeType,
        });
      }
    }
  } catch {
    // Browsers without support for this image can send the original for server decoding.
  } finally {
    bitmap?.close();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  if (prepared.size > MAX_UPLOAD_BYTES) {
    throw new Error("مرورگر نتوانست تصویر را برای ارسال سبک کند. لطفاً آن را در قالب JPEG یا WebP ذخیره کنید و دوباره انتخاب کنید.");
  }
  return prepared;
}
