/** What the slip reader sends back. Every field is optional: slips vary a lot. */
export interface SlipReading {
  sport?: string;
  description?: string;
  oddsAmerican?: number;
  /** "YYYY-MM-DD" in ET */
  gameDate?: string;
  /** "HH:MM" in ET */
  gameTime?: string;
  /** schedule = matched to a real game; slip = read off the picture; none = nothing to go on */
  timeSource: 'schedule' | 'slip' | 'none';
  /** "Jets at Bills" when the game was matched */
  game?: string;
}

const MAX_WIDTH = 1200;
const MAX_HEIGHT = 4000;

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not open that file'));
    reader.readAsDataURL(file);
  });

/**
 * Shrink a screenshot to a JPEG data URL small enough to upload and keep.
 *
 * Loads the picture from a data URL on purpose. The site's security policy
 * doesn't allow blob: images, and the old blob: version failed silently, so
 * no screenshot was ever saved.
 */
export async function prepareSlipImage(file: File): Promise<string> {
  const source = await readAsDataUrl(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Can't read that file. Upload a PNG or JPG screenshot"));
    img.src = source;
  });

  const scale = Math.min(1, MAX_WIDTH / img.width, MAX_HEIGHT / img.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not open that file');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const image = canvas.toDataURL('image/jpeg', 0.82);
  // Very busy pictures can still be large; the server refuses anything over 2MB.
  return image.length < 1_900_000 ? image : canvas.toDataURL('image/jpeg', 0.5);
}

/** Send a prepared screenshot to the reader. */
export async function readSlip(image: string): Promise<SlipReading> {
  const res = await fetch('/api/ai/parse-bet-slip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: image.split(',')[1], mediaType: 'image/jpeg' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not read the slip');
  return data as SlipReading;
}
