/** 日付の書式の言葉。`[文字]` はそのまま書く */
const TOKENS = /\[[^\]]*\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|HH|H|hh|h|mm|m|ss|s|SSS|A|a|[A-Za-z]/g;
const MONTHS = [
  ...['January', 'February', 'March', 'April', 'May', 'June', 'July'],
  ...['August', 'September', 'October', 'November', 'December'],
];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const pad = (n: number, length = 2) => String(n).padStart(length, '0');

const WRITERS: Readonly<Record<string, (d: Date) => string>> = {
  YYYY: (d) => pad(d.getFullYear(), 4),
  YY: (d) => pad(d.getFullYear() % 100),
  MMMM: (d) => MONTHS[d.getMonth()] ?? '',
  MMM: (d) => (MONTHS[d.getMonth()] ?? '').slice(0, 3),
  MM: (d) => pad(d.getMonth() + 1),
  M: (d) => String(d.getMonth() + 1),
  DD: (d) => pad(d.getDate()),
  D: (d) => String(d.getDate()),
  HH: (d) => pad(d.getHours()),
  H: (d) => String(d.getHours()),
  hh: (d) => pad(d.getHours() % 12 || 12),
  h: (d) => String(d.getHours() % 12 || 12),
  mm: (d) => pad(d.getMinutes()),
  m: (d) => String(d.getMinutes()),
  ss: (d) => pad(d.getSeconds()),
  s: (d) => String(d.getSeconds()),
  SSS: (d) => pad(d.getMilliseconds(), 3),
  A: (d) => (d.getHours() < 12 ? 'AM' : 'PM'),
  a: (d) => (d.getHours() < 12 ? 'am' : 'pm'),
  x: (d) => String(d.getTime()),
  T: () => 'T',
};

const isoDate = (d: Date) =>
  `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * 日付を `dateFormat` の書き方にする。書けない書式なら `null`。
 * 書式がなければ、Mermaid は JavaScript の読み方をするので、それで同じ時刻になるように書く。
 */
export function writeDate(time: number, format: string): string | null {
  const date = new Date(time);
  const template = format.trim();
  if (template === '') {
    const iso = date.toISOString();
    if (iso.endsWith('T00:00:00.000Z')) return iso.slice(0, 10);
    const seconds = date.getSeconds() === 0 ? '' : `:${pad(date.getSeconds())}`;
    return `${isoDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}${seconds}`;
  }
  let isKnown = true;
  const written = template.replace(TOKENS, (token) => {
    if (token.startsWith('[')) return token.slice(1, -1);
    const write = WRITERS[token];
    if (!write) isKnown = false;
    return write?.(date) ?? '';
  });
  return isKnown ? written : null;
}

/** 時刻まで書ける書式か。 */
export function hasTime(format: string): boolean {
  const tokens = format.match(TOKENS) ?? [];
  return format.trim() === '' || tokens.some((t) => /^(?:H|h|m|s|S|x)/.test(t));
}

/** 夏時間があっても、日付だけを動かす。 */
export function addDays(time: number, days: number): number {
  const date = new Date(time);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** `start` から `end` までの、休みでない日の数。Mermaid は、始まりの日を休みでも数える */
export function workDays(start: number, end: number, format: string, off: DaysOff): number {
  let days = 0;
  for (let n = 0; addDays(start, n) < end; n++)
    if (n === 0 || !isDayOff(addDays(start, n), format, off)) days++;
  return days;
}

/** 休みの日の決まり。書いたとおりの言葉を小文字にしたもの */
export type DaysOff = {
  readonly excludes: readonly string[];
  readonly includes: readonly string[];
  /** `weekends` の 2 日のうち、はじめの曜日。日曜が 0 */
  readonly weekend: 5 | 6;
};

/** Mermaid が、長さに数えない日か。 */
export function isDayOff(time: number, format: string, off: DaysOff): boolean {
  const date = new Date(time);
  const names = [isoDate(date), writeDate(time, format) ?? ''];
  if (names.some((n) => off.includes.includes(n))) return false;
  const day = date.getDay();
  if (off.excludes.includes('weekends') && (day === off.weekend || day === (off.weekend + 1) % 7))
    return true;
  return [...names, WEEKDAYS[day] ?? ''].some((n) => off.excludes.includes(n));
}

/** ちょうど何日分か。日の途中なら `null` */
export function wholeDays(from: number, to: number): number | null {
  const days = Math.round((to - from) / 86_400_000);
  return addDays(from, days) === to ? days : null;
}
