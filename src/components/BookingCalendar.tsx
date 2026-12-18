import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BlockedSlotRecord } from '../types.ts';

interface BookingCalendarProps {
  selectedDate: string;
  todayKolkata: string;
  closedDates: BlockedSlotRecord[];
  onSelectDate: (dateStr: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function BookingCalendar({
  selectedDate,
  todayKolkata,
  closedDates,
  onSelectDate,
}: BookingCalendarProps) {
  const [todayY, todayM] = todayKolkata.split('-').map(Number);
  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState(todayM - 1); // 0-indexed

  const maxDateStr = useMemo(() => addDays(todayKolkata, 60), [todayKolkata]);

  const closedByDate = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of closedDates) {
      if (!item.startTime || !item.endTime) {
        map[item.blockedDate] = item.reason || 'Closed';
      }
    }
    return map;
  }, [closedDates]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat('en-IN', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(Date.UTC(viewYear, viewMonth, 15)));
  }, [viewYear, viewMonth]);

  const daysInMonth = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ day: number | null; dateStr?: string }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null });
    }
    for (let day = 1; day <= totalDays; day++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ day, dateStr });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const canGoPrev = viewYear > todayY || (viewYear === todayY && viewMonth > todayM - 1);
  const maxYear = Number(maxDateStr.slice(0, 4));
  const maxMonth = Number(maxDateStr.slice(5, 7)) - 1;
  const canGoNext = viewYear < maxYear || (viewYear === maxYear && viewMonth < maxMonth);

  const handlePrev = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (!canGoNext) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="rounded-lg border border-white/10 bg-[#111111] p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
          {monthLabel}
        </h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={!canGoPrev}
            aria-label="Previous month"
            className="w-10 h-10 rounded border border-white/15 bg-[#202020] flex items-center justify-center text-white disabled:opacity-30 hover:border-[#FF6B24] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext}
            aria-label="Next month"
            className="w-10 h-10 rounded border border-white/15 bg-[#202020] flex items-center justify-center text-white disabled:opacity-30 hover:border-[#FF6B24] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="text-[11px] font-semibold uppercase tracking-wider text-[#A0A0A0] py-1">
            {wd}
          </div>
        ))}

        {daysInMonth.map((cell, idx) => {
          if (!cell.day || !cell.dateStr) {
            return <div key={`empty-${idx}`} className="h-11" />;
          }

          const dateStr = cell.dateStr;
          const isPast = dateStr < todayKolkata;
          const isBeyond = dateStr > maxDateStr;
          const closedReason = closedByDate[dateStr];
          const disabled = isPast || isBeyond || Boolean(closedReason);
          const isSelected = selectedDate === dateStr;
          const isToday = dateStr === todayKolkata;

          return (
            <button
              key={dateStr}
              type="button"
              disabled={disabled}
              title={closedReason || undefined}
              onClick={() => onSelectDate(dateStr)}
              aria-label={`Select ${dateStr}${closedReason ? ` (${closedReason})` : ''}`}
              className={`h-11 rounded font-mono text-sm tabular-nums transition-colors relative flex items-center justify-center ${
                isSelected
                  ? 'bg-[#FF6B24] text-white font-bold'
                  : disabled
                  ? 'text-white/20 bg-transparent cursor-not-allowed line-through'
                  : isToday
                  ? 'bg-[#202020] border border-[#FF6B24]/60 text-white hover:bg-[#FF6B24]/20 cursor-pointer'
                  : 'bg-[#202020]/70 text-white hover:bg-[#202020] hover:border hover:border-white/25 cursor-pointer'
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#A0A0A0] pt-2 border-t border-white/10">
        <span>Selected: <strong className="text-white font-mono">{selectedDate || 'None'}</strong></span>
        <span aria-hidden="true">·</span>
        <span>Timezone: Asia/Kolkata (IST)</span>
      </div>
    </div>
  );
}
