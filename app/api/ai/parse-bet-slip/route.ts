import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getCurrentUser } from '@/lib/auth/session';
import { rateLimit, createRateLimitResponse } from '@/lib/security/rate-limit';
import { fixScannedGameYear, formatDateET, formatTimeET, dateET, todayET } from '@/lib/utils/format';
import { MANUAL_SPORTS } from '@/lib/constants/sports';
import { getSchedule, isWeeklySport, matchGame } from '@/lib/betting/schedule';
import { HARD_MAX_ODDS, MIN_ODDS } from '@/lib/utils/odds';
import type { SlipReading } from '@/lib/betting/scan-slip';
import { handleError } from '@/lib/security/error-handler';

const client = new Anthropic();

const VALID_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
type ValidMediaType = (typeof VALID_MEDIA_TYPES)[number];

// Keep the prompt as a module-level constant so it's easy to iterate on.
const PARSE_PROMPT = `You are reading a sports betting slip image. Extract the single most relevant bet and return ONLY a JSON object — no markdown, no explanation.

Required fields:
{
  "sport": ${MANUAL_SPORTS.map((s) => `"${s}"`).join(' | ')} | "Soccer" | or another short sport name,
  "description": "concise bet description, max 150 chars",
  "oddsAmerican": 150,
  "teams": ["Buffalo Bills", "New York Jets"],
  "gameDate": "YYYY-MM-DD",
  "gameTime": "HH:MM"
}

Field rules:

sport:
  - Detect from context (team names, player names, race track, etc.)
  - Use "Horse Racing" for any racing bet slip

description:
  - For player props: "Player Name Stat Over/Under Line" — e.g. "Cole Caufield First Goalscorer"
  - For team bets: "Team A vs Team B — spread/total/moneyline"
  - For horse racing: "Horse Name to Win/Place/Show, Race N at Track"
  - For parlays: pick the single highest-odds leg and note "(parlay leg)" at the end

oddsAmerican:
  - Must be a POSITIVE integer, 100 or higher. Long shots can be very high (e.g. +25000): read every digit
  - If shown as positive American (e.g. +1200) → use 1200
  - If shown as negative American (e.g. -110) → find the underdog/other side's odds, or return null
  - If shown as decimal (e.g. 2.50) → convert: (decimal - 1) × 100 → 150; if result < 100 return null
  - If multiple odds shown → pick the highest (most favorable to the bettor)
  - If no valid positive odds found → omit the field

teams:
  - The two teams (or two fighters or players) in the game this bet is on, as full official names
  - Expand abbreviations and nicknames: "BUF" or "Bills" becomes "Buffalo Bills"
  - Only use teams the slip shows. If it shows one, return one. If it shows none, omit the field. Never work a team out from a player's name

gameDate:
  - The date shown on the slip for this game, as "YYYY-MM-DD"
  - Today is {{TODAY}} (ET). "Today", "Tonight", "Tomorrow" and weekday names count from that date
  - Slips usually show no year: use the year that puts the game nearest to today
  - Use the game's date, not the date the bet was placed. If only a placed date is shown, omit the field

gameTime:
  - The start time shown on the slip, in 24-hour "HH:MM", exactly as printed
  - If no start time is visible, omit the field. Do not guess

Omit any field you cannot determine with reasonable confidence.`;

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Rate-limit: 10 parses per 15 min per user (Anthropic calls cost money)
    const rl = rateLimit(`parse-slip-${user.id}`, 10);
    if (!rl.success) return createRateLimitResponse('Too many bet slip scans. Try again in 15 minutes.');

    const { imageBase64, mediaType } = (await req.json()) as {
      imageBase64?: string;
      mediaType?: string;
    };

    if (!imageBase64) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }

    const resolvedType: ValidMediaType = VALID_MEDIA_TYPES.includes(mediaType as ValidMediaType)
      ? (mediaType as ValidMediaType)
      : 'image/jpeg';

    const message = await client.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 400,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: resolvedType, data: imageBase64 },
            },
            { type: 'text', text: PARSE_PROMPT.replace('{{TODAY}}', todayET()) },
          ],
        },
      ],
    });

    const rawText = message.content[0]?.type === 'text' ? message.content[0].text.trim() : '';

    // Strip markdown code fences if the model wraps the JSON anyway
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { error: 'Could not read the bet slip. Fill in the details below' },
        { status: 422 }
      );
    }

    // Sanitise fields before returning
    const result: SlipReading = { timeSource: 'none' };
    if (typeof parsed.sport === 'string') result.sport = parsed.sport.slice(0, 50);
    if (typeof parsed.description === 'string') result.description = parsed.description.slice(0, 200);
    if (typeof parsed.oddsAmerican === 'number' && parsed.oddsAmerican >= MIN_ODDS && parsed.oddsAmerican <= HARD_MAX_ODDS) {
      result.oddsAmerican = Math.round(parsed.oddsAmerican);
    }
    const teams = Array.isArray(parsed.teams)
      ? parsed.teams.filter((t): t is string => typeof t === 'string' && t.trim() !== '').slice(0, 2)
      : [];
    const slipTime =
      typeof parsed.gameTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(parsed.gameTime) ? parsed.gameTime : null;
    // The model still guesses old years sometimes; keep month and day, fix the year.
    const slipDate =
      typeof parsed.gameDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.gameDate)
        ? fixScannedGameYear(`${parsed.gameDate}T12:00`).slice(0, 10)
        : null;

    // Slips print times in the player's own time zone, or not at all. The real
    // schedule beats anything read off a picture.
    const game =
      result.sport && teams.length > 0
        ? matchGame(await getSchedule(result.sport), teams, slipDate, slipTime, {
            weekly: isWeeklySport(result.sport),
          })
        : null;

    if (game) {
      // The feed lists kickoffs a minute or so late (1:01 for a 1:00 game).
      const FIVE_MIN = 5 * 60_000;
      const start = new Date(Math.floor(Date.parse(game.start) / FIVE_MIN) * FIVE_MIN);
      result.timeSource = 'schedule';
      result.gameDate = dateET(start);
      result.gameTime = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/New_York',
      }).format(start);
      result.game = `${game.away} at ${game.home}, ${formatDateET(start, { weekday: 'short', month: 'short', day: 'numeric' })}, ${formatTimeET(start)} ET`;
    } else {
      if (slipDate) result.gameDate = slipDate;
      if (slipTime) result.gameTime = slipTime;
      if (slipDate || slipTime) result.timeSource = 'slip';
    }

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.error('Parse Bet Slip:', error.status, error.message);
      return NextResponse.json(
        { error: "The slip reader isn't working right now. Fill in the details below" },
        { status: 502 }
      );
    }
    return handleError(error, 'Parse Bet Slip');
  }
}
