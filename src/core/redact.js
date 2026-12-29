import { PDFDocument } from 'pdf-lib';
import { MAX_BYTES, MAX_RASTER_PAGES } from '../config/limits.js';
import { pageSelection } from '../utils/ranges.js';
import { renderPageBlob, withPdf } from './pdf-renderer.js';
import { sanitizePdf } from './protect.js';

export function redactPdf(bytes, signal, range = '', label = '') {
  return withPdf(bytes, signal, async pdf => {
    if (pdf.numPages > MAX_RASTER_PAGES) {
      throw new Error(`Redact & Blackout supports up to ${MAX_RASTER_PAGES} pages. Split a larger PDF first.`);
    }
    const selected = new Set(pageSelection(range || `1-${pdf.numPages}`, pdf.numPages));
    const output = await PDFDocument.create();
    const trimmedLabel = label.trim();
    let encodedSize = 0;

    for (let index = 0; index < pdf.numPages; index++) {
      signal.throwIfAborted();
      const source = await pdf.getPage(index + 1);
      const { width, height } = source.getViewport({ scale: 1 });

      const pngBlob = await renderPageBlob(pdf, index, 2000, signal, 'image/png', 1, canvas => {
        if (!selected.has(index)) return;
        const ctx = canvas.getContext('2d');
        const scaleX = canvas.width / width;
        const scaleY = canvas.height / height;
        const margin = Math.min(36, width * 0.1, height * 0.1);
        const bandHeight = Math.min(36, height - margin * 2);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(margin * scaleX, margin * scaleY, (width - margin * 2) * scaleX, bandHeight * scaleY);

        if (trimmedLabel) {
          ctx.fillStyle = '#f8fafc';
          ctx.font = `600 ${Math.min(11, bandHeight / 2) * scaleY}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            trimmedLabel,
            canvas.width / 2,
            (margin + bandHeight / 2) * scaleY,
            (width - margin * 3) * scaleX
          );
        }
      });

      signal.throwIfAborted();
      encodedSize += pngBlob.size;
      if (encodedSize > MAX_BYTES) {
        throw new Error('The redacted PDF exceeds 100 MB. Try a smaller document.');
      }
      const image = await output.embedPng(await pngBlob.arrayBuffer());
      output.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    }

    const result = await sanitizePdf(output);
    signal.throwIfAborted();
    if (result.byteLength > MAX_BYTES) {
      throw new Error('The redacted PDF exceeds 100 MB. Try a smaller document.');
    }
    return new Blob([result], { type: 'application/pdf' });
  });
}
