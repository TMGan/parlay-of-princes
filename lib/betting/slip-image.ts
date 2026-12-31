/** Largest slip screenshot we store, as a data URL. */
const MAX_IMAGE_CHARS = 2 * 1024 * 1024;

/** Only plain photo formats: never SVG, which can carry scripts. */
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/** The screenshot if it is safe to store, otherwise null. */
export function validSlipImage(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_IMAGE_CHARS) return null;
  return DATA_URL.test(value) ? value : null;
}

export function decodeSlipImage(dataUrl: string): { contentType: string; bytes: Buffer } | null {
  const match = DATA_URL.exec(dataUrl);
  if (!match) return null;
  return { contentType: match[1]!, bytes: Buffer.from(match[2]!, 'base64') };
}
