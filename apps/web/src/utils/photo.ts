const SIZE = 400;
const MAX_INPUT = 15 * 1024 * 1024;

/**
 * Crops a picked image to a centred square, scales it to 400 px and returns a JPEG data URL
 * (typically 30 to 80 KB), small enough to live inside the CV document.
 */
export async function photoFromFile(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type))
    throw new Error("Use a JPEG, PNG or WebP image.");
  if (file.size > MAX_INPUT) throw new Error("That image is over 15 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That image could not be read.");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot resize images.");
  ctx.fillStyle = "#fff"; // transparent PNGs become white, not black
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}
