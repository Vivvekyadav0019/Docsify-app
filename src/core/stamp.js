import { StandardFonts, degrees, rgb } from 'pdf-lib';
import { pageSelection } from '../utils/ranges.js';
import { displayedToUnrotated, normalizeRotation } from './pdf-ops.js';

export async function stampPdf(pdf, mode, options = {}, range = '') {
  const count = pdf.getPageCount();
  const indices = pageSelection(range || `1-${count}`, count);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const text = options.text?.trim() ?? '';
  const start = Number(options.start);

  if (mode === 'watermark' && (!text || text.length > 80)) {
    throw new Error('Enter watermark text between 1 and 80 characters.');
  }
  if (mode === 'numbers' && (!Number.isInteger(start) || start < 1 || start > 99999)) {
    throw new Error('Choose a starting page number from 1 to 99999.');
  }
  if (mode === 'watermark') {
    try {
      font.encodeText(text);
    } catch {
      throw new Error('Watermarks currently support Western European characters.');
    }
  }

  for (const [offset, index] of indices.entries()) {
    const page = pdf.getPage(index);
    const box = page.getCropBox();
    const angle = normalizeRotation(page.getRotation().angle);
    if (![0, 90, 180, 270].includes(angle)) {
      throw new Error('This PDF uses a non-standard rotation angle. Use an upright copy.');
    }
    const turned = angle === 90 || angle === 270;
    const width = turned ? box.height : box.width;
    const height = turned ? box.width : box.height;
    const value = mode === 'watermark' ? text : String(start + offset);
    const baseSize = mode === 'watermark' ? 42 : 12;
    const size = Math.min(baseSize, (width * 0.8) / font.widthOfTextAtSize(value, 1), height * 0.08);
    const textWidth = font.widthOfTextAtSize(value, size);

    const displayX = (width - textWidth) / 2;
    const displayY = mode === 'watermark'
      ? (height - size) / 2
      : Math.min(24, height * 0.08);
    const [x, y] = displayedToUnrotated(box, angle, displayX, displayY);

    page.drawText(value, {
      x,
      y,
      size,
      font,
      color: rgb(0.08, 0.24, 0.25),
      opacity: mode === 'watermark' ? 0.24 : 0.92,
      rotate: degrees(angle),
    });
  }

  return pdf.save();
}
