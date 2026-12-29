import JSZip from 'jszip';
import { combine } from './pdf-ops.js';

export async function zipPages(pdf, pages) {
  const zip = new JSZip();
  for (const page of pages) {
    const bytes = await combine([{ pdf, pages: [page] }]);
    zip.file(`page-${String(page + 1).padStart(3, '0')}.pdf`, bytes);
  }
  return zip.generateAsync({ type: 'blob' });
}
