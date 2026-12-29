import assert from 'node:assert/strict';
import test from 'node:test';
import { formatFileSize, outputFilename } from '../src/utils/filenames.js';

test('outputFilename sanitizes invalid characters and preserves extension', () => {
  assert.equal(outputFilename('q4:report/draft?.pdf.pdf', 'merged.pdf'), 'q4-report-draft-.pdf');
});

test('outputFilename prefixes Windows reserved device names', () => {
  assert.equal(outputFilename('CON', 'document.pdf'), '_CON.pdf');
  assert.equal(outputFilename('nul.txt', 'document.pdf'), '_nul.txt.pdf');
});

test('outputFilename falls back when blank', () => {
  assert.equal(outputFilename('   ...  ', 'watermarked.pdf'), 'watermarked.pdf');
});

test('formatFileSize formats bytes, KB, and MB', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1500), '2 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024 + 100), '2.0 MB');
});
