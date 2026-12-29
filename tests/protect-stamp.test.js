import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument, PDFName, degrees } from 'pdf-lib';
import { sanitizePdf, signPdf } from '../src/core/protect.js';
import { stampPdf } from '../src/core/stamp.js';

// 1x1 transparent PNG
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test('sanitizePdf removes trailer Info dictionary and catalog Metadata', async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage([300, 400]);
  pdf.setTitle('Secret Plan');
  pdf.setAuthor('Alice');
  const xmp = pdf.context.stream('<x:xmpmeta/>', { Type: PDFName.of('Metadata'), Subtype: PDFName.of('XML') });
  pdf.catalog.set(PDFName.of('Metadata'), pdf.context.register(xmp));

  const cleanBytes = await sanitizePdf(pdf);
  const reloaded = await PDFDocument.load(cleanBytes, { updateMetadata: false });
  assert.equal(reloaded.context.trailerInfo.Info, undefined);
  assert.equal(reloaded.catalog.get(PDFName.of('Metadata')), undefined);
});

test('signPdf embeds signature on rotated page without error', async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([300, 500]);
  page.setRotation(degrees(90));
  const bytes = await signPdf(pdf, TINY_PNG, 0, 'bottom-right');
  const reloaded = await PDFDocument.load(bytes);
  assert.equal(reloaded.getPageCount(), 1);
  await assert.rejects(() => signPdf(reloaded, 'invalid', 0));
  await assert.rejects(() => signPdf(reloaded, TINY_PNG, 5));
});

test('stampPdf handles watermark and numbering on rotated pages', async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage([400, 600]).setRotation(degrees(180));
  pdf.addPage([400, 600]).setRotation(degrees(270));

  const marked = await stampPdf(pdf, 'watermark', { text: 'DRAFT' }, '1-2');
  const reloaded = await PDFDocument.load(marked);
  const numbered = await stampPdf(reloaded, 'numbers', { start: 5 }, '1-2');
  assert.ok(numbered.byteLength > marked.byteLength);

  await assert.rejects(() => stampPdf(reloaded, 'watermark', { text: '✓' }));
  await assert.rejects(() => stampPdf(reloaded, 'numbers', { start: 0 }));
});
