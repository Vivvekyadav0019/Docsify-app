const MAX_CAPTURE_SIDE = 2400;

async function grabFrame(video) {
  const scale = Math.min(1, MAX_CAPTURE_SIDE / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  try {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Camera capture unavailable.');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.93));
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export function bindCamera({ dialog, openButton, devicePicker, galleryPicker, onCapture }) {
  const video = dialog.querySelector('video');
  const stage = dialog.querySelector('.camera-stage');
  const shutter = dialog.querySelector('#capture-frame-btn');
  const status = dialog.querySelector('#camera-status');
  const badge = dialog.querySelector('#camera-page-count');
  let active;
  let capturedOnce = false;

  const stopStream = () => {
    if (!active) return;
    const { stream } = active;
    active = undefined;
    stream?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    stage.hidden = true;
    shutter.disabled = true;
  };

  const fallback = msg => {
    stopStream();
    status.textContent = msg;
  };

  const updateBadge = count => {
    badge.textContent = count ? `${count} ${count === 1 ? 'page' : 'pages'} added` : '';
  };

  const accept = file => {
    if (!file?.size) {
      status.textContent = 'No photo captured. Try again or pick an image.';
      return;
    }
    const count = onCapture(file);
    if (count === false) {
      status.textContent = 'Queue full (up to 50 photos and 100 MB).';
      return;
    }
    if (count) {
      updateBadge(count);
      status.textContent = active?.stream
        ? 'Page added. Capture another or click Done.'
        : 'Page added. Capture another via device camera or click Done.';
    }
  };

  const markReady = () => {
    if (!dialog.open || !active?.stream || active.busy || !video.videoWidth || video.readyState < 2) return;
    stage.style.setProperty('--camera-ratio', String(video.videoWidth / video.videoHeight));
    shutter.disabled = false;
    if (status.textContent === 'Starting camera…') {
      status.textContent = 'Frame the full page, then tap Take photo.';
    }
  };

  openButton.addEventListener('click', async () => {
    if (dialog.open) return;
    stopStream();
    const session = { stream: null, busy: false };
    active = session;
    updateBadge(0);
    stage.hidden = true;
    shutter.disabled = true;
    status.textContent = 'Starting camera…';
    dialog.showModal();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
      if (!dialog.open || active !== session) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      session.stream = stream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener(
          'ended',
          () => {
            if (active === session) fallback('Camera stopped. Use device camera or pick photos.');
          },
          { once: true }
        );
      }
      video.srcObject = stream;
      stage.hidden = false;
      await video.play();
      if (active === session && dialog.open) markReady();
    } catch {
      if (active === session && dialog.open) {
        fallback('Live camera unavailable. Check permissions, use device camera, or pick from gallery.');
      }
    }
  });

  video.addEventListener('loadeddata', markReady);
  video.addEventListener('resize', markReady);

  shutter.addEventListener('click', async () => {
    const session = active;
    if (!session || session.busy || !video.videoWidth || video.readyState < 2) return;
    session.busy = true;
    shutter.disabled = true;
    try {
      const blob = await grabFrame(video);
      if (active === session && dialog.open) {
        const name = `scan-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
        accept(blob ? new File([blob], name, { type: blob.type }) : null);
      }
    } catch {
      if (active === session && dialog.open) accept(null);
    } finally {
      session.busy = false;
      if (active === session) markReady();
    }
  });

  devicePicker.addEventListener('click', () => {
    devicePicker.value = '';
    capturedOnce = false;
    fallback('Confirm the photo in your camera app to add it.');
  });

  const handlePicked = () => {
    if (!dialog.open || capturedOnce || !devicePicker.files.length) return;
    capturedOnce = true;
    accept(devicePicker.files[0]);
  };
  devicePicker.addEventListener('input', handlePicked);
  devicePicker.addEventListener('change', handlePicked);

  dialog.querySelector('#camera-gallery-btn').addEventListener('click', () => {
    stopStream();
    dialog.close();
    galleryPicker.click();
  });

  dialog.addEventListener('close', () => {
    stopStream();
    devicePicker.value = '';
  });

  window.addEventListener('pagehide', () => {
    stopStream();
    if (dialog.open) dialog.close();
  });
}
