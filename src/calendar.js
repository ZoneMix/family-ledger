// src/calendar.js: months and days as text, in the household's own time zone.

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const twoDigits = (n) => String(n).padStart(2, '0');

export const daysIn = (month) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};
export const firstDay = (month) => `${month}-01`;
export const lastDay = (month) => `${month}-${daysIn(month)}`;

// '2026-02' three months back is '2025-11'.
export function monthsBefore(month, count) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + number - 1 - count;
  return `${Math.floor(index / 12)}-${twoDigits((index % 12) + 1)}`;
}

// The day it is in `tz`, not in UTC: { month, year, monthNum, day, daysInMonth }.
export function dayIn(tz, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now);
  const valueOf = (type) => Number(parts.find(p => p.type === type).value);
  const [year, monthNum, day] = [valueOf('year'), valueOf('month'), valueOf('day')];
  const month = `${year}-${twoDigits(monthNum)}`;
  return { month, year, monthNum, day, daysInMonth: daysIn(month) };
}
