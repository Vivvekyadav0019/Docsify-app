import { PDFDocument, StandardFonts } from 'pdf-lib';
import { MAX_PAGES } from '../config/limits.js';

export async function imagesToPdf(files, { fitA4 = false } = {}) {
  const pdf = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let image;
    try {
      const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
      image = isJpeg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
    } catch {
      throw new Error('Choose valid JPG or PNG images.');
    }
    const [a4Width, a4Height] = image.width > image.height ? [842, 595] : [595, 842];
    const scale = fitA4
      ? Math.min((a4Width - 36) / image.width, (a4Height - 36) / image.height)
      : Math.min(1, 1200 / Math.max(image.width, image.height));
    const { width, height } = image.scale(scale);
    const page = pdf.addPage(fitA4 ? [a4Width, a4Height] : [width, height]);
    page.drawImage(image, {
      x: (page.getWidth() - width) / 2,
      y: (page.getHeight() - height) / 2,
      width,
      height,
    });
  }
  return pdf.save();
}

function normalizePlainText(value) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2212/g, '-');
}

export async function textToPdf(lines) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 46;
  const maxWidth = pageWidth - marginX * 2;
  const fontSize = 11;
  const lineHeight = 15;

  let page;
  let y = 0;

  for (const rawLine of lines) {
    const line = normalizePlainText(rawLine);
    if (line.trim()) {
      try {
        font.encodeText(line);
      } catch {
        throw new Error('Plain-text PDF export supports Western European characters. Use Word or LibreOffice for other scripts.');
      }
    }
    let start = 0;
    do {
      let end = start;
      while (end < line.length && font.widthOfTextAtSize(line.slice(start, end + 1), fontSize) <= maxWidth) {
        end++;
      }
      if (end < line.length) {
        const space = line.lastIndexOf(' ', end);
        if (space > start) end = space + 1;
      }
      if (y < 46) {
        if (pdf.getPageCount() >= MAX_PAGES) {
          throw new Error(`The exported PDF would exceed ${MAX_PAGES} pages.`);
        }
        page = pdf.addPage([pageWidth, pageHeight]);
        y = pageHeight - 46;
      }
      page.drawText(line.slice(start, end).trimEnd(), {
        x: marginX,
        y,
        size: fontSize,
        font,
      });
      y -= lineHeight;
      start = end;
    } while (start < line.length);
    y -= 4;
  }

  return pdf.save();
}
