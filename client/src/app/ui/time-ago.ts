import { Pipe, type PipeTransform } from '@angular/core';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The largest unit that fits is the one that people would use. */
const UNITS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ['year', 365 * DAY],
  ['month', 30 * DAY],
  ['week', 7 * DAY],
  ['day', DAY],
  ['hour', HOUR],
  ['minute', MINUTE],
];

const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(date: string, now = Date.now()): string {
  const passed = now - Date.parse(date);
  const [unit, length] = UNITS.find(([, length]) => passed >= length) ?? [];
  return unit && length ? format.format(-Math.floor(passed / length), unit) : 'just now';
}

@Pipe({ name: 'timeAgo' })
export class TimeAgo implements PipeTransform {
  transform(date: string): string {
    return timeAgo(date);
  }
}

const exact = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

/** The date and the time, for those who want to know exactly. */
@Pipe({ name: 'exactTime' })
export class ExactTime implements PipeTransform {
  transform(date: string): string {
    return exact.format(Date.parse(date));
  }
}
