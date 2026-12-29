import { cropSize, pageProjection, validCrop } from '../core/scan-geometry.js';

const MAX_SCAN_SIDE = 2400;

export async function decodeImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function createSurface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('This browser cannot prepare scanned images.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

async function perspectiveWarp(sourceCanvas, sourceCtx, corners, signal) {
  if (!validCrop(corners)) {
    throw new Error('Adjust the corners so the page forms a non-crossing convex shape.');
  }
  const { width: srcW, height: srcH } = sourceCanvas;
  const [dstW, dstH] = cropSize(corners, srcW, srcH).map(size => Math.max(1, size));
  const out = createSurface(dstW, dstH);
  const srcPixels = sourceCtx.getImageData(0, 0, srcW, srcH).data;
  const dstImage = out.ctx.createImageData(dstW, dstH);
  const { a, b, c, d, e, f, g, h: k } = pageProjection(corners);

  for (let row = 0; row < dstH; row++) {
    if (row % 96 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
      signal.throwIfAborted();
    }
    const v = (row + 0.5) / dstH;
    for (let col = 0; col < dstW; col++) {
      const u = (col + 0.5) / dstW;
      const denom = g * u + k * v + 1;
      const sx = Math.min(srcW - 1, Math.max(0, ((a * u + b * v + c) / denom) * srcW - 0.5));
      const sy = Math.min(srcH - 1, Math.max(0, ((d * u + e * v + f) / denom) * srcH - 0.5));

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(x0 + 1, srcW - 1);
      const y1 = Math.min(y0 + 1, srcH - 1);
      const wx = sx - x0;
      const wy = sy - y0;
      const outIdx = (row * dstW + col) * 4;

      for (let ch = 0; ch < 3; ch++) {
        const top = srcPixels[(y0 * srcW + x0) * 4 + ch] * (1 - wx) + srcPixels[(y0 * srcW + x1) * 4 + ch] * wx;
        const bot = srcPixels[(y1 * srcW + x0) * 4 + ch] * (1 - wx) + srcPixels[(y1 * srcW + x1) * 4 + ch] * wx;
        dstImage.data[outIdx + ch] = top * (1 - wy) + bot * wy;
      }
      dstImage.data[outIdx + 3] = 255;
    }
  }

  out.ctx.putImageData(dstImage, 0, 0);
  return out;
}

export async function renderScanCanvas(image, edit, grayscale, signal, maxSide = MAX_SCAN_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const initial = createSurface(Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale));
  initial.ctx.drawImage(image, 0, 0, initial.canvas.width, initial.canvas.height);

  let current = initial;
  try {
    if (edit?.corners) {
      current = await perspectiveWarp(initial.canvas, initial.ctx, edit.corners, signal);
    }

    const angle = edit?.rotation ?? 0;
    if (angle) {
      const { width, height } = current.canvas;
      const swapped = angle % 180 !== 0;
      const rotated = createSurface(swapped ? height : width, swapped ? width : height);
      rotated.ctx.translate(rotated.canvas.width / 2, rotated.canvas.height / 2);
      rotated.ctx.rotate((angle * Math.PI) / 180);
      rotated.ctx.drawImage(current.canvas, -width / 2, -height / 2);
      current.canvas.width = 0;
      current.canvas.height = 0;
      current = rotated;
    }

    if (grayscale) {
      const imageData = current.ctx.getImageData(0, 0, current.canvas.width, current.canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.213 * data[i] + 0.715 * data[i + 1] + 0.072 * data[i + 2];
        data[i] = data[i + 1] = data[i + 2] = lum;
      }
      current.ctx.putImageData(imageData, 0, 0);
    }

    return current.canvas;
  } catch (error) {
    current.canvas.width = 0;
    current.canvas.height = 0;
    throw error;
  } finally {
    if (current !== initial) {
      initial.canvas.width = 0;
      initial.canvas.height = 0;
    }
  }
}

export async function prepareScanPages(files, edits, grayscale, signal, onPage) {
  const blobs = [];
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    onPage?.(index + 1);
    const url = URL.createObjectURL(file);
    let canvas;
    try {
      let image;
      try {
        image = await decodeImage(url);
      } catch {
        throw new Error(`Page ${index + 1} could not be decoded. Choose a valid JPG or PNG photo.`);
      }
      signal.throwIfAborted();
      canvas = await renderScanCanvas(image, edits[index], grayscale, signal);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (blob?.type !== 'image/jpeg') {
        throw new Error(`Could not encode scan page ${index + 1}.`);
      }
      blobs.push(blob);
    } finally {
      URL.revokeObjectURL(url);
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }
  signal.throwIfAborted();
  return blobs;
}
