export type LineRange = Readonly<{
  from: number;
  to: number;
}>;

export function normalizeRange(range: LineRange): LineRange {
  const from = Math.max(1, Math.min(range.from, range.to));
  const to = Math.max(1, Math.max(range.from, range.to));
  return { from, to };
}

export function isLineInRange(line: number, range: LineRange): boolean {
  return line >= range.from && line <= range.to;
}

export function findRangeAtLine(line: number, ranges: readonly LineRange[]): LineRange | null {
  for (const r of ranges) {
    if (isLineInRange(line, r)) return r;
  }
  return null;
}

export function mergeRanges(ranges: readonly LineRange[]): LineRange[] {
  const sorted = [...ranges]
    .map(normalizeRange)
    .sort((a, b) => (a.from === b.from ? a.to - b.to : a.from - b.from));

  const out: LineRange[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (!last) {
      out.push(r);
      continue;
    }
    if (r.from <= last.to + 1) {
      out[out.length - 1] = { from: last.from, to: Math.max(last.to, r.to) };
      continue;
    }
    out.push(r);
  }
  return out;
}

export function serializeRanges(ranges: readonly LineRange[]): string {
  return mergeRanges(ranges)
    .map((r) => `${r.from}:${r.to}`)
    .join(',');
}

export function parseRanges(input: string): LineRange[] | null {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const ranges: LineRange[] = [];
  for (const p of parts) {
    const [aRaw, bRaw, ...rest] = p.split(':').map((x) => x.trim());
    if (!aRaw || !bRaw || rest.length > 0) return null;
    const a = Number(aRaw);
    const b = Number(bRaw);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    if (!Number.isInteger(a) || !Number.isInteger(b)) return null;
    ranges.push(normalizeRange({ from: a, to: b }));
  }
  return mergeRanges(ranges);
}
