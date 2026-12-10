import type { ProviderId } from "./types";

export interface ParsedReceipt {
  provider: ProviderId | null;
  location: string | null;
  date: string | null;
  time: string | null;
  kwh: number | null;
  cost: number | null;
  rate: number | null;
  durationMin: number | null;
}

const MONTH =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const PLACE =
  /\b(mall|street|st\b|st\.|road|rd\b|rd\.|avenue|ave\b|ave\.|drive|dr\b|lane|ln\b|way|crescent|close|place|plaza|centre|center|hub|block|blk|carpark|basement|expressway|highway)\b/i;

export function parseReceipt(raw: string): ParsedReceipt {
  const text = cleanText(raw);
  const flat = text.replace(/[ \t]*\n[ \t]*/g, " ").replace(/[ \t]{2,}/g, " ");
  const provider = findProvider(flat);
  const kwh = findKwh(flat);
  const rate = findRate(flat);
  const cost = findCost(flat, kwh, rate);
  const dateHit = findDate(flat);
  const time = findClock(flat, dateHit);
  const durationMin = findDuration(flat, time);
  const location = findLocation(text.split(/\n/));
  return {
    provider,
    location,
    date: dateHit?.date ?? null,
    time,
    kwh,
    cost,
    rate,
    durationMin,
  };
}

function cleanText(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/[|¦]/g, " ")
    .replace(/[“”„]/g, '"')
    .replace(/[’‘]/g, "'")
    .replace(/[−–—]/g, "-");
}

function looseNumber(raw: string): number | null {
  let value = raw.trim();
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)) value = value.replace(/,/g, "");
  else if (/^\d+,\d{1,4}$/.test(value)) value = value.replace(",", ".");
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function monthNumber(name: string): number | null {
  const key = name.toLowerCase().slice(0, 3);
  const months: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };
  return months[key] ?? null;
}

function dateFromParts(day: number, month: number, year: number): string | null {
  let fullYear = year;
  if (fullYear < 100) fullYear += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31 || fullYear < 2000 || fullYear > 2100) return null;
  const date = new Date(Date.UTC(fullYear, month - 1, day));
  if (date.getUTCFullYear() !== fullYear || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${fullYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

interface DateHit {
  index: number;
  end: number;
  date: string;
}

function findDate(text: string): DateHit | null {
  const hits: DateHit[] = [];
  const dayMonth = new RegExp(`\\b(\\d{1,2})\\s+(${MONTH})\\s+(\\d{4})\\b`, "gi");
  const monthDay = new RegExp(`\\b(${MONTH})\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, "gi");
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  const numeric = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/g;

  for (const match of text.matchAll(dayMonth)) {
    const month = monthNumber(match[2]);
    const date = month ? dateFromParts(Number(match[1]), month, Number(match[3])) : null;
    if (date) hits.push({ index: match.index ?? 0, end: (match.index ?? 0) + match[0].length, date });
  }
  for (const match of text.matchAll(monthDay)) {
    const month = monthNumber(match[1]);
    const date = month ? dateFromParts(Number(match[2]), month, Number(match[3])) : null;
    if (date) hits.push({ index: match.index ?? 0, end: (match.index ?? 0) + match[0].length, date });
  }
  for (const match of text.matchAll(iso)) {
    const date = dateFromParts(Number(match[3]), Number(match[2]), Number(match[1]));
    if (date) hits.push({ index: match.index ?? 0, end: (match.index ?? 0) + match[0].length, date });
  }
  for (const match of text.matchAll(numeric)) {
    if (hits.some((hit) => (match.index ?? 0) >= hit.index && (match.index ?? 0) < hit.end)) continue;
    const first = Number(match[1]);
    const second = Number(match[2]);
    let day = first;
    let month = second;
    if (first > 12 && second <= 12) {
      day = first;
      month = second;
    } else if (second > 12 && first <= 12) {
      day = second;
      month = first;
    }
    const date = dateFromParts(day, month, Number(match[3]));
    if (date) hits.push({ index: match.index ?? 0, end: (match.index ?? 0) + match[0].length, date });
  }
  hits.sort((a, b) => a.index - b.index);
  return hits[0] ?? null;
}

function to24(hour: number, minute: number, meridiem?: string): string | null {
  if (minute < 0 || minute > 59) return null;
  let h = hour;
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    const pm = meridiem.toLowerCase().startsWith("p");
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  } else if (h > 23) return null;
  return `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function spanRanges(text: string, expression: RegExp): Array<{ start: number; end: number }> {
  return [...text.matchAll(expression)].map((match) => ({
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}

function inside(index: number, spans: Array<{ start: number; end: number }>): boolean {
  return spans.some((span) => index >= span.start && index < span.end);
}

function findClock(text: string, around: DateHit | null): string | null {
  const hms = spanRanges(text, /\b\d{1,2}:\d{2}:\d{2}\b/g);
  const timeRe = /\b(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?/gi;
  const candidates: Array<{ index: number; value: string; score: number }> = [];
  for (const match of text.matchAll(timeRe)) {
    const index = match.index ?? 0;
    if (inside(index, hms)) continue;
    const value = to24(Number(match[1]), Number(match[2]), match[3]);
    if (!value) continue;
    let score = 0;
    if (match[3]) score += 5;
    if (around && index >= around.index && index <= around.end + 40) score += 3;
    candidates.push({ index, value, score });
  }
  candidates.sort((a, b) => b.score - a.score || a.index - b.index);
  return candidates[0]?.value ?? null;
}

function clampMinutes(minutes: number): number | null {
  if (!Number.isFinite(minutes) || minutes < 0 || minutes > 60 * 48) return null;
  return Math.round(minutes);
}

function fromClockParts(hour: string, minute: string, second?: string): number | null {
  const hh = Number(hour);
  const mm = Number(minute);
  const ss = second ? Number(second) : 0;
  if (mm > 59 || ss > 59 || hh > 48) return null;
  return clampMinutes(hh * 60 + mm + (ss >= 30 ? 1 : 0));
}

function findDuration(text: string, clock: string | null): number | null {
  const labeledHours = text.match(
    /\bduration\b[^.\n]{0,32}?(\d{1,2})\s*(?:h|hr|hrs|hours?)\s*(\d{1,2})\s*(?:m|min|mins|minutes)?/i,
  );
  if (labeledHours) return clampMinutes(Number(labeledHours[1]) * 60 + Number(labeledHours[2]));

  const words = text.match(/\b(\d{1,2})\s*(?:h|hr|hrs|hours?)\s*(\d{1,2})\s*(?:m|min|mins|minutes)\b/i);
  if (words) return clampMinutes(Number(words[1]) * 60 + Number(words[2]));

  const labeledMinutes = text.match(/\bduration\b[\s:.-]{0,12}(\d{1,4})\s*(?:mins?|minutes)\b/i);
  if (labeledMinutes) return clampMinutes(Number(labeledMinutes[1]));

  const labeledClock = text.match(/\bduration\b[\s:.-]{0,12}(\d{1,2}):(\d{2})(?::(\d{2}))?/i);
  if (labeledClock) return fromClockParts(labeledClock[1], labeledClock[2], labeledClock[3]);

  const minutes = text.match(/\b(\d{1,4})\s*(?:mins?|minutes)\b/i);
  if (minutes) return clampMinutes(Number(minutes[1]));

  for (const match of text.matchAll(/\b(\d{1,2}):(\d{2}):(\d{2})\b/g)) {
    const hhmm = `${match[1].padStart(2, "0")}:${match[2]}`;
    if (clock && (hhmm === clock || `${match[1].padStart(2, "0")}:${match[2]}` === clock)) continue;
    const duration = fromClockParts(match[1], match[2], match[3]);
    if (duration != null && duration > 0) return duration;
  }
  return null;
}

function findKwh(text: string): number | null {
  const labeled = text.match(
    /(?:energy(?:\s+(?:delivered|added|used))?|charged|consumption|usage)\s*[:\-]?\s*(\d{1,4}(?:[.,]\d{1,4})?)\s*k\s*w\s*h\b/i,
  );
  if (labeled) return looseNumber(labeled[1]);
  const unitFirst = text.match(/\bk\s*w\s*h\s*[:\-]?\s*(\d{1,4}(?:[.,]\d{1,4})?)\b/i);
  if (unitFirst) return looseNumber(unitFirst[1]);
  const plain = text.match(/(\d{1,4}(?:[.,]\d{1,4})?)\s*k\s*w\s*h\b/i);
  if (plain) return looseNumber(plain[1]);
  return null;
}

function findRate(text: string): number | null {
  const per = text.match(/(\d{1,2}(?:[.,]\d{1,4})?)\s*(?:\/|per)\s*k\s*w\s*h\b/i);
  if (per) {
    const value = looseNumber(per[1]);
    if (value != null && value > 0 && value <= 3) return value;
  }
  const labeled = text.match(/(?:rate|tariff)\s*[:\-]?\s*(?:sgd|s\$|\$)?\s*(\d{1,2}(?:[.,]\d{1,4})?)/i);
  if (labeled) {
    const value = looseNumber(labeled[1]);
    if (value != null && value > 0 && value <= 3) return value;
  }
  return null;
}

function isMoneyShape(raw: string): boolean {
  const parts = raw.split(/[.,]/);
  if (parts.length === 1) return true;
  return parts[parts.length - 1].length <= 2;
}

function findCost(text: string, kwh: number | null, rate: number | null): number | null {
  const labelRe =
    /\b(grand\s*total|total(?:\s*amount)?|amount(?:\s*(?:paid|due))?|you\s*paid|payment|cost)\b\s*[:\-]?\s*(?:sgd|s\$|\$)?\s*(\d{1,5}(?:[.,]\d{1,4})?)(?!\s*k\s*w\s*h)(?!\s*(?:\/|per)\s*k\s*w\s*h)/gi;
  const labeled: Array<{ rank: number; value: number }> = [];
  for (const match of text.matchAll(labelRe)) {
    if (!isMoneyShape(match[2])) continue;
    const value = looseNumber(match[2]);
    if (value == null) continue;
    const label = match[1].toLowerCase();
    const rank = label.startsWith("grand") ? 3 : label.startsWith("total") ? 2 : 1;
    labeled.push({ rank, value });
  }
  if (labeled.length) {
    const best = Math.max(...labeled.map((item) => item.rank));
    const top = labeled.filter((item) => item.rank === best);
    return top[top.length - 1].value;
  }

  const currencyRe =
    /(?:sgd|s\$|\$)\s*(\d{1,5}(?:[.,]\d{1,4})?)(?!\s*(?:\/|per)\s*k\s*w\s*h)(?!\s*k\s*w\s*h)/gi;
  const candidates: number[] = [];
  for (const match of text.matchAll(currencyRe)) {
    if (!isMoneyShape(match[1])) continue;
    const value = looseNumber(match[1]);
    if (value == null) continue;
    if (rate != null && Math.abs(value - rate) < 0.0001) continue;
    candidates.push(value);
  }
  return pickCost(candidates, kwh, rate);
}

function pickCost(candidates: number[], kwh: number | null, rate: number | null): number | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  if (rate != null && kwh != null && kwh > 0) {
    const expected = rate * kwh;
    return [...candidates].sort((a, b) => Math.abs(a - expected) - Math.abs(b - expected))[0];
  }
  if (kwh != null && kwh > 0) {
    const plausible = candidates.filter((value) => {
      const implied = value / kwh;
      return implied >= 0.05 && implied <= 3;
    });
    const pool = plausible.length ? plausible : candidates;
    return kwh >= 1 ? Math.max(...pool) : Math.min(...pool);
  }
  return Math.max(...candidates);
}

function findProvider(text: string): ProviderId | null {
  if (/super\s*charg|tesla/i.test(text)) return "tesla";
  if (/sp\s*mobility|spmobility|sp\s*group/i.test(text)) return "sp";
  if (/\bcdg\b|\bengie\b/i.test(text)) return "cdg";
  if (/\bvolt\b/i.test(text)) return "volt";
  return null;
}

function cleanLocation(line: string): string {
  return line
    .replace(/^(location|site|station|address|charger)\s*[:\-]\s*/i, "")
    .replace(/\bsupercharg(?:er|ing)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,.:;\-]+|[\s,.:;\-]+$/g, "")
    .trim();
}

function isProviderOnly(line: string): boolean {
  return /^(tesla|supercharger|supercharging|sp mobility|sp group|spmobility|volt|cdg|cdg energy|cdg engie|engie|energy|ev charging|charging|receipt|tax invoice|invoice)$/i.test(
    line.trim(),
  );
}

function looksLikeDateLine(line: string): boolean {
  return findDate(line) != null && !PLACE.test(line);
}

function findLocation(lines: string[]): string | null {
  const places = lines
    .map((line) => cleanLocation(line.trim()))
    .filter((line) => line.length >= 4 && line.length <= 60)
    .filter((line) => !isProviderOnly(line))
    .filter((line) => !looksLikeDateLine(line))
    .filter((line) => !/\bk\s*w\s*h\b/i.test(line))
    .filter((line) => !/(?:sgd|s\$|\$)\s*\d/i.test(line))
    .filter((line) => !/\b(total|duration|minutes|mins)\b/i.test(line));
  const addressed = places.filter((line) => PLACE.test(line));
  if (addressed[0]) return addressed[0];
  const named = places.filter(
    (line) =>
      line.split(/\s+/).length >= 2 &&
      (/[A-Z]/.test(line) || /\d/.test(line)) &&
      !/\b(energy|amount|tariff|rate|session|charging|payment|subtotal|idle|tax|gst|invoice|receipt)\b/i.test(line),
  );
  return named[0] ?? null;
}
