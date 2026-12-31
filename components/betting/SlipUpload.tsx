'use client';

import { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { prepareSlipImage, readSlip, type SlipReading } from '@/lib/betting/scan-slip';
import { cn } from '@/lib/utils/cn';

interface SlipUploadProps {
  /** The screenshot to save with the pick, or null when it was cleared. */
  onImage: (image: string | null) => void;
  /** Called with whatever could be read off the slip. */
  onRead: (reading: SlipReading) => void;
}

type Note = { tone: 'good' | 'check' | 'bad'; text: string };

function noteFor(reading: SlipReading): Note {
  if (reading.timeSource === 'schedule') {
    return { tone: 'good', text: `Start time set from the schedule: ${reading.game}` };
  }
  if (reading.timeSource === 'slip' && reading.gameTime) {
    return { tone: 'check', text: "Couldn't find this game on the schedule. Check the date and time below" };
  }
  return { tone: 'check', text: "The slip doesn't show a start time. Add it below" };
}

/** Upload a slip screenshot: fills in the pick and keeps the picture as proof. */
export function SlipUpload({ onImage, onRead }: SlipUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  const handleFile = async (file: File) => {
    setReading(true);
    setNote(null);
    setSaved(false);
    onImage(null);
    try {
      // Keep the picture even if the reader fails: it is the proof of the pick.
      const image = await prepareSlipImage(file);
      onImage(image);
      setSaved(true);
      const result = await readSlip(image);
      onRead(result);
      setNote(noteFor(result));
    } catch (err) {
      setNote({ tone: 'bad', text: err instanceof Error ? err.message : 'Could not read the slip' });
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Slip screenshot"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={reading}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong text-sm text-soft transition-colors hover:border-line-hover hover:bg-raised disabled:opacity-50"
      >
        {reading ? (
          <>
            <Loader2 size={15} className="animate-spin" /> Reading slip
          </>
        ) : (
          <>
            <Camera size={15} strokeWidth={1.5} /> {saved ? 'Change screenshot' : 'Fill from a slip screenshot'}
          </>
        )}
      </button>
      <div aria-live="polite">
        {note && (
          <p
            className={cn(
              'mt-2 text-sm',
              note.tone === 'good' ? 'text-win' : note.tone === 'check' ? 'text-brass' : 'text-loss'
            )}
          >
            {note.text}
          </p>
        )}
        {saved && <p className="mt-1 text-sm text-dim">Screenshot will be saved with your pick</p>}
      </div>
    </div>
  );
}
