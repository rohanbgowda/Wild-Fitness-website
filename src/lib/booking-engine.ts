import type { TrainerScheduleItem } from '../db/schema.ts';

export const KOLKATA_TZ = 'Asia/Kolkata';

export interface KolkataNow {
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
  minutesSinceMidnight: number;
  dayName: string;
}

export function getKolkataNow(): KolkataNow {
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: KOLKATA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dayFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: KOLKATA_TZ,
    weekday: 'long',
  });

  const dateStr = dateFmt.format(now);
  const rawTime = timeFmt.format(now);
  const timeStr = rawTime.startsWith('24:') ? '00:' + rawTime.slice(3) : rawTime;
  const minutesSinceMidnight = timeToMinutes(timeStr);

  return {
    dateStr,
    timeStr,
    minutesSinceMidnight,
    dayName: dayFmt.format(now),
  };
}

export function timeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export interface SlotCandidate {
  startTime: string;
  endTime: string;
  label: string;
  available: boolean;
  remainingCapacity: number;
  maxCapacity: number;
  reason?: string;
}

export interface AvailabilityInput {
  date: string;
  serviceDuration: number;
  openingTime: string;
  closingTime: string;
  slotIntervalMinutes: number;
  maxCapacityPerSlot: number;
  breakStartTime?: string | null;
  breakEndTime?: string | null;
  trainerSchedules?: TrainerScheduleItem[];
  blockedRows: Array<{
    startTime: string | null;
    endTime: string | null;
    reason: string;
  }>;
  existingAppointments: Array<{
    startTime: string;
    endTime: string;
    status: string;
  }>;
}

export function computeAvailableSlots(input: AvailabilityInput): {
  isClosed: boolean;
  closureReason: string | null;
  slots: SlotCandidate[];
} {
  const kolkata = getKolkataNow();
  if (input.date < kolkata.dateStr) {
    return {
      isClosed: true,
      closureReason: 'Past dates cannot be booked.',
      slots: [],
    };
  }

  const fullDayBlock = input.blockedRows.find(
    (b) => !b.startTime || !b.endTime || b.startTime === '' || b.endTime === '',
  );
  if (fullDayBlock) {
    return {
      isClosed: true,
      closureReason: fullDayBlock.reason || 'Gym closed on this date.',
      slots: [],
    };
  }

  const openMin = timeToMinutes(input.openingTime || '05:00');
  const closeMin = timeToMinutes(input.closingTime || '23:00');
  const interval = Math.max(15, Math.min(180, input.slotIntervalMinutes || 60));
  const duration = Math.max(15, Math.min(180, input.serviceDuration || 60));
  const maxCap = Math.max(1, input.maxCapacityPerSlot || 3);

  const hasBreak =
    Boolean(input.breakStartTime) &&
    Boolean(input.breakEndTime) &&
    timeToMinutes(input.breakEndTime!) > timeToMinutes(input.breakStartTime!);
  const breakStart = hasBreak ? timeToMinutes(input.breakStartTime!) : 0;
  const breakEnd = hasBreak ? timeToMinutes(input.breakEndTime!) : 0;

  // If active trainer schedules are configured, check weekday matching
  const activeTrainers = (input.trainerSchedules ?? []).filter((t) => t.isActive);
  const dateObj = new Date(`${input.date}T12:00:00+05:30`);
  const dayWeekday = new Intl.DateTimeFormat('en-US', {
    timeZone: KOLKATA_TZ,
    weekday: 'long',
  }).format(dateObj);

  const activeBookings = input.existingAppointments.filter(
    (a) => a.status === 'pending' || a.status === 'confirmed',
  );

  const slots: SlotCandidate[] = [];

  for (let start = openMin; start + duration <= closeMin; start += interval) {
    const end = start + duration;
    const startTime = minutesToTime(start);
    const endTime = minutesToTime(end);
    const label = `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`;

    // Check past time on today's date (require 30-min lead time)
    if (input.date === kolkata.dateStr && start <= kolkata.minutesSinceMidnight + 15) {
      slots.push({
        startTime,
        endTime,
        label,
        available: false,
        remainingCapacity: 0,
        maxCapacity: maxCap,
        reason: 'Time passed',
      });
      continue;
    }

    // Check break time overlap
    if (hasBreak && intervalsOverlap(start, end, breakStart, breakEnd)) {
      slots.push({
        startTime,
        endTime,
        label,
        available: false,
        remainingCapacity: 0,
        maxCapacity: maxCap,
        reason: 'Break window',
      });
      continue;
    }

    // Check partial blocked slots
    const partialBlock = input.blockedRows.find((b) => {
      if (!b.startTime || !b.endTime) return false;
      return intervalsOverlap(start, end, timeToMinutes(b.startTime), timeToMinutes(b.endTime));
    });
    if (partialBlock) {
      slots.push({
        startTime,
        endTime,
        label,
        available: false,
        remainingCapacity: 0,
        maxCapacity: maxCap,
        reason: partialBlock.reason || 'Unavailable',
      });
      continue;
    }

    // If trainer schedules exist, ensure at least one active trainer covers the slot
    if (activeTrainers.length > 0) {
      const covered = activeTrainers.some((t) => {
        const dayMatch = t.days.length === 0 || t.days.includes(dayWeekday);
        if (!dayMatch) return false;
        const tStart = timeToMinutes(t.startTime);
        const tEnd = timeToMinutes(t.endTime);
        return start >= tStart && end <= tEnd;
      });
      if (!covered) {
        slots.push({
          startTime,
          endTime,
          label,
          available: false,
          remainingCapacity: 0,
          maxCapacity: maxCap,
          reason: 'No trainer scheduled',
        });
        continue;
      }
    }

    const overlappingCount = activeBookings.filter((b) =>
      intervalsOverlap(start, end, timeToMinutes(b.startTime), timeToMinutes(b.endTime)),
    ).length;

    const remainingCapacity = Math.max(0, maxCap - overlappingCount);
    slots.push({
      startTime,
      endTime,
      label,
      available: remainingCapacity > 0,
      remainingCapacity,
      maxCapacity: maxCap,
      reason: remainingCapacity > 0 ? undefined : 'Fully booked',
    });
  }

  return {
    isClosed: false,
    closureReason: null,
    slots,
  };
}

export function generateBookingReference(dateStr: string): string {
  const compact = dateStr.replace(/-/g, '');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `WF-${compact}-${suffix}`;
}

export async function sendBookingConfirmationEmail(params: {
  to: string;
  customerName: string;
  bookingReference: string;
  serviceName: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  address: string;
}): Promise<{ configured: boolean; sent: boolean }> {
  const apiKey = process.env['RESEND_API_KEY'];
  const fromEmail = process.env['EMAIL_FROM'];

  if (!apiKey || !fromEmail) {
    return { configured: false, sent: false };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: `WILD FITNESS Appointment Request Received (${params.bookingReference})`,
        text: [
          `Hello ${params.customerName},`,
          '',
          `We have received your appointment request at WILD FITNESS.`,
          `Reference: ${params.bookingReference}`,
          `Service: ${params.serviceName}`,
          `Date: ${params.appointmentDate}`,
          `Time: ${formatTime12h(params.startTime)} – ${formatTime12h(params.endTime)} (IST)`,
          `Location: ${params.address}`,
          '',
          'Our team will confirm your session shortly.',
        ].join('\n'),
      }),
    });

    return { configured: true, sent: response.ok };
  } catch (error) {
    console.error('Optional Resend email notification failed:', error);
    return { configured: true, sent: false };
  }
}
