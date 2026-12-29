import { Document, Packer, Paragraph } from 'docx';
import { withPdf } from './pdf-renderer.js';

export function pdfToWord(bytes, signal) {
  return withPdf(bytes, signal, async pdf => {
    const paragraphs = [];
    let hasText = false;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      signal.throwIfAborted();
      const page = await pdf.getPage(pageNumber);
      const { items } = await page.getTextContent();
      const text = items
        .map(item => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
        .join('');
      if (text.trim()) hasText = true;
      const lines = text.trimEnd().split('\n');
      lines.forEach((line, index) => {
        paragraphs.push(new Paragraph({ text: line, pageBreakBefore: pageNumber > 1 && index === 0 }));
      });
      page.cleanup();
    }

    if (!hasText) {
      throw new Error('This PDF contains no selectable text. Use a text-based PDF or run OCR first.');
    }
    return Packer.toBlob(new Document({ sections: [{ children: paragraphs }] }));
  });
}
