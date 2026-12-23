// Lines pasted where one is typed (D686, D689): as text has them, one inside another by how far it stands in, with or
// without a dash, a dot or a number before it.

export interface PastedLine { text: string; /** 0: on top. */ depth: number }

const DASH = /^(?:[-*+•◦▪‣·–—]\s+|\[[ xX]?\]\s*)+/, NUMBER = /^(?:\d{1,3}|[a-zA-Z])[.)]\s+(?=\S)/;
export function readPasted(text: string): PastedLine[] {
  const rows = text.replace(/\u00a0/g, ' ').split(/\r?\n/).filter((l) => l.trim());
  // (Numbers before them are their numbers only where every line has one: "12. May 1240" is a date.)
  const numbered = rows.length > 1 && rows.every((l) => NUMBER.test(l.trim().replace(DASH, '')));
  const open: number[] = [];
  return rows.flatMap((l) => {
    const lead = /^\s*/.exec(l)![0], at = [...lead].reduce((n, c) => (c === '\t' ? n + 4 - (n % 4) : n + 1), 0);
    let t = l.slice(lead.length).trimEnd().replace(DASH, '');
    if (numbered) t = t.replace(NUMBER, '');
    if (!t.trim()) return [];
    while (open.length && open[open.length - 1] > at) open.pop();
    if (!open.length || open[open.length - 1] < at) open.push(at);
    return [{ text: t, depth: open.length - 1 }];
  });
}
