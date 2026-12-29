export const privacyContent = `
  <div class="dialog-head">
    <h2>Privacy Policy</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">×</button></form>
  </div>
  <div class="legal-copy">
    <p><strong>Your documents never leave your device.</strong> Docsify runs entirely in your web browser with no backend server, no analytics, and no user accounts.</p>
    <ul>
      <li>PDF, image, camera, and DOCX bytes stay strictly inside browser memory while the tab is open.</li>
      <li>Closing or refreshing the tab clears your current queue and outputs.</li>
      <li>Only your theme preference (light, dark, or system) is stored in <code>localStorage</code>.</li>
    </ul>
  </div>
`;

export const termsContent = `
  <div class="dialog-head">
    <h2>Terms of Service</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">×</button></form>
  </div>
  <div class="legal-copy">
    <p>Docsify is provided as-is for everyday local document workflows.</p>
    <ul>
      <li>Always keep backups of original documents before modifying, compressing, or redacting them.</li>
      <li>Visual signatures are image overlays, not cryptographic digital certificates.</li>
      <li>Always visually inspect redacted or sanitized PDFs before sharing sensitive files.</li>
    </ul>
  </div>
`;

export const aboutContent = `
  <div class="dialog-head">
    <h2>About Docsify</h2>
    <form method="dialog"><button class="icon-btn" aria-label="Close">×</button></form>
  </div>
  <div class="legal-copy">
    <p>Docsify is a personal, browser-only document workbench built with Vite, Vanilla JavaScript, lightweight React + Motion islands, <code>pdf-lib</code>, <code>pdfjs-dist</code>, <code>docx</code>, and <code>jszip</code>.</p>
    <p>All 14 tools run locally on your machine with zero uploads required.</p>
  </div>
`;
