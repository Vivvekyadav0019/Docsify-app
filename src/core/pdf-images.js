import JSZip from 'jszip';
import { MAX_BYTES, MAX_RASTER_PAGES } from '../config/limits.js';
import { pageSelection } from '../utils/ranges.js';
import { renderPageBlob, withPdf } from './pdf-renderer.js';

export function pdfToImages(bytes, signal, range, mimeType = 'image/png') {
  return withPdf(bytes, signal, async pdf => {
    const pages = pageSelection(range || `1-${pdf.numPages}`, pdf.numPages);
    if (pages.length > MAX_RASTER_PAGES) {
      throw new Error(`Export up to ${MAX_RASTER_PAGES} pages at a time. Enter a smaller range.`);
    }
    const zip = new JSZip();
    const ext = mimeType === 'image/png' ? 'png' : 'jpg';
    let totalSize = 0;

    for (const index of pages) {
      const blob = await renderPageBlob(pdf, index, 1600, signal, mimeType);
      totalSize += blob.size;
      if (totalSize > MAX_BYTES) {
        throw new Error('The exported images exceed 100 MB. Try fewer pages or switch to JPG.');
      }
      zip.file(`page-${String(index + 1).padStart(3, '0')}.${ext}`, await blob.arrayBuffer());
    }
    return zip.generateAsync({ type: 'blob' });
  });
}

export function compressScan(bytes, signal, originalSize) {
  return withPdf(bytes, signal, async pdf => {
    if (pdf.numPages > MAX_RASTER_PAGES) {
      throw new Error(`Compress a scan with up to ${MAX_RASTER_PAGES} pages.`);
    }
    const { PDFDocument } = await import('pdf-lib');
    const output = await PDFDocument.create();
    let encodedSize = 0;

    for (let index = 0; index < pdf.numPages; index++) {
      const sourcePage = await pdf.getPage(index + 1);
      const { width, height } = sourcePage.getViewport({ scale: 1 });
      const blob = await renderPageBlob(pdf, index, 1200, signal, 'image/jpeg', 0.63);
      encodedSize += blob.size;
      if (encodedSize >= originalSize) {
        throw new Error('This PDF is already compact — compressing it would not reduce its size.');
      }
      const image = await output.embedJpg(await blob.arrayBuffer());
      output.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    }

    const compressed = await output.save();
    if (compressed.byteLength >= originalSize) {
      throw new Error('This PDF is already compact — compressing it would not reduce its size.');
    }
    return new Blob([compressed], { type: 'application/pdf' });
  });
}
