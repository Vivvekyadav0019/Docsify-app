import { AnnotationMode, GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { MAX_PAGES } from '../config/limits.js';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function withPdf(bytes, signal, callback) {
  signal.throwIfAborted();
  const loadingTask = getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    useWasm: false,
  });

  let cleanup;
  const destroy = () => {
    cleanup ??= loadingTask.destroy().catch(() => {});
  };
  signal.addEventListener('abort', destroy, { once: true });

  try {
    const pdf = await loadingTask.promise;
    if (!pdf.numPages || pdf.numPages > MAX_PAGES) {
      throw new Error(`Choose a PDF with 1 to ${MAX_PAGES} pages.`);
    }
    return await callback(pdf);
  } finally {
    signal.removeEventListener('abort', destroy);
    destroy();
    await cleanup;
  }
}

export async function renderPageBlob(pdf, index, maxSide, signal, mimeType = 'image/png', quality = 0.9, paint) {
  signal.throwIfAborted();
  const page = await pdf.getPage(index + 1);
  signal.throwIfAborted();

  const baseViewport = page.getViewport({ scale: 1 });
  const scale = maxSide / Math.max(baseViewport.width, baseViewport.height);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));

  const renderTask = page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE });
  const cancel = () => renderTask.cancel();
  signal.addEventListener('abort', cancel, { once: true });

  try {
    await renderTask.promise;
    signal.throwIfAborted();
    paint?.(canvas, baseViewport);
    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        blob => (blob ? resolve(blob) : reject(new Error('Could not render PDF page.'))),
        mimeType,
        quality
      );
    });
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
}
