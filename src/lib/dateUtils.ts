import { CalendarDisplayMode, Drawing, ReviewStatus } from '../types/models';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const ENG_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Return today's calendar date (YYYY-MM-DD) in Asia/Bangkok timezone.
 */
export function getTodayBangkokISO(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Parse YYYY-MM-DD strictly as UTC midnight to prevent DST/offset drift.
 */
export function parseISODate(iso: string): Date {
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function toISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Subtract days from Construction Start Date (Day 0) => Due Date (ISO YYYY-MM-DD).
 */
export function calculateDueDate(constructionStartISO: string, leadTimeDays: number): string {
  const base = parseISODate(constructionStartISO);
  base.setUTCDate(base.getUTCDate() - leadTimeDays);
  return toISODate(base);
}

/**
 * Difference in calendar days: (isoA - isoB).
 */
export function diffDaysISO(isoA: string, isoB: string): number {
  const a = parseISODate(isoA).getTime();
  const b = parseISODate(isoB).getTime();
  return Math.round((a - b) / 86_400_000);
}

/**
 * Convert Thai Buddhist Era (พ.ศ.) year to Gregorian (ค.ศ.).
 */
export function beToCeYear(beYear: number): number {
  return beYear >= 2400 ? beYear - 543 : beYear;
}

/**
 * Convert Gregorian (ค.ศ.) year to Thai Buddhist Era (พ.ศ.).
 */
export function ceToBeYear(ceYear: number): number {
  return ceYear + 543;
}

/**
 * Format an ISO date string into Thai Buddhist Era (พ.ศ.) or Gregorian (ค.ศ.).
 */
export function formatDateDisplay(
  iso: string | undefined,
  mode: CalendarDisplayMode = 'BE'
): string {
  if (!iso) return '—';
  const d = parseISODate(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = d.getUTCDate();
  const monthIdx = d.getUTCMonth();
  const year = d.getUTCFullYear();
  if (mode === 'BE') {
    return `${day} ${THAI_MONTHS_SHORT[monthIdx]} ${year + 543}`;
  }
  return `${day} ${ENG_MONTHS_SHORT[monthIdx]} ${year}`;
}

/**
 * Format ISO datetime into concise Bangkok date & time.
 */
export function formatDateTimeDisplay(
  isoDateTime: string,
  mode: CalendarDisplayMode = 'BE'
): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatDateDisplay(datePart, mode)} · ${timePart}`;
}

export interface DeadlineEvaluation {
  dueDateISO: string;
  state: 'remaining' | 'due_today' | 'overdue' | 'submitted_on_time' | 'submitted_late' | 'approved';
  days: number; // positive magnitude
  label: string;
  isOverdueNow: boolean;
}

/**
 * Core ONEUP Business Logic (PDF p.9):
 * - If not submitted and today < due: show remaining days
 * - If not submitted and today == due: show due today
 * - If not submitted and today > due: show overdue days
 * - If submitted: calculate submission delay based on actual submission date
 *   (STOP counting overdue days after submission!)
 */
export function evaluateDrawingDeadline(
  drawing: Drawing,
  constructionStartISO: string,
  todayISO: string = getTodayBangkokISO()
): DeadlineEvaluation {
  const dueDateISO = calculateDueDate(constructionStartISO, drawing.leadTimeDays);

  const isSubmittedState =
    drawing.reviewStatus !== ReviewStatus.NotSubmitted &&
    drawing.reviewStatus !== ReviewStatus.ReviseResubmit &&
    drawing.reviewStatus !== ReviewStatus.Rejected &&
    Boolean(drawing.latestSubmittedAt);

  if (drawing.reviewStatus === ReviewStatus.Approved) {
    const submitted = drawing.latestSubmittedAt ?? todayISO;
    const delay = diffDaysISO(submitted, dueDateISO);
    return {
      dueDateISO,
      state: 'approved',
      days: Math.abs(delay),
      label: delay > 0 ? `อนุมัติแล้ว (ส่งช้า ${delay} วัน)` : 'อนุมัติแล้ว',
      isOverdueNow: false,
    };
  }

  if (isSubmittedState && drawing.latestSubmittedAt) {
    const delay = diffDaysISO(drawing.latestSubmittedAt, dueDateISO);
    if (delay > 0) {
      return {
        dueDateISO,
        state: 'submitted_late',
        days: delay,
        label: `ส่งช้า ${delay} วัน`,
        isOverdueNow: false,
      };
    }
    return {
      dueDateISO,
      state: 'submitted_on_time',
      days: Math.abs(delay),
      label: delay === 0 ? 'ส่งตรงกำหนด' : `ส่งก่อนกำหนด ${Math.abs(delay)} วัน`,
      isOverdueNow: false,
    };
  }

  // Not yet submitted (or returned for Revise & Resubmit / Rejected requiring resubmission)
  const remaining = diffDaysISO(dueDateISO, todayISO);
  if (remaining > 0) {
    return {
      dueDateISO,
      state: 'remaining',
      days: remaining,
      label: `เหลือ ${remaining} วัน`,
      isOverdueNow: false,
    };
  }
  if (remaining === 0) {
    return {
      dueDateISO,
      state: 'due_today',
      days: 0,
      label: 'ครบกำหนดวันนี้',
      isOverdueNow: false,
    };
  }
  const overdue = Math.abs(remaining);
  return {
    dueDateISO,
    state: 'overdue',
    days: overdue,
    label: `เกินกำหนด ${overdue} วัน`,
    isOverdueNow: true,
  };
}

/**
 * Shift an ISO date relative to today (used strictly for generating realistic sample dates).
 */
export function offsetTodayISO(daysFromToday: number): string {
  const base = parseISODate(getTodayBangkokISO());
  base.setUTCDate(base.getUTCDate() + daysFromToday);
  return toISODate(base);
}
