import mergeIcon from 'lucide-static/icons/layers-2.svg?raw';
import splitIcon from 'lucide-static/icons/scissors.svg?raw';
import organizeIcon from 'lucide-static/icons/layout-grid.svg?raw';
import numbersIcon from 'lucide-static/icons/list-ordered.svg?raw';
import watermarkIcon from 'lucide-static/icons/stamp.svg?raw';
import imagesIcon from 'lucide-static/icons/images.svg?raw';
import exportIcon from 'lucide-static/icons/image-down.svg?raw';
import docxIcon from 'lucide-static/icons/file-up.svg?raw';
import wordIcon from 'lucide-static/icons/file-text.svg?raw';
import compressIcon from 'lucide-static/icons/minimize-2.svg?raw';
import scanIcon from 'lucide-static/icons/scan-line.svg?raw';
import signIcon from 'lucide-static/icons/signature.svg?raw';
import sanitizeIcon from 'lucide-static/icons/shield-check.svg?raw';
import redactIcon from 'lucide-static/icons/shield-alert.svg?raw';

export const toolGroups = [
  { id: 'pages', label: 'Pages', ids: ['merge', 'split', 'organize', 'numbers', 'watermark'] },
  { id: 'convert', label: 'Convert', ids: ['images', 'export', 'docx', 'word', 'compress'] },
  { id: 'capture', label: 'Capture & Protect', ids: ['scan', 'sign', 'sanitize', 'redact'] },
];

export const tools = {
  merge: {
    id: 'merge',
    slug: 'merge-pdf',
    title: 'Merge PDFs',
    actionText: 'Merge PDFs',
    summary: 'Combine documents in any order',
    hint: 'Add at least two PDFs, then arrange them in the order you want.',
    icon: mergeIcon,
    multiple: true,
    steps: [
      { title: 'Upload PDFs', desc: 'Select or drag & drop two or more PDF documents into the queue.' },
      { title: 'Arrange Order', desc: 'Drag files or click arrow buttons to arrange pages in your exact preferred sequence.' },
      { title: 'Download Merged PDF', desc: 'Click Merge PDFs to combine documents locally and download immediately.' },
    ],
    faqs: [
      { q: 'Are my uploaded PDFs stored on your servers?', a: 'No. Docsify processes every document directly inside your web browser. Your files never leave your device.' },
      { q: 'Is there a limit on how many PDFs I can merge?', a: 'You can merge up to 50 documents totaling up to 100 MB and 500 total pages per job.' },
      { q: 'Can I reorder the files before merging?', a: 'Yes. Drag files up or down in the queue, or use the arrow buttons to set the exact sequence.' },
    ],
  },
  split: {
    id: 'split',
    slug: 'split-pdf',
    title: 'Split PDF',
    actionText: 'Split PDF',
    summary: 'Extract pages or split into files',
    hint: 'Select the pages you want to keep or save each page as a separate PDF.',
    icon: splitIcon,
    multiple: false,
    steps: [
      { title: 'Select Document', desc: 'Pick the PDF file you want to extract pages from or split apart.' },
      { title: 'Specify Pages', desc: 'Type page ranges (like 1-3, 5) or click thumbnail previews directly.' },
      { title: 'Export PDF or ZIP', desc: 'Download one combined PDF or export each selected page separately in a ZIP.' },
    ],
    faqs: [
      { q: 'How do I specify multiple pages?', a: 'Enter comma-separated numbers and ascending ranges, such as "1, 3-5, 8", or click thumbnails to toggle them.' },
      { q: 'Can I export each page as its own file?', a: 'Yes. Check "Save each selected page separately in a ZIP" before processing.' },
    ],
  },
  organize: {
    id: 'organize',
    slug: 'organize-pdf',
    title: 'Organize PDF',
    actionText: 'Organize PDF',
    summary: 'Reorder, rotate, or remove pages',
    hint: 'Arrange the page thumbnails, then save a new PDF.',
    icon: organizeIcon,
    multiple: false,
    steps: [
      { title: 'Upload Document', desc: 'Choose a PDF to load interactive page thumbnails.' },
      { title: 'Organize Visually', desc: 'Drag thumbnails to reorder, rotate pages 90°, reverse order, or remove blank pages.' },
      { title: 'Save New PDF', desc: 'Click Organize PDF to generate your rearranged document locally.' },
    ],
    faqs: [
      { q: 'Does rotating a page reduce quality?', a: 'No. Rotation updates standard PDF page rotation metadata losslessly without recompressing images.' },
      { q: 'Can I undo edits?', a: 'Yes. Up to 30 steps of undo are available for reordering, rotating, reversing, and removing pages.' },
    ],
  },
  numbers: {
    id: 'numbers',
    slug: 'page-numbers',
    title: 'Page numbers',
    actionText: 'Page numbers',
    summary: 'Number selected PDF pages',
    hint: 'Place sequential page numbers at the bottom center with a custom starting value.',
    icon: numbersIcon,
    multiple: false,
    steps: [
      { title: 'Choose a PDF', desc: 'Open any PDF document (0°, 90°, 180°, or 270° rotated pages are supported).' },
      { title: 'Set the Numbering', desc: 'Choose a starting number and optionally filter which pages to stamp.' },
      { title: 'Save Numbered Copy', desc: 'Download the numbered PDF or chain straight into another tool.' },
    ],
    faqs: [
      { q: 'How are selected pages numbered?', a: 'Numbers increment sequentially in the order of your selected page range, starting from the number you choose.' },
      { q: 'Does it work on rotated PDFs?', a: 'Yes. Docsify maps coordinates automatically across 0°, 90°, 180°, and 270° pages.' },
    ],
  },
  watermark: {
    id: 'watermark',
    slug: 'watermark-pdf',
    title: 'Watermark PDF',
    actionText: 'Watermark PDF',
    summary: 'Mark selected pages with text',
    hint: 'Add a translucent centered text watermark to selected pages. Supports Western European characters.',
    icon: watermarkIcon,
    multiple: false,
    steps: [
      { title: 'Choose a PDF', desc: 'Select your document directly from your device.' },
      { title: 'Enter Watermark Text', desc: 'Type up to 80 characters such as DRAFT and optionally pick a page range.' },
      { title: 'Save Marked Copy', desc: 'Download the watermarked PDF or continue editing in another tool.' },
    ],
    faqs: [
      { q: 'Does a watermark lock or encrypt the PDF?', a: 'No. It adds a visible translucent label; it does not restrict copying or editing.' },
      { q: 'Which characters are supported?', a: 'Standard Helvetica supports Western European (WinAnsi) characters.' },
    ],
  },
  images: {
    id: 'images',
    slug: 'images-to-pdf',
    title: 'Images to PDF',
    actionText: 'Images to PDF',
    summary: 'Combine JPG and PNG files',
    hint: 'Arrange your images. Each image becomes one PDF page.',
    icon: imagesIcon,
    kind: 'images',
    accept: '.jpg,.jpeg,.png,image/jpeg,image/png',
    multiple: true,
    steps: [
      { title: 'Select Images', desc: 'Add JPG, JPEG, or PNG files from your computer or phone.' },
      { title: 'Sequence Pages', desc: 'Drag cards or use arrows to set the exact order of pages.' },
      { title: 'Build PDF', desc: 'Generate a multi-page PDF locally and save it right away.' },
    ],
    faqs: [
      { q: 'Can I mix PNG and JPG images?', a: 'Yes. You can combine both formats in the same batch up to 50 files and 100 MB.' },
      { q: 'Are image bytes recompressed?', a: 'Original image bytes are embedded directly; page dimensions scale down only if either side exceeds 1200 pt.' },
    ],
  },
  export: {
    id: 'export',
    slug: 'pdf-to-images',
    title: 'PDF to images',
    actionText: 'PDF to images',
    summary: 'Save pages as JPG or PNG',
    hint: 'Export up to 50 selected pages at a time inside a ZIP archive.',
    icon: exportIcon,
    multiple: false,
    steps: [
      { title: 'Upload PDF', desc: 'Select the document whose pages you want to render as images.' },
      { title: 'Choose Format & Pages', desc: 'Toggle between PNG and JPG and select specific pages or leave blank for all.' },
      { title: 'Download ZIP', desc: 'Save a single ZIP file containing every rendered page image.' },
    ],
    faqs: [
      { q: 'Should I choose PNG or JPG?', a: 'PNG keeps sharp text and diagrams crisp; JPG produces smaller files for photo-heavy or scanned pages.' },
      { q: 'How many pages can I export at once?', a: 'Up to 50 pages per batch, rendered up to 1600 px on the longest side.' },
    ],
  },
  docx: {
    id: 'docx',
    slug: 'word-to-pdf',
    title: 'Word to PDF',
    actionText: 'Word to PDF',
    summary: 'Export DOCX text as PDF',
    hint: 'Create a plain-text PDF from a DOCX file. Formatting and images are omitted. Supports Western European characters.',
    icon: docxIcon,
    kind: 'DOCX',
    accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    multiple: false,
    steps: [
      { title: 'Select DOCX File', desc: 'Choose a modern .docx Word document from your device.' },
      { title: 'Extract & Typeset', desc: 'XML paragraphs are read locally and wrapped cleanly onto A4 PDF pages.' },
      { title: 'Download PDF', desc: 'Save the resulting plain-text PDF without uploading anything.' },
    ],
    faqs: [
      { q: 'Are tables, images, and custom fonts preserved?', a: 'No. This browser conversion extracts clean text paragraphs only.' },
      { q: 'Do legacy .doc files work?', a: 'Only modern XML-based .docx files (Office 2007+) are supported.' },
    ],
  },
  word: {
    id: 'word',
    slug: 'pdf-to-word',
    title: 'PDF to Word',
    actionText: 'PDF to Word',
    summary: 'Export editable text to DOCX',
    hint: 'Convert selectable PDF text into an editable Word document. Scanned pages require OCR first.',
    icon: wordIcon,
    multiple: false,
    steps: [
      { title: 'Upload PDF', desc: 'Select a PDF containing selectable text.' },
      { title: 'Extract Text Stream', desc: 'PDF.js reads text runs and inserts page breaks between pages.' },
      { title: 'Download DOCX', desc: 'Open the editable .docx file in Word, Google Docs, or LibreOffice.' },
    ],
    faqs: [
      { q: 'Can it convert image-only scanned PDFs?', a: 'Not yet. The source PDF must contain selectable text characters.' },
      { q: 'Will the original visual layout stay identical?', a: 'Text and page breaks are preserved; multi-column layouts and embedded graphics are not reconstructed.' },
    ],
  },
  compress: {
    id: 'compress',
    slug: 'compress-pdf',
    title: 'Compress scan',
    actionText: 'Compress scan',
    summary: 'Reduce the size of scanned PDFs',
    hint: 'Re-encode up to 50 pages as compact JPEGs (1200 px max). Selectable text, links, forms, and annotations are removed.',
    icon: compressIcon,
    multiple: false,
    steps: [
      { title: 'Select Scanned PDF', desc: 'Pick an image-heavy PDF that is too large to email or upload.' },
      { title: 'Optimize Locally', desc: 'Each page is re-encoded at 63% JPEG quality inside your browser.' },
      { title: 'Save Smaller File', desc: 'Download is offered only when the compressed output is genuinely smaller.' },
    ],
    faqs: [
      { q: 'Why did it say the PDF is already compact?', a: 'If re-encoding would produce a larger file, Docsify stops so you keep the smaller original.' },
      { q: 'Does compression keep selectable text?', a: 'No. Pages are rasterized as JPEGs, so text selection, links, forms, and annotations are dropped.' },
    ],
  },
  scan: {
    id: 'scan',
    slug: 'scan-document',
    title: 'Document scanner',
    actionText: 'Create scanned PDF',
    summary: 'Capture pages with your camera',
    hint: 'Take photos or choose existing images. Use Edit on each page to adjust corners, straighten perspective, or rotate.',
    icon: scanIcon,
    kind: 'photos',
    accept: 'image/*',
    multiple: true,
    steps: [
      { title: 'Capture Each Page', desc: 'Open the live camera or pick photos from your device library.' },
      { title: 'Crop & Straighten', desc: 'Click Edit on any page to drag corners, fix perspective, rotate, or preview.' },
      { title: 'Save Your Scan', desc: 'Toggle optional grayscale and export a clean multipage A4 PDF.' },
    ],
    faqs: [
      { q: 'Can I select text in the scanned PDF?', a: 'No. Scans embed page images; creating searchable text requires OCR.' },
      { q: 'Can I adjust corners with the keyboard?', a: 'Yes. Focus any corner handle and use arrow keys (hold Shift for larger steps).' },
    ],
  },
  sign: {
    id: 'sign',
    slug: 'sign-pdf',
    title: 'Sign PDF',
    actionText: 'Apply signature',
    summary: 'Draw and embed a signature',
    hint: 'Draw your handwritten signature with a mouse, stylus, or fingertip and embed it onto any page.',
    icon: signIcon,
    multiple: false,
    steps: [
      { title: 'Select Document', desc: 'Choose the PDF contract or form you want to sign.' },
      { title: 'Draw Signature', desc: 'Sketch directly on the signature canvas inside your browser.' },
      { title: 'Place & Save', desc: 'Pick the page number and corner/center position, then export.' },
    ],
    faqs: [
      { q: 'Is this a cryptographic digital certificate?', a: 'No. It embeds your drawn signature as a visual PNG image on the selected page.' },
      { q: 'Does it work on rotated pages?', a: 'Yes. Coordinates are automatically mapped for 0°, 90°, 180°, and 270° page rotations.' },
    ],
  },
  sanitize: {
    id: 'sanitize',
    slug: 'sanitize-pdf',
    title: 'Sanitize PDF',
    actionText: 'Sanitize PDF',
    summary: 'Remove document info and XMP',
    hint: 'Clears the document information dictionary (including custom fields) and document-level XMP metadata.',
    icon: sanitizeIcon,
    multiple: false,
    steps: [
      { title: 'Select PDF', desc: 'Pick the document whose metadata you want to clear.' },
      { title: 'Strip Metadata', desc: 'Deletes trailer Info fields and catalog-level XMP metadata locally.' },
      { title: 'Save & Review', desc: 'Download the cleaned PDF and review visible content before sharing.' },
    ],
    faqs: [
      { q: 'What else should I check before sharing?', a: 'Annotations, embedded files, visible text, and metadata inside embedded images are not stripped by this tool.' },
    ],
  },
  redact: {
    id: 'redact',
    slug: 'redact-pdf',
    title: 'Redact & Blackout',
    actionText: 'Blackout sensitive areas',
    summary: 'Black out a top band on pages',
    hint: 'Covers a fixed band 36 pt below the top edge of selected pages, burns it into page pixels (up to 50 pages), and strips metadata.',
    icon: redactIcon,
    multiple: false,
    steps: [
      { title: 'Select PDF', desc: 'Choose a document with up to 50 pages.' },
      { title: 'Choose Pages & Label', desc: 'Specify which pages to mask and enter an optional label like [REDACTED].' },
      { title: 'Save & Verify', desc: 'Open the flat image-based PDF and visually verify the masked region.' },
    ],
    faqs: [
      { q: 'Can original text underneath the band be recovered?', a: 'No. Every output page is rebuilt from final painted PNG pixels, discarding original text, links, forms, and annotations.' },
    ],
  },
};

export const defaultToolId = 'merge';

export function getToolByKey(key) {
  if (!key) return undefined;
  if (Object.hasOwn(tools, key)) return tools[key];
  return Object.values(tools).find(tool => tool.slug === key);
}

export function getOtherTools(currentId) {
  const preferred = ['scan', 'split', 'organize', 'images', 'merge', 'export'];
  return preferred.filter(id => id !== currentId).slice(0, 4).map(id => tools[id]);
}
