import test from 'node:test';
import assert from 'node:assert/strict';
import { toHtml, toText } from '../src/utils/mailFormat.js';

const body = '## Dag {klant}\n\nUw **buggy** is *klaar*.\nPrijs: 5 \\* 2\n\n{buggies}';
const values = { klant: '<Jan> **x**', buggies: 'a\nb' };

test('mail format: html has headings, bold, italic; values escaped', () => {
  const html = toHtml(body, values);
  assert.match(html, /<h2[^>]*>Dag &lt;Jan&gt; \*\*x\*\*<\/h2>/);
  assert.match(html, /Uw <strong>buggy<\/strong> is <em>klaar<\/em>\.<br>Prijs: 5 \* 2/);
  assert.match(html, /<p[^>]*>a<br>b<\/p>/);
});

test('mail format: text drops the markers', () => {
  assert.equal(toText(body, values), 'Dag <Jan> **x**\n\nUw buggy is klaar.\nPrijs: 5 * 2\n\na\nb');
});

test('migration: saved {bon} becomes the spelled-out overview', async () => {
  const { splitBon, BON } = await import('../src/migrations/sqlite/31-split-bon.js');
  const out = JSON.parse(splitBon(JSON.stringify({ order_klant: { subject: 'a {bon}', body: 'x\n{bon}' } })));
  assert.equal(out.order_klant.body, `x\n${BON}`);
  assert.equal(out.order_klant.subject, 'a ');
  assert.equal(splitBon('{"k":{"subject":"a","body":"b"}}'), null);
});
