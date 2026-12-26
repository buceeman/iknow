import type { DayOfWeek } from '../types/models';

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseISODate(fromIso);
  const b = parseISODate(toIso);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDayOfWeek(iso: string): DayOfWeek {
  const day = parseISODate(iso).getDay(); // 0=Sun, 1=Mon, ...
  const map: DayOfWeek[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[day];
}

export function formatHungarianDate(iso: string): string {
  const d = parseISODate(iso);
  return new Intl.DateTimeFormat('hu-HU', {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  }).format(d);
}

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  return new Intl.DateTimeFormat('hu-HU', {
    month: 'short',
    day: 'numeric',
  }).format(d);
}

/**
 * Checks whether the current local time has reached or passed the sleep cutoff (e.g. "21:00").
 */
export function isPastSleepCutoff(sleepCutoffTime: string, now: Date = new Date()): boolean {
  const [cutoffHour, cutoffMinute] = sleepCutoffTime.split(':').map(Number);
  if (Number.isNaN(cutoffHour) || Number.isNaN(cutoffMinute)) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const cutoffMinutes = cutoffHour * 60 + cutoffMinute;
  return nowMinutes >= cutoffMinutes;
}

export function minutesUntilSleepCutoff(sleepCutoffTime: string, now: Date = new Date()): number {
  const [cutoffHour, cutoffMinute] = sleepCutoffTime.split(':').map(Number);
  if (Number.isNaN(cutoffHour) || Number.isNaN(cutoffMinute)) return 999;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const cutoffMinutes = cutoffHour * 60 + cutoffMinute;
  return cutoffMinutes - nowMinutes;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}
