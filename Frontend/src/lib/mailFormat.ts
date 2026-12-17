// Mail body format, same as Backend/src/utils/mailFormat.js:
// per line "# "/"## "/"### " = heading; **bold**, *italic*; \* \# \\ literal.

type Part = { text: string; bold: boolean; italic: boolean };

function parseInline(line: string): Part[] {
  const parts: Part[] = [];
  let text = "";
  let bold = false;
  let italic = false;
  const flush = (): void => {
    if (text) parts.push({ text, bold, italic });
    text = "";
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "\\" && i + 1 < line.length) text += line[++i];
    // "***" with only italic open: close italic, then bold
    else if (c === "*" && line[i + 1] === "*" && !(italic && !bold && line[i + 2] === "*")) {
      flush();
      bold = !bold;
      i++;
    } else if (c === "*") {
      flush();
      italic = !italic;
    } else text += c;
  }
  flush();
  return parts;
}

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Stored body → editor HTML: one block per line. */
export function bodyToHtml(body: string): string {
  return body
    .split("\n")
    .map((line) => {
      const m = /^(#{1,3}) /.exec(line);
      const tag = m ? `h${m[1].length}` : "div";
      const inner = parseInline(m ? line.slice(m[0].length) : line)
        .map(({ text, bold, italic }) => {
          let s = escapeHtml(text);
          if (italic) s = `<i>${s}</i>`;
          if (bold) s = `<b>${s}</b>`;
          return s;
        })
        .join("");
      return `<${tag}>${inner || "<br>"}</${tag}>`;
    })
    .join("");
}

const escapeText = (s: string): string => s.replace(/[\\*]/g, "\\$&");

const isBold = (el: HTMLElement): boolean =>
  el.tagName === "B" || el.tagName === "STRONG" || Number(el.style.fontWeight) >= 600 || el.style.fontWeight === "bold";
const isItalic = (el: HTMLElement): boolean =>
  el.tagName === "I" || el.tagName === "EM" || el.style.fontStyle === "italic";

const BLOCKS = new Set(["DIV", "P", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "UL", "OL", "BLOCKQUOTE"]);

/** Editor DOM → stored body. */
export function editorToBody(root: HTMLElement): string {
  const lines: { level: number; parts: Part[] }[] = [];
  let line: { level: number; parts: Part[] } | null = null;
  const current = (level: number) => (line ??= (lines.push({ level, parts: [] }), lines[lines.length - 1]));
  const endLine = (): void => {
    line = null;
  };

  const walk = (node: Node, bold: boolean, italic: boolean, level: number): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? "").replace(/\u00a0/g, " ").replace(/\n/g, "");
      if (text) current(level).parts.push({ text, bold, italic });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      // A trailing <br> in a block only holds the caret
      const parent = node.parentElement;
      if (!(parent !== root && parent?.lastChild === node && line)) current(level);
      endLine();
      return;
    }
    const block = BLOCKS.has(node.tagName);
    const heading = /^H([1-6])$/.exec(node.tagName);
    const lvl = heading ? Math.min(3, Number(heading[1])) : block ? 0 : level;
    if (block) endLine();
    const before = lines.length;
    for (const child of node.childNodes) walk(child, bold || isBold(node), italic || isItalic(node), lvl);
    // An empty block is an empty line
    if (block && lines.length === before && !line) current(lvl);
    if (block) endLine();
  };
  for (const child of root.childNodes) walk(child, false, false, 0);

  return lines
    .map(({ level, parts }) => {
      // Merge neighbours with the same style, then wrap each run
      const runs: Part[] = [];
      for (const p of parts) {
        const last = runs[runs.length - 1];
        if (last && last.bold === p.bold && last.italic === p.italic) last.text += p.text;
        else runs.push({ ...p });
      }
      const out = runs
        .map(({ text, bold, italic }) => {
          let s = escapeText(text);
          if (/^\s*$/.test(text)) return s;
          if (italic) s = `*${s}*`;
          if (bold) s = `**${s}**`;
          return s;
        })
        .join("");
      return level ? `${"#".repeat(level)} ${out}` : out.replace(/^(#{1,3}) /, "\\$1 ");
    })
    .join("\n")
    .replace(/\s+$/, "");
}
