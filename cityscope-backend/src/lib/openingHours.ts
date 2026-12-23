/**
 * Reads the opening hours a shop lists on OpenStreetMap ("Mo-Sa 07:00-22:00;
 * Su off") into the minutes of an ordinary week.
 *
 * Strict on purpose: a text it does not fully understand (seasons, comments,
 * "sunrise", an open end such as "09:00+") gives null, which the rest of the
 * app reads as "not listed", never as a guess. Rules for public and school
 * holidays are skipped, because an ordinary week has none.
 */

/** From and to, in minutes after Monday 0:00: 0 to 10080. */
export type Span = readonly [start: number, end: number];

/** When a shop is open: sorted, merged, and never empty. */
export type Week = readonly Span[];

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
const DAY_MINUTES = 1440;
const WEEK_MINUTES = 7 * DAY_MINUTES;

type Token =
  | { kind: 'day'; day: number }
  | { kind: 'time'; minutes: number }
  | { kind: 'holiday' | 'always' | 'closed' | '-' | ',' | ';' | ':' };

const TOKEN = /\s*(?:(24\/7)|(\d{1,2}):(\d{2})|(Mo|Tu|We|Th|Fr|Sa|Su)\b|(PH|SH)\b|(off|closed)\b|([-,;:]))/y;

/** The text's tokens, or null when any part of it is not one. */
function tokensOf(text: string): Token[] | null {
  const plain = text.replace(/[–—]/g, '-').trim();
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < plain.length) {
    const match = TOKEN.exec(plain);
    if (match === null) return null;
    const [, always, hours, minutes, day, holiday, closed, mark] = match;
    if (always !== undefined) tokens.push({ kind: 'always' });
    else if (hours !== undefined) {
      if (Number(minutes) > 59) return null;
      tokens.push({ kind: 'time', minutes: Number(hours) * 60 + Number(minutes) });
    } else if (day !== undefined) tokens.push({ kind: 'day', day: DAYS.findIndex((d) => d === day) });
    else if (holiday !== undefined) tokens.push({ kind: 'holiday' });
    else if (closed !== undefined) tokens.push({ kind: 'closed' });
    else tokens.push({ kind: mark as '-' | ',' | ';' | ':' });
  }
  return tokens;
}

interface RuleTokens {
  tokens: Token[];
  /** After a comma: its hours join the days' earlier ones instead of replacing them. */
  adds: boolean;
}

/**
 * A semicolon always starts a new rule. A comma does only between finished
 * hours and a day, because it also separates days ("Mo,Tu") and spans
 * ("08:00-12:00,14:00-18:00").
 */
function rulesOf(tokens: readonly Token[]): RuleTokens[] {
  const rules: RuleTokens[] = [{ tokens: [], adds: false }];
  tokens.forEach((token, i) => {
    const before = tokens[i - 1]?.kind;
    const after = tokens[i + 1]?.kind;
    const hoursDone = before === 'time' || before === 'closed' || before === 'always';
    if (token.kind === ';') rules.push({ tokens: [], adds: false });
    else if (token.kind === ',' && hoursDone && (after === 'day' || after === 'holiday')) {
      rules.push({ tokens: [], adds: true });
    } else rules[rules.length - 1].tokens.push(token);
  });
  return rules.filter((rule) => rule.tokens.length > 0);
}

interface Rule {
  /** Empty for a rule about holidays only. */
  days: number[];
  /** From the day's own midnight; the end may be past the next one. Empty when closed. */
  spans: Span[];
}

/** Walks one rule's tokens from left to right. */
class RuleReader {
  private at = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  private take<K extends Token['kind']>(kind: K): Extract<Token, { kind: K }> | null {
    const token = this.tokens[this.at];
    if (token === undefined || token.kind !== kind) return null;
    this.at += 1;
    return token as Extract<Token, { kind: K }>;
  }

  /** "Mo-Fr,Su,PH", from here on; null when a dash or comma leads nowhere. */
  private dayList(): { days: number[]; holidays: boolean } | null {
    const days: number[] = [];
    let holidays = false;
    do {
      if (this.take('holiday')) {
        holidays = true;
        continue;
      }
      const first = this.take('day');
      if (first === null) return null;
      let last = first.day;
      if (this.take('-')) {
        const to = this.take('day');
        if (to === null) return null;
        last = to.day;
      }
      for (let day = first.day; ; day = (day + 1) % 7) {
        days.push(day);
        if (day === last) break;
      }
    } while (this.take(','));
    return { days, holidays };
  }

  private spans(): Span[] | null {
    const spans: Span[] = [];
    do {
      const start = this.take('time');
      if (start === null || this.take('-') === null) return null;
      const end = this.take('time');
      if (end === null || start.minutes >= DAY_MINUTES || end.minutes > DAY_MINUTES) return null;
      spans.push([start.minutes, end.minutes > start.minutes ? end.minutes : end.minutes + DAY_MINUTES]);
    } while (this.take(','));
    return spans;
  }

  read(): Rule | null {
    let days = [0, 1, 2, 3, 4, 5, 6];
    const startsWithDays = this.tokens[0].kind === 'day' || this.tokens[0].kind === 'holiday';
    if (startsWithDays) {
      const list = this.dayList();
      if (list === null) return null;
      days = list.days;
      // "SH Mo-Fr" means those days in the school holidays only.
      if (days.length === 0 && this.tokens[this.at]?.kind === 'day' && this.dayList() === null) return null;
      this.take(':');
    }

    let spans: Span[] | null;
    if (this.take('closed')) spans = [];
    else if (!startsWithDays && this.take('always')) spans = [[0, DAY_MINUTES]];
    else spans = this.spans();

    if (spans === null || this.at !== this.tokens.length) return null;
    return { days, spans };
  }
}

/** Puts each day's spans into the week, carries Sunday night into Monday, and merges what touches. */
function weekOf(byDay: readonly (readonly Span[])[]): Week {
  const pieces: [number, number][] = [];
  byDay.forEach((spans, day) => {
    for (const [from, to] of spans) {
      const start = day * DAY_MINUTES + from;
      const end = day * DAY_MINUTES + to;
      pieces.push([start, Math.min(end, WEEK_MINUTES)]);
      if (end > WEEK_MINUTES) pieces.push([0, end - WEEK_MINUTES]);
    }
  });
  pieces.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const week: [number, number][] = [];
  for (const [start, end] of pieces) {
    const last = week[week.length - 1];
    if (last !== undefined && start <= last[1]) last[1] = Math.max(last[1], end);
    else week.push([start, end]);
  }
  return week;
}

/** The week a shop lists, or null when the text is not fully understood or leaves it closed all week. */
export function readWeek(text: string): Week | null {
  const tokens = tokensOf(text);
  if (tokens === null) return null;

  // Hours stay with the day they start on until the end, so a rule for
  // Saturday does not cut off Friday night.
  const byDay: Span[][] = DAYS.map(() => []);
  for (const { tokens: ruleTokens, adds } of rulesOf(tokens)) {
    const rule = new RuleReader(ruleTokens).read();
    if (rule === null) return null;
    for (const day of rule.days) {
      byDay[day] = adds && rule.spans.length > 0 ? [...byDay[day], ...rule.spans] : [...rule.spans];
    }
  }

  const week = weekOf(byDay);
  return week.length > 0 ? week : null;
}

/** Open from a span's first minute until just before its last. */
export function isOpenAt(week: Week, minute: number): boolean {
  return week.some(([start, end]) => start <= minute && minute < end);
}
