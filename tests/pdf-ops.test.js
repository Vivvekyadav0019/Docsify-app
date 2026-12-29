import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument, degrees } from 'pdf-lib';
import { combine, displayedToUnrotated, openPdf } from '../src/core/pdf-ops.js';
import { textToPdf } from '../src/core/convert.js';

async function makePdf(pageCount, rotateAngle = 0) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([400, 600]);
    if (rotateAngle) page.setRotation(degrees(rotateAngle));
  }
  return doc.save();
}

test('openPdf rejects non-PDF bytes', async () => {
  await assert.rejects(() => openPdf(new TextEncoder().encode('not a pdf').buffer));
});

test('combine merges, subsets, and rotates pages accurately', async () => {
  const first = await openPdf((await makePdf(2)).buffer);
  const second = await openPdf((await makePdf(1, 90)).buffer);
  const mergedBytes = await combine([
    { pdf: first, pages: [1, 0], rotations: { 1: 90 } },
    { pdf: second, rotations: { 0: 90 } },
  ]);
  const merged = await PDFDocument.load(mergedBytes);
  assert.equal(merged.getPageCount(), 3);
  assert.equal(merged.getPage(0).getRotation().angle, 90);
  assert.equal(merged.getPage(1).getRotation().angle, 0);
  assert.equal(merged.getPage(2).getRotation().angle, 180);
});

test('displayedToUnrotated handles all four 90-degree rotations', () => {
  const box = { x: 10, y: 20, width: 400, height: 600 };
  assert.deepEqual(displayedToUnrotated(box, 0, 50, 30), [60, 50]);
  assert.deepEqual(displayedToUnrotated(box, 90, 50, 30), [380, 70]);
  assert.deepEqual(displayedToUnrotated(box, 180, 50, 30), [360, 590]);
  assert.deepEqual(displayedToUnrotated(box, 270, 50, 30), [40, 570]);
});

test('textToPdf normalizes non-breaking spaces, ellipsis, and zero-width characters', async () => {
  const bytes = await textToPdf(['Hello\u00a0World\u2026\u200b Test\u2010line']);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
});
