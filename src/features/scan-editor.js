import { iconMarkup, icons } from '../config/icons.js';
import { fullPage, validCrop } from '../core/scan-geometry.js';
import { decodeImage, renderScanCanvas } from './scan.js';

export async function openScanEditor(dialog, url, initialEdit, grayscale, onSave) {
  const stage = dialog.querySelector('.scan-stage');
  const sourceImg = dialog.querySelector('.scan-source');
  const outline = dialog.querySelector('.scan-outline');
  const handles = [...dialog.querySelectorAll('.scan-corner')];
  const previewBox = dialog.querySelector('.scan-preview');
  const previewBtn = dialog.querySelector('#scan-preview-btn');
  const rotateBtn = dialog.querySelector('#scan-rotate-btn');
  const resetBtn = dialog.querySelector('#scan-reset-btn');
  const saveBtn = dialog.querySelector('#scan-apply-btn');
  const statusEl = dialog.querySelector('#scan-editor-status');

  const controller = new AbortController();
  const { signal } = controller;

  let corners = (initialEdit?.corners ?? fullPage).map(([x, y]) => [x, y]);
  let rotation = initialEdit?.rotation ?? 0;
  let decoded;
  let showingPreview = false;

  const isDefaultCorners = () =>
    corners.every(([x, y], i) => x === fullPage[i][0] && y === fullPage[i][1]);

  const currentEdits = () => ({
    corners: isDefaultCorners() ? undefined : corners.map(([x, y]) => [x, y]),
    rotation,
  });

  function syncOverlay() {
    outline.style.clipPath = `polygon(${corners.map(([x, y]) => `${x * 100}% ${y * 100}%`).join(', ')})`;
    handles.forEach((handle, i) => {
      handle.style.left = `${corners[i][0] * 100}%`;
      handle.style.top = `${corners[i][1] * 100}%`;
    });
    const valid = Boolean(decoded) && validCrop(corners);
    saveBtn.disabled = !valid;
    previewBtn.disabled = !valid;
    statusEl.textContent = !decoded
      ? 'Loading photo…'
      : valid
        ? ''
        : 'Move corners so the edges form a convex shape without crossing.';
  }

  function updateCorner(index, x, y) {
    corners[index] = [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))];
    syncOverlay();
  }

  handles.forEach((handle, index) => {
    const moveToPointer = event => {
      const rect = stage.getBoundingClientRect();
      updateCorner(index, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    };
    handle.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      handle.setPointerCapture(event.pointerId);
    };
    handle.onpointermove = event => {
      if (handle.hasPointerCapture(event.pointerId)) moveToPointer(event);
    };
    handle.onkeydown = event => {
      const deltas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!Object.hasOwn(deltas, event.key)) return;
      event.preventDefault();
      const [dx, dy] = deltas[event.key];
      const step = event.shiftKey ? 0.05 : 0.01;
      updateCorner(index, corners[index][0] + dx * step, corners[index][1] + dy * step);
    };
  });

  function showCropView() {
    showingPreview = false;
    stage.hidden = !decoded;
    previewBox.hidden = true;
    previewBtn.innerHTML = iconMarkup(icons.preview) + '<span>Preview</span>';
    syncOverlay();
  }

  previewBtn.onclick = async () => {
    if (showingPreview) {
      showCropView();
      return;
    }
    showingPreview = true;
    previewBtn.disabled = rotateBtn.disabled = resetBtn.disabled = saveBtn.disabled = true;
    statusEl.textContent = 'Rendering preview…';
    try {
      const canvas = await renderScanCanvas(decoded, currentEdits(), grayscale, signal, 520);
      if (signal.aborted) return;
      stage.hidden = true;
      previewBox.replaceChildren(canvas);
      previewBox.hidden = false;
      previewBtn.innerHTML = iconMarkup(icons.edit) + '<span>Edit corners</span>';
      statusEl.textContent = '';
    } catch (error) {
      if (!signal.aborted) {
        showCropView();
        statusEl.textContent = error.message;
      }
    } finally {
      if (!signal.aborted) {
        previewBtn.disabled = rotateBtn.disabled = resetBtn.disabled = saveBtn.disabled = false;
      }
    }
  };

  rotateBtn.onclick = () => {
    rotation = (rotation + 90) % 360;
    showCropView();
    previewBtn.click();
  };

  resetBtn.onclick = () => {
    corners = fullPage.map(([x, y]) => [x, y]);
    rotation = 0;
    showCropView();
  };

  saveBtn.onclick = () => {
    if (!decoded || !validCrop(corners)) return;
    onSave(currentEdits());
    dialog.close();
  };

  dialog.addEventListener(
    'close',
    () => {
      controller.abort();
      sourceImg.removeAttribute('src');
      previewBox.replaceChildren();
    },
    { once: true }
  );

  showCropView();
  rotateBtn.disabled = resetBtn.disabled = true;
  dialog.showModal();

  try {
    decoded = await decodeImage(url);
    if (signal.aborted) return;
    sourceImg.src = decoded.src;
    stage.style.setProperty('--scan-ratio', String(decoded.naturalWidth / decoded.naturalHeight));
    rotateBtn.disabled = resetBtn.disabled = false;
    showCropView();
  } catch {
    if (!signal.aborted) statusEl.textContent = 'Could not decode this photo. Try another image.';
  }
}
