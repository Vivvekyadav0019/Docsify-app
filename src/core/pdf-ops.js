import { PDFDocument, degrees } from 'pdf-lib';
import { MAX_PAGES } from '../config/limits.js';

export async function openPdf(bytes) {
  const header = new TextDecoder().decode(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 1024)));
  if (!header.includes('%PDF-')) {
    throw new Error('Choose a valid PDF file.');
  }
  let pdf;
  let count;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    count = pdf.getPageCount();
  } catch {
    throw new Error('This PDF is damaged, encrypted, or unsupported. Try an unlocked copy.');
  }
  if (!count || count > MAX_PAGES) {
    throw new Error(`Each PDF must contain between 1 and ${MAX_PAGES} pages.`);
  }
  return pdf;
}

export async function combine(groups) {
  const output = await PDFDocument.create();
  for (const { pdf, pages, rotations } of groups) {
    const indices = pages ?? pdf.getPageIndices();
    const copied = await output.copyPages(pdf, indices);
    for (const [offset, page] of copied.entries()) {
      const turn = rotations?.[indices[offset]] ?? 0;
      if (turn) {
        page.setRotation(degrees((page.getRotation().angle + turn) % 360));
      }
      output.addPage(page);
    }
  }
  return output.save();
}

export function normalizeRotation(angle) {
  return ((angle % 360) + 360) % 360;
}

export function displayedToUnrotated(box, angle, x, y) {
  switch (angle) {
    case 90:
      return [box.x + (box.width - y), box.y + x];
    case 180:
      return [box.x + (box.width - x), box.y + (box.height - y)];
    case 270:
      return [box.x + y, box.y + (box.height - x)];
    default:
      return [box.x + x, box.y + y];
  }
}
