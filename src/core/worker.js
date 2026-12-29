import { combine, openPdf } from './pdf-ops.js';
import { pageSelection } from '../utils/ranges.js';
import { MAX_BYTES, MAX_PAGES } from '../config/limits.js';

function reportProgress(phase, progress) {
  self.postMessage({ type: 'progress', phase, progress });
}

self.onmessage = async ({
  data: { files, mode, selection, separate, pageEdits, lines, stampOptions, signatureDataUrl, signOptions },
}) => {
  try {
    reportProgress('Preparing', 8);
    if (files.reduce((sum, file) => sum + file.size, 0) > MAX_BYTES) {
      throw new Error('Choose files totaling 100 MB or less.');
    }

    if (mode === 'images' || mode === 'scan' || mode === 'docx') {
      const { imagesToPdf, textToPdf } = await import('./convert.js');
      reportProgress('Building PDF', 35);
      const bytes = mode === 'docx'
        ? await textToPdf(lines)
        : await imagesToPdf(files, { fitA4: mode === 'scan' });
      reportProgress('Finalizing', 90);
      const filenames = { scan: 'scan.pdf', images: 'images.pdf', docx: 'document.pdf' };
      self.postMessage({ blob: new Blob([bytes], { type: 'application/pdf' }), filename: filenames[mode] });
      return;
    }

    const groups = [];
    let totalPages = 0;
    for (let i = 0; i < files.length; i++) {
      const bytes = await files[i].arrayBuffer();
      const pdf = await openPdf(bytes);
      totalPages += pdf.getPageCount();
      if (totalPages > MAX_PAGES) {
        throw new Error(`Choose files totaling ${MAX_PAGES} pages or less.`);
      }
      groups.push({ pdf });
      reportProgress('Reading PDF', 15 + Math.round(((i + 1) / files.length) * 30));
    }

    if (mode === 'watermark' || mode === 'numbers') {
      reportProgress('Stamping pages', 60);
      const { stampPdf } = await import('./stamp.js');
      const bytes = await stampPdf(groups[0].pdf, mode, stampOptions, selection);
      reportProgress('Finalizing', 92);
      self.postMessage({
        blob: new Blob([bytes], { type: 'application/pdf' }),
        filename: mode === 'watermark' ? 'watermarked.pdf' : 'numbered.pdf',
      });
      return;
    }

    if (mode === 'sign') {
      reportProgress('Embedding signature', 60);
      const { signPdf } = await import('./protect.js');
      const pageIndex = Number(signOptions?.page ?? 1) - 1;
      const bytes = await signPdf(groups[0].pdf, signatureDataUrl, pageIndex, signOptions?.position ?? 'bottom-right');
      reportProgress('Finalizing', 92);
      self.postMessage({ blob: new Blob([bytes], { type: 'application/pdf' }), filename: 'signed.pdf' });
      return;
    }

    if (mode === 'sanitize') {
      reportProgress('Stripping metadata', 60);
      const { sanitizePdf } = await import('./protect.js');
      const bytes = await sanitizePdf(groups[0].pdf);
      reportProgress('Finalizing', 92);
      self.postMessage({ blob: new Blob([bytes], { type: 'application/pdf' }), filename: 'sanitized.pdf' });
      return;
    }

    if (mode === 'split') {
      const pages = pageSelection(selection || `1-${totalPages}`, totalPages);
      if (separate) {
        reportProgress('Packing ZIP', 60);
        const { zipPages } = await import('./zip.js');
        const blob = await zipPages(groups[0].pdf, pages);
        reportProgress('Finalizing', 92);
        self.postMessage({ blob, filename: 'split-pages.zip' });
        return;
      }
      groups[0].pages = pages;
    }

    if (mode === 'organize') {
      if (!pageEdits?.length) throw new Error('Keep at least one page.');
      groups[0].pages = pageEdits.map(entry => entry.index);
      groups[0].rotations = Object.fromEntries(pageEdits.map(entry => [entry.index, entry.turn]));
    }

    reportProgress('Assembling PDF', 65);
    const bytes = await combine(groups);
    reportProgress('Finalizing', 95);
    const filenames = { merge: 'merged.pdf', split: 'extracted.pdf', organize: 'organized.pdf' };
    self.postMessage({ blob: new Blob([bytes], { type: 'application/pdf' }), filename: filenames[mode] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Processing failed.' });
  }
};
