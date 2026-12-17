// Formatting in mail bodies, as the editor saves it. Per line:
//   "# ", "## ", "### "  heading (large, medium, small)
//   **bold**, *italic*   inline; \* \# \\ are literal characters
// Placeholder values are filled in after formatting, so they are never formatted themselves.

const PLACEHOLDER = /\{(\w+)\}/g;
const HEADING = /^(#{1,3}) /;

/** Text pieces of one line with their bold/italic state. */
export function parseInline(line) {
  const parts = [];
  let text = '';
  let bold = false;
  let italic = false;
  const flush = () => {
    if (text) parts.push({ text, bold, italic });
    text = '';
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '\\' && i + 1 < line.length) text += line[++i];
    // "***" with only italic open: close italic, then bold
    else if (c === '*' && line[i + 1] === '*' && !(italic && !bold && line[i + 2] === '*')) {
      flush();
      bold = !bold;
      i++;
    } else if (c === '*') {
      flush();
      italic = !italic;
    } else text += c;
  }
  flush();
  return parts;
}

/** Lines as { level (0 = normal text), parts }. */
export function parseBody(body) {
  return body.split('\n').map((line) => {
    const m = HEADING.exec(line);
    return m ? { level: m[1].length, parts: parseInline(line.slice(m[0].length)) } : { level: 0, parts: parseInline(line) };
  });
}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const fill = (text, values) => text.replace(PLACEHOLDER, (_, name) => values[name] ?? '');

const fillHtml = (text, values) => escapeHtml(text).replace(PLACEHOLDER, (_, name) => escapeHtml(values[name] ?? '').replace(/\n/g, '<br>'));

const HEADING_SIZE = { 1: '24px', 2: '20px', 3: '17px' };

/** The mail as HTML. */
export function toHtml(body, values = {}) {
  const out = [];
  let paragraph = [];
  const endParagraph = () => {
    if (paragraph.length) out.push(`<p style="margin:0 0 1em">${paragraph.join('<br>')}</p>`);
    paragraph = [];
  };
  for (const { level, parts } of parseBody(body)) {
    const html = parts.map(({ text, bold, italic }) => {
      let s = fillHtml(text, values);
      if (italic) s = `<em>${s}</em>`;
      if (bold) s = `<strong>${s}</strong>`;
      return s;
    }).join('');
    if (level) {
      endParagraph();
      out.push(`<h${level} style="margin:0 0 0.5em;font-size:${HEADING_SIZE[level]}">${html}</h${level}>`);
    } else if (!html) endParagraph();
    else paragraph.push(html);
  }
  endParagraph();
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222">${out.join('\n')}</div>`;
}

/** The mail as plain text: markers removed. */
export const toText = (body, values = {}) =>
  parseBody(body).map(({ parts }) => fill(parts.map((p) => p.text).join(''), values)).join('\n');
