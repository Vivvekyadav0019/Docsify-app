import JSZip from 'jszip';
import { MAX_DOCX_XML_BYTES } from '../config/limits.js';

const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export async function readDocxLines(bytes, signal) {
  const archive = await JSZip.loadAsync(bytes).catch(() => {
    throw new Error('Choose a valid DOCX file. Legacy .doc files are unsupported.');
  });
  signal.throwIfAborted();

  const entry = archive.file('word/document.xml');
  if (!entry) throw new Error('This archive does not contain a valid Word document.');

  const xml = await new Promise((resolve, reject) => {
    const decoder = new TextDecoder();
    const chunks = [];
    let totalBytes = 0;
    const stream = entry.internalStream('uint8array');

    stream
      .on('data', chunk => {
        totalBytes += chunk.byteLength;
        if (signal.aborted || totalBytes > MAX_DOCX_XML_BYTES) {
          stream.pause();
          reject(new Error('This Word document is too large to convert in browser memory.'));
          return;
        }
        chunks.push(decoder.decode(chunk, { stream: true }));
      })
      .on('error', reject)
      .on('end', () => {
        chunks.push(decoder.decode());
        resolve(chunks.join(''));
      });
    stream.resume();
  });

  signal.throwIfAborted();
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.doctype || doc.querySelector('parsererror')) {
    throw new Error('The Word document XML appears damaged.');
  }

  const paragraphs = [...doc.getElementsByTagNameNS(WORD_NS, 'p')];
  const lines = paragraphs.flatMap(paragraph => {
    const descendants = [...paragraph.getElementsByTagNameNS(WORD_NS, '*')].filter(node => {
      let parent = node.parentElement;
      while (parent && !(parent.namespaceURI === WORD_NS && parent.localName === 'p')) {
        parent = parent.parentElement;
      }
      return parent === paragraph;
    });

    return descendants
      .map(node => {
        if (node.localName === 't') return node.textContent;
        if (node.localName === 'tab') return '    ';
        if (node.localName === 'br' || node.localName === 'cr') return '\n';
        return '';
      })
      .join('')
      .replace(/\r\n?/g, '\n')
      .replace(/\t/g, '    ')
      .split('\n');
  });

  if (!lines.some(line => line.trim())) {
    throw new Error('This Word document has no text to export.');
  }
  return lines;
}
