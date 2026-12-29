import { iconMarkup, icons } from '../config/icons.js';

async function saveViaPicker(file) {
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  const labels = { '.pdf': 'PDF document', '.docx': 'Word document', '.zip': 'ZIP archive' };
  const handle = await window.showSaveFilePicker({
    suggestedName: file.name,
    types: [{ description: labels[ext] || 'Document', accept: { [file.type]: [ext] } }],
  });

  let writable;
  try {
    writable = await handle.createWritable();
    await writable.write(file);
    await writable.close();
    return handle.name || file.name;
  } catch (error) {
    if (writable) await writable.abort().catch(() => {});
    throw error;
  }
}

function canShareFiles(file) {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
  } catch {
    return false;
  }
}

export function bindDelivery({ getResult, getFile, downloadLink, nameInput, browseButton }) {
  const saveBtn = document.getElementById('save-file-btn');
  const shareBtn = document.getElementById('share-file-btn');
  const statusEl = document.getElementById('delivery-status');
  const shareDialog = document.getElementById('share-dialog');
  const fallbackLink = document.getElementById('share-fallback-download');
  const panel = document.getElementById('save-panel');
  let active;

  const announce = (msg, isError = false) => {
    statusEl.textContent = msg;
    statusEl.classList.toggle('error', isError);
  };

  const syncButtons = () => {
    const busy = Boolean(active);
    const hasPicker = typeof window.showSaveFilePicker === 'function';
    saveBtn.hidden = !hasPicker;
    saveBtn.disabled = shareBtn.disabled = nameInput.disabled = busy;
    downloadLink.setAttribute('aria-disabled', String(busy));
    downloadLink.className = hasPicker ? 'btn btn-outline' : 'btn btn-primary';
    saveBtn.innerHTML = iconMarkup(icons.save) + `<span>${active?.kind === 'save' ? 'Saving…' : 'Save as…'}</span>`;
    shareBtn.innerHTML = iconMarkup(icons.share) + `<span>${active?.kind === 'share' ? 'Sharing…' : 'Share'}</span>`;
    panel.setAttribute('aria-busy', String(busy));
  };

  const openFallback = (file, message) => {
    document.getElementById('share-filename').textContent = file.name;
    document.getElementById('share-message').textContent =
      message || 'Download this file and attach it in your mail or messaging app.';
    fallbackLink.href = downloadLink.href;
    fallbackLink.download = file.name;
    if (!shareDialog.open) shareDialog.showModal();
  };

  downloadLink.addEventListener('click', event => {
    if (active || !getResult()) event.preventDefault();
    else announce('Download started.');
  });

  fallbackLink.addEventListener('click', () => {
    announce('Download started. Attach the saved file in your app.');
  });

  shareDialog.addEventListener('close', () => {
    (getResult() ? shareBtn : browseButton).focus();
  });

  saveBtn.addEventListener('click', async () => {
    const result = getResult();
    if (!result || active) return;
    const file = getFile();
    const task = { result, kind: 'save' };
    active = task;
    syncButtons();
    announce('Choose a destination folder…');
    try {
      const savedName = await saveViaPicker(file);
      if (active === task && getResult() === result) {
        const ext = file.name.slice(file.name.lastIndexOf('.'));
        if (savedName.toLowerCase().endsWith(ext.toLowerCase())) {
          nameInput.value = savedName.slice(0, -ext.length);
          nameInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        announce(`Saved as ${savedName}.`);
      }
    } catch (error) {
      if (active === task && getResult() === result) {
        const canceled = error.name === 'AbortError';
        announce(canceled ? 'Save canceled — your file is still ready.' : 'Could not save there. Try Download.', !canceled);
      }
    } finally {
      if (active === task) {
        active = undefined;
        syncButtons();
      }
    }
  });

  shareBtn.addEventListener('click', async () => {
    const result = getResult();
    if (!result || active) return;
    const file = getFile();
    if (!canShareFiles(file)) {
      openFallback(file);
      return;
    }
    const task = { result, kind: 'share' };
    active = task;
    syncButtons();
    announce('Opening share sheet…');
    try {
      await navigator.share({ files: [file] });
      if (active === task && getResult() === result) announce('Shared successfully.');
    } catch (error) {
      if (active === task && getResult() === result) {
        if (error.name === 'AbortError') announce('Share canceled — your file is still ready.');
        else openFallback(file, 'Share sheet unavailable. Download the file to share it manually.');
      }
    } finally {
      if (active === task) {
        active = undefined;
        syncButtons();
      }
    }
  });

  return {
    refresh: syncButtons,
    reset() {
      active = undefined;
      announce('');
      if (shareDialog.open) shareDialog.close();
      fallbackLink.removeAttribute('href');
      syncButtons();
    },
  };
}
