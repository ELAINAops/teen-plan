/**
 * 够用就好的 HTML 表格解析：只处理 <table>/<tr>/<td>/<th> 和 rowspan/colspan。
 * 教务系统（强智、正方、URP、青果…）的课表基本都能整理成这种二维网格。
 */

export type TableCell = {
  text: string;
  lines: string[];
  colspan: number;
  rowspan: number;
  col: number;
  row: number;
};

export type Table = {
  /** 展开 rowspan/colspan 之后的网格；同一格会在它覆盖的每一行里重复出现 */
  grid: (TableCell | null)[][];
};

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&middot;": "·",
  "&hellip;": "…",
  "&mdash;": "—",
  "&ndash;": "–",
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&[a-z]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity);
}

function cellLines(inner: string): string[] {
  return decodeEntities(
    inner
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h\d)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((line) => line.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function cellText(inner: string): string {
  return cellLines(inner).join(" ");
}

function readSpan(attrs: string, name: string): number {
  const match = attrs.match(new RegExp(`${name}\\s*=\\s*["']?(\\d+)`, "i"));
  if (!match) return 1;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? Math.min(value, 24) : 1;
}

export function parseTables(html: string): Table[] {
  const tables: Table[] = [];
  const tableRegex = /<table\b([^>]*)>([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = tableRegex.exec(html))) {
    const body = tableMatch[2];
    const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    const parsedRows: { cell: TableCell; row: number; col: number }[] = [];
    const grid: (TableCell | null)[][] = [];
    let rowIndex = 0;
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowRegex.exec(body))) {
      const rowHtml = rowMatch[1];
      const cellRegex = /<t([dh])\b([^>]*)>([\s\S]*?)<\/t\1>/gi;
      let cellMatch: RegExpExecArray | null;
      const cells: TableCell[] = [];

      while ((cellMatch = cellRegex.exec(rowHtml))) {
        const attrs = cellMatch[2];
        const inner = cellMatch[3];
        const lines = cellLines(inner);
        cells.push({
          text: lines.join(" "),
          lines,
          colspan: readSpan(attrs, "colspan"),
          rowspan: readSpan(attrs, "rowspan"),
          row: -1,
          col: -1,
        });
      }
      if (!cells.length) continue;

      if (!grid[rowIndex]) grid[rowIndex] = [];
      let cursor = 0;
      for (const cell of cells) {
        while (grid[rowIndex][cursor]) cursor += 1;
        cell.row = rowIndex;
        cell.col = cursor;
        for (let dr = 0; dr < cell.rowspan; dr += 1) {
          const targetRow = rowIndex + dr;
          if (!grid[targetRow]) grid[targetRow] = [];
          for (let dc = 0; dc < cell.colspan; dc += 1) {
            grid[targetRow][cursor + dc] = cell;
          }
        }
        parsedRows.push({ cell, row: rowIndex, col: cursor });
        cursor += cell.colspan;
      }
      rowIndex += 1;
    }

    if (grid.length) tables.push({ grid });
  }

  return tables;
}
