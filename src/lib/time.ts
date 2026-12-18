export const KOLKATA_TIMEZONE = 'Asia/Kolkata';

export function timeToMinutes(time24: string): number {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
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

export function getBengaluruStatus(openingTime = '05:00', closingTime = '23:00') {
  const now = new Date();
  const time24 = new Intl.DateTimeFormat('en-GB', {
    timeZone: KOLKATA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const normalized24 = time24.startsWith('24:') ? '00:' + time24.slice(3) : time24;

  const displayTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const dayName = new Intl.DateTimeFormat('en-US', {
    timeZone: KOLKATA_TIMEZONE,
    weekday: 'long',
  }).format(now);

  const currentMin = timeToMinutes(normalized24);
  const openMin = timeToMinutes(openingTime);
  const closeMin = timeToMinutes(closingTime);
  const isOpen = currentMin >= openMin && currentMin < closeMin;

  return {
    isOpen,
    displayTime: displayTime.toUpperCase(),
    dateStr,
    dayName,
  };
}

export function formatReadableDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const dt = new Date(`${dateStr}T12:00:00+05:30`);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}
