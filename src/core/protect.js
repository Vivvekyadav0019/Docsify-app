import { PDFName, degrees } from 'pdf-lib';
import { displayedToUnrotated, normalizeRotation } from './pdf-ops.js';

export async function sanitizePdf(pdf) {
  const info = pdf.context.trailerInfo.Info;
  if (info) pdf.context.delete(info);
  pdf.context.trailerInfo.Info = undefined;

  const metadata = pdf.catalog.get(PDFName.of('Metadata'));
  if (metadata) pdf.context.delete(metadata);
  pdf.catalog.delete(PDFName.of('Metadata'));

  return pdf.save();
}

export async function signPdf(pdf, signatureDataUrl, pageIndex = 0, position = 'bottom-right') {
  const count = pdf.getPageCount();
  const targetIndex = Number(pageIndex);
  if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= count) {
    throw new Error(`Choose a page from 1 to ${count}.`);
  }
  if (!signatureDataUrl || !signatureDataUrl.startsWith('data:image/png;base64,')) {
    throw new Error('Draw a valid signature before applying.');
  }

  const base64 = signatureDataUrl.slice('data:image/png;base64,'.length);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const page = pdf.getPage(targetIndex);
  const box = page.getCropBox();
  const angle = normalizeRotation(page.getRotation().angle);
  if (![0, 90, 180, 270].includes(angle)) {
    throw new Error('This PDF uses a non-standard rotation angle. Use an upright copy.');
  }
  const turned = angle === 90 || angle === 270;
  const width = turned ? box.height : box.width;
  const height = turned ? box.width : box.height;

  const image = await pdf.embedPng(bytes);
  const margin = Math.min(36, width * 0.1, height * 0.1);
  const scale = Math.min(
    180 / image.width,
    (width - margin * 2) / image.width,
    (height - margin * 2) / image.height
  );
  const targetWidth = image.width * scale;
  const targetHeight = image.height * scale;

  let displayX = margin;
  let displayY = margin;
  if (position === 'bottom-right') {
    displayX = width - targetWidth - margin;
  } else if (position === 'bottom-center') {
    displayX = (width - targetWidth) / 2;
  } else if (position === 'center') {
    displayX = (width - targetWidth) / 2;
    displayY = (height - targetHeight) / 2;
  }

  const [x, y] = displayedToUnrotated(box, angle, displayX, displayY);
  page.drawImage(image, {
    x,
    y,
    width: targetWidth,
    height: targetHeight,
    rotate: degrees(angle),
  });

  return pdf.save();
}
