export interface MentionPart {
  text: string;
  /** Set when this part tags a player. */
  player?: string;
}

/** Characters a username can have, so "@Tim" isn't found inside "@Timothy". */
const NAME = /[a-zA-Z0-9_-]/;

/** Split a message into plain text and @player tags. */
export function splitMentions(text: string, players: string[]): MentionPart[] {
  const longestFirst = [...players].sort((a, b) => b.length - a.length);
  const parts: MentionPart[] = [];
  let plain = '';
  for (let i = 0; i < text.length; ) {
    const player =
      text[i] === '@' && !(i > 0 && NAME.test(text[i - 1]!))
        ? longestFirst.find((p) => {
            const end = i + 1 + p.length;
            return text.slice(i + 1, end).toLowerCase() === p.toLowerCase() && !(end < text.length && /[a-zA-Z0-9_]/.test(text[end]!));
          })
        : undefined;
    if (player) {
      if (plain) parts.push({ text: plain });
      plain = '';
      parts.push({ text: text.slice(i, i + 1 + player.length), player });
      i += 1 + player.length;
    } else {
      plain += text[i++];
    }
  }
  if (plain) parts.push({ text: plain });
  return parts;
}

/** The unfinished tag right before the cursor ("@ger"), if there is one. */
export function openMention(text: string, cursor: number): { from: number; query: string } | null {
  const m = /(?:^|[^a-zA-Z0-9_-])@([a-zA-Z0-9_-]*)$/.exec(text.slice(0, cursor));
  return m ? { from: cursor - m[1]!.length - 1, query: m[1]!.toLowerCase() } : null;
}
