/** one csv line -> fields. skips the slow path when theres no quotes, which is 99% of stop_times */
export function splitCsv(line: string): string[] {
  if (line.indexOf('"') === -1) return line.split(",");
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export type Row = (key: string) => string;

/** calls fn for every row. `row("stop_id")` looks the column up by header name */
export async function eachRow(lines: AsyncIterable<string>, fn: (row: Row) => void): Promise<number> {
  let head: Map<string, number> | null = null;
  let cells: string[] = [];
  let n = 0;
  const row: Row = (k) => {
    const i = head?.get(k);
    return i === undefined ? "" : (cells[i] ?? "").trim();
  };
  for await (const raw of lines) {
    if (!raw) continue;
    if (!head) {
      head = new Map(splitCsv(raw.replace(/^\uFEFF/, "")).map((h, i) => [h.trim(), i]));
      continue;
    }
    cells = splitCsv(raw);
    fn(row);
    n++;
  }
  return n;
}
