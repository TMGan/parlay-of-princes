import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { createBonusBet, getAllBonusBets } from '@/lib/db/bonus-bet-queries';
import { handleError, handleValidationError } from '@/lib/security/error-handler';
import { sanitizeString } from '@/lib/security/validation';
import { formatDateET } from '@/lib/utils/format';
import { sendAlert } from '@/lib/services/alerts';

export async function GET() {
  try {
    await requireAdmin();
    const bonusBets = await getAllBonusBets();
    return NextResponse.json(bonusBets);
  } catch (error) {
    return handleError(error, 'Get Bonus Bets');
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const { name, description, sport, availableDate, expiryDate } = body;

    const sanitizedName = sanitizeString(name ?? '', 100);
    const sanitizedDescription = sanitizeString(description ?? '', 500);
    const sanitizedSport = sanitizeString(sport ?? '', 50);

    if (!sanitizedName || !sanitizedDescription || !sanitizedSport || !availableDate || !expiryDate) {
      return handleValidationError('All fields are required');
    }

    const available = new Date(availableDate);
    const expiry = new Date(expiryDate);
    if (isNaN(available.getTime()) || isNaN(expiry.getTime())) {
      return handleValidationError('Invalid date values');
    }
    if (expiry <= available) {
      return handleValidationError('Expiry date must be after available date');
    }

    const bonusBet = await createBonusBet({
      name: sanitizedName,
      description: sanitizedDescription,
      sport: sanitizedSport,
      availableDate: available,
      expiryDate: expiry,
      createdByUserId: admin.id,
    });

    // Awaited so Vercel doesn't stop the function before the alerts are out. The bonus
    // pick is already saved, so a failure here must not look like it wasn't.
    const expiryStr = formatDateET(expiry, { weekday: 'short', month: 'short', day: 'numeric' });
    await sendAlert('bonus', {
      title: `New bonus pick: ${sanitizedName}`,
      body: `${sanitizedSport}. Claim it before ${expiryStr}.`,
      url: '/bonus-bets',
    }).catch((err) => console.error('Bonus pick alert failed:', err));

    return NextResponse.json({ success: true, bonusBet }, { status: 201 });
  } catch (error) {
    return handleError(error, 'Create Bonus Bet');
  }
}
