import './style.css';
import processorUrl from './core/worker.js?worker&url';
import { JOB_TIMEOUT_MS, MAX_BYTES, MAX_FILES, MAX_RASTER_PAGES } from './config/limits.js';
import { iconMarkup, icons } from './config/icons.js';
import { defaultToolId, getOtherTools, toolGroups, tools } from './config/tools.js';
import { aboutContent, privacyContent, termsContent } from './components/legal.js';
import { formatFileSize, outputFilename } from './utils/filenames.js';
import { checkRateLimit } from './utils/rate-limit.js';
import { getInitialToolId, syncRoute } from './utils/router.js';
import { bindTheme } from './utils/theme.js';
import { bindCamera } from './features/camera.js';
import { bindDelivery } from './features/delivery.js';
import { createPagePicker } from './features/page-picker.js';
import { mountIslands } from './islands/mount.jsx';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const modKey = isMac ? '⌘' : 'Ctrl';

const TOUR_STEPS = [
  ['Find a tool', 'Pick any tool from the top bar inside the workspace or press ' + modKey + '+K to search.'],
  ['Add your files', 'Drop PDFs, images, or DOCX files into the workspace, or open the live camera in Document scanner.'],
  ['Review and process', 'Reorder files, select page thumbnails, draw a signature, or crop corners, then run the tool locally.'],
  ['Save or continue', 'Rename and save, download, or share your output. Use Continue with this PDF to chain another tool.'],
];

let mode = getInitialToolId();
let files = [];
let job;
let timeoutId;
let outputUrl;
let result;
let draggedFileIdx;
let clearSnapshot;
let clearKey = 0;
let islands;
const scanPreviews = new Map();
const scanEdits = new Map();

const app = document.getElementById('app');
app.innerHTML = `
<header class="topbar">
  <div class="shell topbar-inner">
    <a href="#/" class="brand" id="brand-home">
      <span class="brand-mark">${iconMarkup(icons.layers)}</span>
      <span>Docsify</span>
    </a>
    <div class="topbar-actions">
      <select id="theme-select" aria-label="Color theme" hidden>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
      <div id="theme-island"></div>
    </div>
  </div>
</header>

<section class="shell hero" id="tools-section">
  <div class="hero-brand">
    <h1 class="sr-only">Docsify — PDF and document tools</h1>
    <div id="hero-wordmark"></div>
  </div>
  <div class="hero-intro">
    <p>Merge, scan, sign, and convert.<br>Your everyday paperwork, handled here.</p>
    <div class="hero-actions">
      <span class="privacy-badge">${iconMarkup(icons.shield)} Files stay on your device</span>
      <button type="button" class="btn btn-outline hero-tour-btn" id="open-tour-btn">Quick tour</button>
    </div>
  </div>
</section>

<main class="shell workspace-wrap" id="workspace">
  <div class="workspace-frame">
    <div id="tool-carousel-island"></div>

    <div class="tool-header">
      <span class="tool-header-icon" id="tool-icon">${iconMarkup(tools[mode].icon)}</span>
      <div>
        <h2 id="tool-title" tabindex="-1">${tools[mode].title}</h2>
        <p id="tool-hint">${tools[mode].hint}</p>
      </div>
    </div>

    <div class="workbench-body">
      <div class="dropzone" id="dropzone" role="region" aria-label="File selection area">
        <span class="dropzone-icon-box" aria-hidden="true">${iconMarkup(icons.upload)}</span>
        <strong id="drop-title">Drop PDFs here</strong>
        <span class="dropzone-sub" id="drop-subtitle">or click to browse</span>
        <span class="dropzone-limit" id="drop-limit">Up to 100 MB · 500 pages per job</span>
        <div class="dropzone-actions">
          <button type="button" id="camera-open-btn" hidden aria-hidden="true"></button>
          <div id="camera-slot" hidden></div>
          <div id="browse-slot"></div>
        </div>
        <input type="file" id="file-picker" accept=".pdf,application/pdf" hidden>
      </div>

      <div class="queue-bar" id="queue-bar" hidden>
        <span class="queue-summary" id="queue-summary"></span>
        <div id="clear-island"></div>
      </div>
      <ol class="file-queue" id="file-queue" aria-label="Selected files" hidden></ol>

      <label class="check-row" id="scan-grayscale-row" hidden>
        <input type="checkbox" id="scan-grayscale"> Convert scan pages to grayscale
      </label>

      <div class="options-panel" id="range-panel" hidden>
        <label for="page-range">Page selection</label>
        <input type="text" id="page-range" placeholder="All pages (e.g. 1-3, 5)">
        <span class="help-text">Enter comma-separated numbers or ascending ranges.</span>
        <label class="check-row" id="split-zip-row">
          <input type="checkbox" id="split-zip"> Save each selected page as a separate PDF inside a ZIP
        </label>
      </div>

      <div class="options-panel" id="format-panel" hidden>
        <span class="option-label">Export image format</span>
        <select id="image-format" aria-label="Export image format" hidden>
          <option value="image/png">PNG</option>
          <option value="image/jpeg">JPG</option>
        </select>
        <div id="format-island"></div>
      </div>

      <div class="options-panel" id="stamp-panel" hidden>
        <label for="stamp-text" id="stamp-text-label">Watermark text</label>
        <input type="text" id="stamp-text" maxlength="80" placeholder="e.g. DRAFT">
        <label for="number-start" id="number-start-label">Start numbering at</label>
        <input type="number" id="number-start" min="1" max="99999" value="1">
      </div>

      <div class="options-panel" id="sign-panel" hidden>
        <div class="signature-box">
          <label for="signature-pad">Draw signature</label>
          <canvas id="signature-pad" width="520" height="160"></canvas>
          <div>
            <button type="button" class="btn btn-outline" id="clear-sig-btn">${iconMarkup(icons.reset)} Clear signature</button>
          </div>
        </div>
        <div class="sign-grid">
          <div>
            <label for="sign-page">Page number</label>
            <input type="number" id="sign-page" min="1" max="500" value="1">
          </div>
          <div>
            <label for="sign-position">Position</label>
            <select id="sign-position">
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-center">Bottom center</option>
              <option value="center">Center</option>
            </select>
          </div>
        </div>
      </div>

      <p class="page-feedback" id="page-feedback" aria-live="polite"></p>
      <div class="page-toolbar" id="page-toolbar" hidden>
        <span class="page-toolbar-count" id="page-tools-count"></span>
        <button type="button" class="btn btn-outline" data-page-action="reverse">${iconMarkup(icons.reverse)} Reverse order</button>
        <button type="button" class="btn btn-outline" data-page-action="rotate">${iconMarkup(icons.rotate)} Rotate all</button>
        <button type="button" class="btn btn-outline" data-page-action="undo">${iconMarkup(icons.reset)} Undo</button>
      </div>
      <ol class="page-grid" id="page-grid" aria-label="PDF page thumbnails" hidden></ol>

      <div class="result-zone">
        <p class="status-line" id="status-line" role="status" aria-live="polite"></p>
        <div id="progress-island" hidden></div>
        <div class="action-bar">
          <div id="process-slot" hidden></div>
          <button type="button" class="btn btn-outline" id="cancel-btn" hidden>${iconMarkup(icons.remove)} Cancel</button>
        </div>

        <section class="save-panel" id="save-panel" aria-labelledby="delivery-title" hidden>
          <div class="save-head">
            <span class="save-icon" id="delivery-icon">${iconMarkup(icons.file)}</span>
            <div>
              <h3 id="delivery-title">Your file is ready</h3>
              <p class="save-meta"><span id="delivery-type"></span><span id="delivery-size"></span></p>
            </div>
          </div>
          <label for="output-name">Save as</label>
          <div class="delivery-name-row">
            <input type="text" id="output-name" maxlength="120" spellcheck="false" autocomplete="off">
            <span class="delivery-ext" id="output-ext"></span>
          </div>
          <div class="delivery-buttons">
            <button type="button" class="btn btn-primary" id="save-file-btn" hidden></button>
            <a class="btn btn-primary" id="download-link">${iconMarkup(icons.download)} Download</a>
            <button type="button" class="btn btn-outline" id="share-file-btn"></button>
          </div>
          <p class="status-line" id="delivery-status" role="status" aria-live="polite"></p>
        </section>

        <div class="continue-row" id="continue-row" hidden>
          <div class="continue-field">
            <label for="next-tool-select">Continue with this PDF</label>
            <select id="next-tool-select">
              ${Object.values(tools)
                .filter(t => !t.kind && t.id !== 'merge')
                .map(t => `<option value="${t.id}">${t.title}</option>`)
                .join('')}
            </select>
          </div>
          <button type="button" class="btn btn-outline" id="continue-btn">Open tool ${iconMarkup(icons.arrowRight)}</button>
        </div>
      </div>
    </div>
  </div>
</main>

<div class="shell landing-sections" id="landing-sections"></div>

<footer class="footer">
  <div class="shell">
    <div class="footer-grid">
      <div class="footer-brand-col">
        <a href="#/" class="brand" id="footer-brand">
          <span class="brand-mark">${iconMarkup(icons.layers)}</span>
          <span>Docsify</span>
        </a>
        <p>Docsify is a privacy-first toolkit built for everyday PDF and document workflows without ever sending your files to the cloud.</p>
        <span class="privacy-badge">${iconMarkup(icons.shield)} Files processed on your device</span>
      </div>
      <div class="footer-col">
        <h4>PDF Workflows</h4>
        <ul class="footer-links">
          <li><button type="button" class="footer-link" data-switch-tool="merge">Merge PDFs</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="split">Split PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="sign">Sign PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="sanitize">Sanitize PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="redact">Redact PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="organize">Organize PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="compress">Compress Scan PDF</button></li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>Conversions</h4>
        <ul class="footer-links">
          <li><button type="button" class="footer-link" data-switch-tool="word">PDF to Word DOCX</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="docx">Word DOCX to PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="images">Images to PDF</button></li>
          <li><button type="button" class="footer-link" data-switch-tool="export">PDF to Images (ZIP)</button></li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>Company &amp; Legal</h4>
        <ul class="footer-links">
          <li><button type="button" class="footer-link footer-link-strong" id="open-shortcuts-btn">Keyboard shortcuts</button></li>
          <li><button type="button" class="footer-link" id="footer-privacy">Privacy Policy</button></li>
          <li><button type="button" class="footer-link" id="footer-terms">Terms of Service</button></li>
          <li><button type="button" class="footer-link" id="footer-about">About</button></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; ${new Date().getFullYear()} Docsify.</span>
      <span>Built for private document workflows</span>
    </div>
  </div>
</footer>

<dialog id="finder-dialog" aria-labelledby="finder-title">
  <div class="dialog-head">
    <h2 id="finder-title">Find a tool</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">${iconMarkup(icons.remove)}</button></form>
  </div>
  <div class="finder-search-box">
    ${iconMarkup(icons.search)}
    <input type="search" id="finder-input" placeholder="Search by tool name or file type (e.g. scan, zip, docx)" autocomplete="off">
  </div>
  <div class="finder-groups" id="finder-groups">
    ${toolGroups
      .map(
        group => `
        <section class="finder-group">
          <h3>${group.label}</h3>
          <div class="finder-grid">
            ${group.ids
              .map(id => {
                const t = tools[id];
                return `<button type="button" class="finder-item" data-open-tool="${id}">
                  ${iconMarkup(t.icon)}
                  <span><strong>${t.title}</strong><small>${t.summary}</small></span>
                </button>`;
              })
              .join('')}
          </div>
        </section>`
      )
      .join('')}
    <p id="finder-empty" hidden>No matching tools found.</p>
  </div>
</dialog>

<dialog id="camera-dialog" aria-labelledby="camera-title">
  <div class="dialog-head">
    <h2 id="camera-title">Scan with camera</h2>
    <span id="camera-page-count" class="help-text"></span>
  </div>
  <div class="camera-stage" hidden>
    <video autoplay muted playsinline></video>
    <span class="camera-guide" aria-hidden="true"></span>
  </div>
  <p class="status-line" id="camera-status" role="status"></p>
  <div class="camera-row">
    <button type="button" class="btn btn-primary" id="capture-frame-btn" disabled>${iconMarkup(icons.camera)} Take photo</button>
    <label class="btn btn-outline camera-file-label">
      Use device camera
      <input type="file" id="camera-device-input" accept="image/*" capture="environment">
    </label>
    <button type="button" class="btn btn-outline" id="camera-gallery-btn">Choose photos</button>
  </div>
  <div class="dialog-actions">
    <form method="dialog"><button class="btn btn-outline">Done</button></form>
  </div>
</dialog>

<dialog id="scan-editor-dialog" aria-labelledby="scan-editor-title">
  <div class="dialog-head">
    <h2 id="scan-editor-title">Crop &amp; straighten page</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">${iconMarkup(icons.remove)}</button></form>
  </div>
  <p class="help-text">Drag the four corner handles to the page edges, or focus a corner and press arrow keys (hold Shift for larger steps).</p>
  <div class="scan-stage" hidden>
    <img class="scan-source" alt="Scan source" draggable="false">
    <span class="scan-outline" aria-hidden="true"></span>
    <button type="button" class="scan-corner" aria-label="Top left corner"></button>
    <button type="button" class="scan-corner" aria-label="Top right corner"></button>
    <button type="button" class="scan-corner" aria-label="Bottom right corner"></button>
    <button type="button" class="scan-corner" aria-label="Bottom left corner"></button>
  </div>
  <div class="scan-preview" hidden></div>
  <p class="status-line" id="scan-editor-status" role="status"></p>
  <div class="camera-row">
    <button type="button" class="btn btn-outline" id="scan-preview-btn">${iconMarkup(icons.preview)} Preview</button>
    <button type="button" class="btn btn-outline" id="scan-rotate-btn">${iconMarkup(icons.rotate)} Rotate 90°</button>
    <button type="button" class="btn btn-outline" id="scan-reset-btn">${iconMarkup(icons.reset)} Reset</button>
  </div>
  <div class="dialog-actions">
    <form method="dialog"><button class="btn btn-outline">Cancel</button></form>
    <button type="button" class="btn btn-primary" id="scan-apply-btn">${iconMarkup(icons.check)} Apply edits</button>
  </div>
</dialog>

<dialog id="share-dialog" aria-labelledby="share-title">
  <div class="dialog-head">
    <h2 id="share-title">Share file</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">${iconMarkup(icons.remove)}</button></form>
  </div>
  <p><strong id="share-filename"></strong></p>
  <p class="help-text" id="share-message"></p>
  <div class="dialog-actions">
    <form method="dialog"><button class="btn btn-outline">Close</button></form>
    <a class="btn btn-primary" id="share-fallback-download">${iconMarkup(icons.download)} Download file</a>
  </div>
</dialog>

<dialog id="tour-dialog" aria-labelledby="tour-title">
  <div class="dialog-head">
    <h2 id="tour-title">Quick tour</h2>
    <span class="help-text" id="tour-counter"></span>
  </div>
  <h3 id="tour-step-title"></h3>
  <p id="tour-step-body" class="help-text"></p>
  <div class="dialog-actions">
    <form method="dialog"><button class="btn btn-outline">Close</button></form>
    <button type="button" class="btn btn-outline" id="tour-prev-btn">Back</button>
    <button type="button" class="btn btn-primary" id="tour-next-btn">Next</button>
  </div>
</dialog>

<dialog id="shortcuts-dialog" aria-labelledby="shortcuts-title">
  <div class="dialog-head">
    <h2 id="shortcuts-title">Keyboard shortcuts</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">${iconMarkup(icons.remove)}</button></form>
  </div>
  <dl class="shortcut-list">
    <dt><kbd>${modKey} + K</kbd></dt><dd>Open tool finder</dd>
    <dt><kbd>${modKey} + /</kbd></dt><dd>Show keyboard shortcuts</dd>
    <dt><kbd>Arrow keys</kbd></dt><dd>Nudge focused scan corner (Shift for bigger steps)</dd>
    <dt><kbd>Esc</kbd></dt><dd>Close active dialog</dd>
  </dl>
  <div class="dialog-actions">
    <form method="dialog"><button class="btn btn-outline">Done</button></form>
  </div>
</dialog>

<dialog id="legal-dialog">
  <div id="legal-body"></div>
  <div class="dialog-actions">
    <form method="dialog"><button class="btn btn-primary">Close</button></form>
  </div>
</dialog>
`;

const $ = id => document.getElementById(id);
const picker = $('file-picker');
const dropzone = $('dropzone');
const queueEl = $('file-queue');
const statusEl = $('status-line');
const cancelBtn = $('cancel-btn');
const downloadLink = $('download-link');
const outputNameInput = $('output-name');

const focusBrowse = () => $('browse-slot')?.querySelector('[data-vb-hit]')?.focus();
const focusProcess = () => $('process-slot')?.querySelector('[data-vb-hit]')?.focus();

const delivery = bindDelivery({
  getResult: () => result,
  getFile: () => new File([result.blob], downloadLink.download, { type: result.blob.type }),
  downloadLink,
  nameInput: outputNameInput,
  browseButton: { focus: focusBrowse },
});

const pagePicker = createPagePicker({
  grid: $('page-grid'),
  toolbar: $('page-toolbar'),
  feedback: $('page-feedback'),
  rangeInput: $('page-range'),
  onChange(isInitial) {
    if (!job && !isInitial) clearResult();
    syncProcessButton();
  },
});

// Legal modal helper
function openLegal(html) {
  $('legal-body').innerHTML = html;
  $('legal-dialog').showModal();
}
$('footer-privacy').addEventListener('click', () => openLegal(privacyContent));
$('footer-terms').addEventListener('click', () => openLegal(termsContent));
$('footer-about').addEventListener('click', () => openLegal(aboutContent));

// Signature canvas setup
const sigCanvas = $('signature-pad');
const sigCtx = sigCanvas.getContext('2d');
sigCtx.lineWidth = 2.6;
sigCtx.lineCap = 'round';
sigCtx.lineJoin = 'round';
sigCtx.strokeStyle = '#112038';

let isDrawing = false;
let hasSignature = false;

function clearSignature() {
  sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
  isDrawing = false;
  hasSignature = false;
}

const canvasPoint = event => {
  const rect = sigCanvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (sigCanvas.width / rect.width),
    y: (event.clientY - rect.top) * (sigCanvas.height / rect.height),
  };
};

sigCanvas.addEventListener('pointerdown', event => {
  if (job || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  sigCanvas.setPointerCapture(event.pointerId);
  isDrawing = true;
  const pt = canvasPoint(event);
  sigCtx.beginPath();
  sigCtx.moveTo(pt.x, pt.y);
  clearResult();
});

sigCanvas.addEventListener('pointermove', event => {
  if (!isDrawing || !sigCanvas.hasPointerCapture(event.pointerId)) return;
  const pt = canvasPoint(event);
  sigCtx.lineTo(pt.x, pt.y);
  sigCtx.stroke();
  hasSignature = true;
});

const finishStroke = () => {
  isDrawing = false;
  sigCtx.closePath();
};
sigCanvas.addEventListener('pointerup', finishStroke);
sigCanvas.addEventListener('pointercancel', finishStroke);
sigCanvas.addEventListener('lostpointercapture', finishStroke);
$('clear-sig-btn').addEventListener('click', () => {
  clearSignature();
  clearResult();
});

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

function clearResult() {
  if (outputUrl) URL.revokeObjectURL(outputUrl);
  outputUrl = undefined;
  result = undefined;
  delivery.reset();
  $('save-panel').hidden = true;
  $('continue-row').hidden = true;
  downloadLink.removeAttribute('href');
  setStatus('');
}

function resetOptions() {
  clearSignature();
  $('sign-page').value = '1';
  $('sign-position').value = 'bottom-right';
  $('stamp-text').value = '';
  $('number-start').value = '1';
}

function reloadPagePicker(restoredEdits) {
  const needsPreview = ['split', 'organize', 'export'].includes(mode);
  pagePicker.load(needsPreview ? files[0] : undefined, mode === 'organize', restoredEdits);
}

function isProcessDisabled() {
  return (
    (mode === 'merge' && files.length < 2) ||
    (mode === 'organize' && pagePicker.getEdits().length === 0)
  );
}

function syncProcessButton() {
  if (!islands) return;
  render();
}

function syncOutputName() {
  if (!result) return;
  const filename = outputFilename(outputNameInput.value, result.filename);
  downloadLink.download = filename;
  downloadLink.setAttribute('aria-label', `Download ${filename}`);
  delivery.refresh();
}

function renderLanding() {
  const tool = tools[mode];
  const others = getOtherTools(mode);
  const steps = tool.steps ?? [];
  const faqs = tool.faqs ?? [];

  $('landing-sections').innerHTML = `
    <section class="landing-block" aria-labelledby="steps-heading">
      <h2 class="landing-heading" id="steps-heading">Using ${tool.title}</h2>
      <div class="steps-grid">
        ${steps
          .map(
            (step, idx) => `
            <article class="step-card">
              <span class="step-num">${idx + 1}</span>
              <div>
                <h3>${step.title}</h3>
                <p>${step.desc}</p>
              </div>
            </article>`
          )
          .join('')}
      </div>
    </section>

    <div class="info-split">
      <div class="info-left">
        <section class="landing-block" aria-labelledby="privacy-block-heading">
          <h2 class="landing-heading" id="privacy-block-heading">Your files stay on this device</h2>
          <p class="privacy-copy">Document processing runs in your browser. Download your result or continue in another tool. Closing or reloading the page clears the current workspace.</p>
        </section>

        <section class="landing-block" aria-labelledby="other-tools-heading">
          <h2 class="landing-heading" id="other-tools-heading">Other PDF tools</h2>
          <div class="other-grid">
            ${others
              .map(
                other => `
                <button type="button" class="other-card" data-switch-tool="${other.id}">
                  <span class="other-icon-box">${iconMarkup(other.icon)}</span>
                  <span>
                    <strong>${other.title}</strong>
                    <small>${other.summary}</small>
                  </span>
                </button>`
              )
              .join('')}
          </div>
        </section>
      </div>

      <section class="landing-block" aria-labelledby="faq-heading">
        <h2 class="landing-heading" id="faq-heading">Frequently Asked Questions</h2>
        <div class="faq-list">
          ${faqs
            .map(
              faq => `
              <details class="faq-item">
                <summary>${faq.q}${iconMarkup(icons.chevronDown)}</summary>
                <p>${faq.a}</p>
              </details>`
            )
            .join('')}
        </div>
      </section>
    </div>
  `;

  $('landing-sections').querySelectorAll('[data-switch-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      chooseTool(btn.dataset.switchTool);
      $('workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function render(focusIndex, focusAction) {
  const tool = tools[mode];
  $('tool-icon').innerHTML = iconMarkup(tool.icon);
  $('tool-title').textContent = tool.title;
  $('tool-hint').textContent = tool.hint;

  const kindLabel = tool.kind ?? (tool.multiple ? 'PDFs' : 'PDF');
  picker.multiple = Boolean(tool.multiple);
  picker.accept = tool.accept ?? '.pdf,application/pdf';
  $('camera-slot').hidden = mode !== 'scan';
  $('drop-title').textContent = mode === 'scan' ? 'Add photos of each page' : `Drop ${kindLabel} here`;
  $('drop-subtitle').textContent = mode === 'scan' ? 'Use your live camera or choose existing photos' : 'or click to browse';
  $('drop-limit').textContent = ['export', 'compress', 'redact'].includes(mode)
    ? `Up to 100 MB · ${MAX_RASTER_PAGES} pages per export`
    : mode === 'docx'
      ? 'One DOCX file · up to 100 MB'
      : tool.kind
        ? `Up to ${MAX_FILES} images · 100 MB total`
        : 'Up to 100 MB · 500 pages per job';

  dropzone.classList.toggle('has-files', files.length > 0);
  dropzone.setAttribute('aria-busy', String(Boolean(job)));

  const hasFiles = files.length > 0;
  $('scan-grayscale-row').hidden = mode !== 'scan' || !hasFiles;
  $('scan-grayscale').disabled = Boolean(job);
  $('range-panel').hidden = !['split', 'export', 'watermark', 'numbers', 'redact'].includes(mode) || !hasFiles;
  $('split-zip-row').hidden = mode !== 'split';
  $('format-panel').hidden = mode !== 'export' || !hasFiles;
  $('stamp-panel').hidden = !['watermark', 'numbers', 'redact'].includes(mode) || !hasFiles;
  $('stamp-text-label').hidden = $('stamp-text').hidden = !['watermark', 'redact'].includes(mode);
  if (mode === 'redact') {
    $('stamp-text-label').textContent = 'Blackout label (optional)';
    $('stamp-text').placeholder = 'e.g. [REDACTED]';
  } else if (mode === 'watermark') {
    $('stamp-text-label').textContent = 'Watermark text';
    $('stamp-text').placeholder = 'For example, DRAFT';
  }
  $('number-start-label').hidden = $('number-start').hidden = mode !== 'numbers';
  $('sign-panel').hidden = mode !== 'sign' || !hasFiles;

  $('page-range').disabled = $('split-zip').disabled = $('image-format').disabled = Boolean(job);
  $('stamp-text').disabled = $('number-start').disabled = Boolean(job);
  $('sign-page').disabled = $('sign-position').disabled = $('clear-sig-btn').disabled = Boolean(job);
  pagePicker.setDisabled(Boolean(job));

  const showProcess = hasFiles && !job;
  $('process-slot').hidden = !showProcess;
  cancelBtn.hidden = !job;

  $('queue-bar').hidden = !hasFiles && !clearSnapshot;
  $('queue-summary').textContent = clearSnapshot
    ? 'Files cleared — click Undo clear to restore'
    : `${files.length} ${files.length === 1 ? 'file' : 'files'} selected`;
  islands?.update({
    busy: Boolean(job),
    canClear: hasFiles || Boolean(clearSnapshot),
    clearKey,
    activeToolId: mode,
    browseLabel: `+ Choose ${kindLabel}`,
    browseSecondary: mode === 'scan',
    showCamera: mode === 'scan',
    showProcess,
    processLabel: tool.actionText,
    processDisabled: isProcessDisabled(),
  });

  for (const [file, url] of scanPreviews) {
    if (mode === 'scan' && files.includes(file)) continue;
    URL.revokeObjectURL(url);
    scanPreviews.delete(file);
    scanEdits.delete(file);
  }

  queueEl.hidden = !hasFiles;
  queueEl.replaceChildren();

  files.forEach((file, index) => {
    const row = document.createElement('li');
    row.className = 'file-row';

    if (mode === 'scan') {
      if (!scanPreviews.has(file)) scanPreviews.set(file, URL.createObjectURL(file));
      const thumb = document.createElement('img');
      thumb.className = 'scan-thumb';
      thumb.alt = '';
      thumb.loading = 'lazy';
      thumb.src = scanPreviews.get(file);
      row.append(thumb);
    } else {
      const iconSpan = document.createElement('span');
      iconSpan.className = 'file-row-icon';
      iconSpan.innerHTML = iconMarkup(tool.kind === 'images' ? icons.image : icons.file);
      row.append(iconSpan);
    }

    const info = document.createElement('div');
    info.className = 'file-info';
    const nameEl = document.createElement('span');
    nameEl.className = 'file-name';
    nameEl.textContent = file.name;
    const metaEl = document.createElement('span');
    metaEl.className = 'file-meta';
    metaEl.textContent = `${mode === 'scan' ? `Page ${index + 1} · ` : ''}${formatFileSize(file.size)}`;
    info.append(nameEl, metaEl);
    row.append(info);

    if (tool.multiple && files.length > 1 && !job) {
      row.draggable = true;
      row.addEventListener('dragstart', event => {
        draggedFileIdx = index;
        event.dataTransfer.setData('text/plain', file.name);
      });
      row.addEventListener('dragend', () => {
        draggedFileIdx = undefined;
      });
      row.addEventListener('dragover', event => {
        if (draggedFileIdx !== undefined) event.preventDefault();
      });
      row.addEventListener('drop', event => {
        if (draggedFileIdx === undefined) return;
        event.preventDefault();
        const [moved] = files.splice(draggedFileIdx, 1);
        files.splice(index, 0, moved);
        draggedFileIdx = undefined;
        clearResult();
        render(index);
      });
    }

    const actions = document.createElement('div');
    actions.className = 'file-actions';

    if (mode === 'scan') {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-outline';
      const saved = scanEdits.get(file);
      const isEdited = Boolean(saved?.corners || saved?.rotation);
      editBtn.innerHTML = iconMarkup(isEdited ? icons.check : icons.edit) + `<span>${isEdited ? 'Edited' : 'Edit'}</span>`;
      editBtn.disabled = Boolean(job);
      editBtn.addEventListener('click', async () => {
        try {
          const { openScanEditor } = await import('./features/scan-editor.js');
          const dialog = $('scan-editor-dialog');
          if (mode !== 'scan' || job || !files.includes(file) || dialog.open) return;
          await openScanEditor(dialog, scanPreviews.get(file), scanEdits.get(file), $('scan-grayscale').checked, edited => {
            scanEdits.set(file, edited);
            clearResult();
            const marked = Boolean(edited.corners || edited.rotation);
            editBtn.innerHTML = iconMarkup(marked ? icons.check : icons.edit) + `<span>${marked ? 'Edited' : 'Edit'}</span>`;
          });
        } catch {
          setStatus('Could not load the scan editor. Reload and try again.', true);
        }
      });
      actions.append(editBtn);
    }

    const btnSpecs = tool.multiple
      ? [
          [icons.arrowUp, 'Move up', -1],
          [icons.arrowDown, 'Move down', 1],
        ]
      : [];
    btnSpecs.push([icons.remove, 'Remove', 0]);

    for (const [svg, label, delta] of btnSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icon-btn';
      btn.innerHTML = iconMarkup(svg);
      btn.title = label;
      btn.dataset.action = label;
      btn.setAttribute('aria-label', `${label} ${file.name}`);
      btn.disabled = Boolean(job) || index + delta < 0 || index + delta >= files.length;
      btn.addEventListener('click', () => {
        if (delta) {
          [files[index], files[index + delta]] = [files[index + delta], files[index]];
        } else {
          files.splice(index, 1);
          if (!files.length) resetOptions();
          if (!tool.multiple) reloadPagePicker();
        }
        clearResult();
        render(Math.min(index + delta, files.length - 1), label);
      });
      actions.append(btn);
    }

    row.append(actions);
    queueEl.append(row);
  });

  if (focusIndex !== undefined && focusIndex >= 0) {
    const row = queueEl.children[focusIndex];
    const target = [...(row?.querySelectorAll('button:enabled') ?? [])].find(b => b.dataset.action === focusAction);
    (target ?? row?.querySelector('button:enabled') ?? { focus: focusBrowse }).focus();
  }
}

function chooseTool(nextMode, navigate = true) {
  if (!Object.hasOwn(tools, nextMode) || job || nextMode === mode) return;
  if ($('camera-dialog').open) $('camera-dialog').close();
  resetOptions();
  if (tools[mode].kind !== tools[nextMode].kind) files = [];
  clearSnapshot = undefined;
  clearKey++;
  mode = nextMode;
  if (!tools[mode].multiple) files = files.slice(0, 1);
  $('page-range').value = '';
  $('split-zip').checked = false;
  reloadPagePicker();
  clearResult();
  syncRoute(mode, navigate);
  render();
  renderLanding();
}

function addFiles(incoming) {
  if (job || !incoming.length) return false;
  clearResult();
  const tool = tools[mode];
  if (!tool.multiple && incoming.length !== 1) {
    setStatus(`Choose a single ${tool.kind ?? 'PDF'} for ${tool.title}.`, true);
    return false;
  }
  const next = tool.multiple ? [...files, ...incoming] : incoming;
  if (next.length > MAX_FILES || next.reduce((sum, f) => sum + f.size, 0) > MAX_BYTES) {
    setStatus(`Choose up to ${MAX_FILES} files totaling 100 MB or less.`, true);
    return false;
  }
  clearSnapshot = undefined;
  clearKey++;
  if (!tool.multiple) resetOptions();
  files = next;
  reloadPagePicker();
  render();
  if (mode === 'merge' && files.length < 2) {
    setStatus('Add at least one more PDF to merge.');
  } else if (mode === 'sign' && !hasSignature) {
    setStatus('Draw your signature below, then click Apply signature.');
  } else {
    setStatus(`Ready — click “${tool.actionText}” below to process.`);
  }
  requestAnimationFrame(() => {
    $('queue-bar').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  return true;
}

function handleClear() {
  if (job || !files.length) return;
  clearSnapshot = { files: [...files], edits: new Map(scanEdits), pages: pagePicker.getEdits() };
  files = [];
  resetOptions();
  reloadPagePicker();
  clearResult();
  render();
}

function handleUndoClear() {
  if (job || !clearSnapshot || files.length) return;
  files = clearSnapshot.files;
  const restored = clearSnapshot.pages;
  for (const [file, edit] of clearSnapshot.edits) scanEdits.set(file, edit);
  clearSnapshot = undefined;
  reloadPagePicker(restored);
  clearResult();
  render();
}

function handleExpireClear() {
  clearSnapshot = undefined;
  render();
}

function stopJob() {
  job?.cancel();
  job = undefined;
  clearTimeout(timeoutId);
  islands?.hideProgress();
  render();
}

function finishJob(payload) {
  stopJob();
  if (payload.error) {
    setStatus(payload.error, true);
    focusProcess();
    return;
  }
  result = payload;
  outputUrl = URL.createObjectURL(payload.blob);
  downloadLink.href = outputUrl;
  const dot = payload.filename.lastIndexOf('.');
  const ext = payload.filename.slice(dot);
  outputNameInput.value = payload.filename.slice(0, dot);
  $('output-ext').textContent = ext;
  syncOutputName();

  const metaMap = {
    '.pdf': ['Save your PDF', 'PDF document'],
    '.docx': ['Save your Word file', 'DOCX document'],
    '.zip': ['Save your archive', 'ZIP archive'],
  };
  const [heading, label] = metaMap[ext] ?? ['Save your file', 'Document'];
  $('delivery-title').textContent = heading;
  $('delivery-type').textContent = label;
  $('delivery-size').textContent = formatFileSize(payload.blob.size);
  $('delivery-icon').innerHTML = iconMarkup(ext === '.zip' ? icons.archive : icons.file);

  $('save-panel').hidden = false;
  $('continue-row').hidden = payload.blob.type !== 'application/pdf';
  setStatus('Done — your output is ready to save.');
  outputNameInput.focus();
  outputNameInput.select();
}

function launchWorker(payload) {
  const worker = new Worker(processorUrl, { type: 'module' });
  const current = job;
  const prevCancel = current.cancel;
  current.cancel = () => {
    prevCancel();
    worker.terminate();
  };
  worker.onmessage = ({ data }) => {
    if (job !== current) return;
    if (data.type === 'progress') {
      islands?.showProgress(data.phase, data.progress);
      return;
    }
    finishJob(data);
  };
  worker.onerror = () => {
    if (job === current) finishJob({ error: 'Processing failed. Try a smaller or unlocked file.' });
  };
  worker.postMessage(payload);
}

async function runJob(current, payload, signal) {
  const { mode: activeMode, files: activeFiles, selection, imageFormat } = payload;

  if (activeMode === 'scan') {
    const { prepareScanPages } = await import('./features/scan.js');
    const blobs = await prepareScanPages(
      activeFiles,
      activeFiles.map(file => scanEdits.get(file)),
      payload.grayscale,
      signal,
      pageNum => {
        if (job === current) setStatus(`Preparing scan page ${pageNum} of ${activeFiles.length}…`);
      }
    );
    if (job === current) launchWorker({ ...payload, files: blobs });
    return;
  }

  if (!['docx', 'word', 'export', 'compress', 'redact'].includes(activeMode)) {
    launchWorker(payload);
    return;
  }

  const buffer = await activeFiles[0].arrayBuffer();
  signal.throwIfAborted();

  if (activeMode === 'docx') {
    const { readDocxLines } = await import('./core/docx-reader.js');
    const lines = await readDocxLines(buffer, signal);
    if (job === current) launchWorker({ ...payload, lines });
    return;
  }

  let output;
  if (activeMode === 'redact') {
    const { redactPdf } = await import('./core/redact.js');
    output = { blob: await redactPdf(buffer, signal, selection, payload.stampOptions.text), filename: 'redacted.pdf' };
  } else if (activeMode === 'word') {
    const { pdfToWord } = await import('./core/word.js');
    output = { blob: await pdfToWord(buffer, signal), filename: 'converted.docx' };
  } else {
    const { pdfToImages, compressScan } = await import('./core/pdf-images.js');
    output =
      activeMode === 'export'
        ? { blob: await pdfToImages(buffer, signal, selection, imageFormat), filename: 'page-images.zip' }
        : { blob: await compressScan(buffer, signal, activeFiles[0].size), filename: 'compressed-scan.pdf' };
  }

  if (job === current) finishJob(output);
}

// Navigation & footer tool switches
$('brand-home').addEventListener('click', e => { e.preventDefault(); chooseTool(defaultToolId); });
$('footer-brand').addEventListener('click', e => { e.preventDefault(); chooseTool(defaultToolId); window.scrollTo({ top: 0, behavior: 'smooth' }); });

document.querySelector('.footer').querySelectorAll('[data-switch-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
    chooseTool(btn.dataset.switchTool);
    $('workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// File inputs & drag/drop
picker.addEventListener('change', () => {
  addFiles([...picker.files]);
  picker.value = '';
});

dropzone.addEventListener('click', event => {
  if (!job && !event.target.closest('button, input, .velour-slot')) picker.click();
});
dropzone.addEventListener('dragover', event => {
  event.preventDefault();
  dropzone.classList.add('dragging');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragging'));
dropzone.addEventListener('drop', event => {
  event.preventDefault();
  dropzone.classList.remove('dragging');
  addFiles([...event.dataTransfer.files]);
});

window.addEventListener('dragover', event => {
  if (event.dataTransfer?.types?.includes('Files')) event.preventDefault();
});
window.addEventListener('drop', event => {
  if (event.dataTransfer?.types?.includes('Files')) event.preventDefault();
});

$('page-range').addEventListener('input', () => {
  clearResult();
  pagePicker.updateRange();
});
$('split-zip').addEventListener('change', clearResult);
$('image-format').addEventListener('change', clearResult);
$('scan-grayscale').addEventListener('change', clearResult);
$('stamp-text').addEventListener('input', clearResult);
$('number-start').addEventListener('input', clearResult);
$('sign-page').addEventListener('input', clearResult);
$('sign-position').addEventListener('change', clearResult);

outputNameInput.addEventListener('input', syncOutputName);
outputNameInput.addEventListener('blur', () => {
  if (!result) return;
  const ext = result.filename.slice(result.filename.lastIndexOf('.'));
  outputNameInput.value = outputFilename(outputNameInput.value, result.filename).slice(0, -ext.length);
});
outputNameInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && result) {
    event.preventDefault();
    downloadLink.click();
  }
});

$('continue-btn').addEventListener('click', () => {
  if (result?.blob.type !== 'application/pdf' || job) return;
  const nextFile = new File([result.blob], downloadLink.download, { type: result.blob.type });
  chooseTool($('next-tool-select').value);
  files = [];
  addFiles([nextFile]);
  $('tool-title').scrollIntoView({ block: 'center' });
});

cancelBtn.addEventListener('click', () => {
  stopJob();
  setStatus('Processing canceled.');
  focusProcess();
});

function startProcess() {
  if (job || !files.length || isProcessDisabled()) return;
  try {
    checkRateLimit();
  } catch (err) {
    setStatus(err.message, true);
    return;
  }

  if (mode === 'sign' && !hasSignature) {
    setStatus('Please draw your signature first.', true);
    return;
  }

  clearResult();
  const controller = new AbortController();
  const current = { cancel: () => controller.abort() };
  job = current;

  const payload = {
    files,
    mode,
    selection: $('page-range').value.trim(),
    separate: $('split-zip').checked,
    pageEdits: pagePicker.getEdits(),
    imageFormat: $('image-format').value,
    grayscale: $('scan-grayscale').checked,
    stampOptions: { text: $('stamp-text').value, start: $('number-start').value },
    signatureDataUrl: mode === 'sign' ? sigCanvas.toDataURL('image/png') : null,
    signOptions: { page: $('sign-page').value, position: $('sign-position').value },
  };

  runJob(current, payload, controller.signal).catch(error => {
    if (job !== current) return;
    const message = ['InvalidPDFException', 'PasswordException'].includes(error?.name)
      ? 'This PDF is damaged or encrypted. Try an unlocked copy.'
      : error?.message || 'Processing failed.';
    finishJob({ error: message });
  });

  timeoutId = setTimeout(() => {
    finishJob({ error: 'Processing timed out. Try fewer pages or smaller files.' });
  }, JOB_TIMEOUT_MS);

  render();
  setStatus('Processing locally in your browser…');
  cancelBtn.focus();
}

bindCamera({
  dialog: $('camera-dialog'),
  openButton: $('camera-open-btn'),
  devicePicker: $('camera-device-input'),
  galleryPicker: picker,
  onCapture(file) {
    if (mode !== 'scan' || job) return false;
    return addFiles([file]) ? files.length : false;
  },
});

// Finder dialog (Ctrl/⌘+K)
const finderDialog = $('finder-dialog');
const finderInput = $('finder-input');
const finderGroups = [...finderDialog.querySelectorAll('.finder-group')];

function filterFinder() {
  const terms = finderInput.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let matches = 0;
  for (const group of finderGroups) {
    const items = [...group.querySelectorAll('.finder-item')];
    for (const item of items) {
      const t = tools[item.dataset.openTool];
      const hay = `${t.title} ${t.summary} ${t.slug}`.toLowerCase();
      item.hidden = !terms.every(term => hay.includes(term));
      if (!item.hidden) matches++;
      if (t.id === mode) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
    group.hidden = items.every(item => item.hidden);
  }
  $('finder-empty').hidden = matches > 0;
}

function openFinder() {
  if (job || document.querySelector('dialog[open]')) return;
  finderInput.value = '';
  filterFinder();
  finderDialog.showModal();
  finderInput.focus();
}

finderInput.addEventListener('input', filterFinder);
finderInput.addEventListener('keydown', event => {
  if (event.isComposing || event.key !== 'Enter') return;
  const first = finderDialog.querySelector('.finder-item:not([hidden])');
  if (first) {
    event.preventDefault();
    first.click();
  }
});
finderDialog.addEventListener('click', event => {
  const btn = event.target.closest('[data-open-tool]');
  if (!btn) return;
  finderDialog.close();
  chooseTool(btn.dataset.openTool);
  $('tool-title').focus();
});

// Tour & shortcuts dialogs
const tourDialog = $('tour-dialog');
let tourIdx = 0;
function renderTourStep() {
  const [title, body] = TOUR_STEPS[tourIdx];
  $('tour-counter').textContent = `Step ${tourIdx + 1} of ${TOUR_STEPS.length}`;
  $('tour-step-title').textContent = title;
  $('tour-step-body').textContent = body;
  $('tour-prev-btn').disabled = tourIdx === 0;
  $('tour-next-btn').textContent = tourIdx === TOUR_STEPS.length - 1 ? 'Done' : 'Next';
}
$('open-tour-btn').addEventListener('click', () => {
  if (document.querySelector('dialog[open]')) return;
  tourIdx = 0;
  renderTourStep();
  tourDialog.showModal();
});
$('tour-prev-btn').addEventListener('click', () => {
  if (tourIdx > 0) {
    tourIdx--;
    renderTourStep();
  }
});
$('tour-next-btn').addEventListener('click', () => {
  if (tourIdx === TOUR_STEPS.length - 1) tourDialog.close();
  else {
    tourIdx++;
    renderTourStep();
  }
});
$('open-shortcuts-btn').addEventListener('click', () => {
  if (!document.querySelector('dialog[open]')) $('shortcuts-dialog').showModal();
});

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
  if (!(event.metaKey || event.ctrlKey)) return;
  if (event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openFinder();
  } else if (event.key === '/' && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    $('shortcuts-dialog').showModal();
  }
});

// Browser history navigation
const followRoute = () => chooseTool(getInitialToolId(), false);
window.addEventListener('popstate', followRoute);
window.addEventListener('hashchange', followRoute);

// Update favicon theme color match in index.html meta on boot
bindTheme($('theme-select'));
islands = mountIslands({
  themeSelect: $('theme-select'),
  imageSelect: $('image-format'),
  onClear: handleClear,
  onUndo: handleUndoClear,
  onExpire: handleExpireClear,
  onSelectTool: nextId => chooseTool(nextId),
  onOpenFinder: openFinder,
  onBrowse: () => {
    if (!job) picker.click();
  },
  onOpenCamera: () => {
    if (!job && mode === 'scan') $('camera-open-btn').click();
  },
  onProcess: startProcess,
  modKey,
});
render();
renderLanding();
syncRoute(mode);
