/** 把用户选的照片压缩成 data URL，存进本地数据里的 MemoryItem.photo */
export const MAX_PHOTO_SIDE = 1280;
export const PHOTO_JPEG_QUALITY = 0.82;
/** 原图超过这个大小就直接拒绝，避免在手机里解一张几十 MB 的图 */
export const MAX_PHOTO_FILE_BYTES = 15 * 1024 * 1024;

export async function fileToPhotoDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("只能选图片");
  if (file.size > MAX_PHOTO_FILE_BYTES) throw new Error("图片太大了，选一张 15MB 以内的");

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error("这张图片打不开");

    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("这个浏览器不能处理图片");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", PHOTO_JPEG_QUALITY);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("这张图片打不开"));
    image.src = src;
  });
}
