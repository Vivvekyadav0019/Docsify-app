<div align="center">

<a href="https://docsify-app.netlify.app/">
  <img src="docs/banner.svg" alt="Docsify: merge, scan, sign and convert. Your files stay on your device." width="100%">
</a>

<br><br>

[![Live demo](https://img.shields.io/badge/Live_demo-open-a3e635?style=for-the-badge&logo=netlify&logoColor=black)](https://docsify-app.netlify.app/)
![Tools](https://img.shields.io/badge/Tools-14-000000?style=for-the-badge)
![Uploads](https://img.shields.io/badge/File_uploads-none-000000?style=for-the-badge)

**14 PDF and document tools that run entirely in your browser.**<br>
No account, no backend, no file uploads.

🚀 Live app: [docsify-app.netlify.app](https://docsify-app.netlify.app)

[Demo](#see-it-in-action) · [Tools](#tools) · [How it works](#how-it-works) · [Run locally](#run-locally) · [Deploy](#deploy) · [Limits](#limits)

<br>

<img src="docs/preview.jpg" alt="Docsify dark-mode workspace showing the Merge PDFs tool and DustCarousel" width="100%" id="see-it-in-action">

</div>

## Why Docsify

- 🔒 **Private by design.** Documents are processed on your device and never sent to a server.
- ⚡ **Stays responsive.** PDF page operations run in a Web Worker, with progress and cancel.
- 📷 **Scan with your camera.** Capture pages, drag the corners to fix perspective, then export an A4 PDF.
- 🔗 **Chain tools.** **Continue with this PDF** sends your result straight into the next tool.
- ⌨️ **Find tools fast.** Press <kbd>Ctrl</kbd> + <kbd>K</kbd> (<kbd>⌘</kbd> + <kbd>K</kbd> on Mac).
- 🌗 **Light, dark or system theme.**

## Tools

### 📄 Pages

| Tool | What it does |
| --- | --- |
| **Merge PDFs** | Combine documents in any order |
| **Split PDF** | Extract pages, or save each one separately in a ZIP |
| **Organize PDF** | Reorder, rotate and remove pages, with undo |
| **Page numbers** | Number selected pages from any starting value |
| **Watermark PDF** | Add translucent text to selected pages |

### 🔄 Convert

| Tool | What it does |
| --- | --- |
| **Images to PDF** | Turn JPG and PNG files into one PDF |
| **PDF to images** | Export pages as JPG or PNG in a ZIP |
| **Word to PDF** | Create a plain-text PDF from a `.docx` file |
| **PDF to Word** | Export selectable text to an editable `.docx` |
| **Compress scan** | Shrink scanned PDFs by re-encoding pages as images |

### 🛡️ Capture and protect

| Tool | What it does |
| --- | --- |
| **Document scanner** | Camera or photos to a multipage PDF, with optional grayscale |
| **Sign PDF** | Draw a signature and place it on a page (visual, not cryptographic) |
| **Sanitize PDF** | Remove document metadata |
| **Redact & Blackout** | Burn a black band over the top of selected pages |

## How it works

```mermaid
flowchart LR
    A[Your file] --> B{Docsify in your browser}
    B --> C[Web Worker<br>pdf-lib]
    B --> D[PDF.js + canvas<br>render and extract]
    B --> E[docx + JSZip<br>Word and ZIP]
    C --> F[Save, download or share]
    D --> F
    E --> F
    F -.Continue with this PDF.-> B
```

**Built with** Vite, vanilla JavaScript, React 19 islands, Motion, pdf-lib, PDF.js, docx, JSZip and Originkit UI components.

> The interface loads its fonts from Google Fonts. Your documents are not part of those requests.

## Run locally

You need **Node.js 22** and npm.

```sh
git clone https://github.com/Vivvekyadav0019/Docsify-app.git
cd Docsify-app
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run the unit tests |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Preview the production build |

## Deploy

No environment variables are needed.

- **Netlify:** import the repo. [`netlify.toml`](netlify.toml) sets the build command, publish folder, redirects and headers.
- **Vercel:** import the repo. [`vercel.json`](vercel.json) does the same.

## Project structure

<details>
<summary>Show folders</summary>

```text
docs/              README banner and preview screenshot
src/
├── main.js        App shell, tool views and events
├── style.css      Design tokens and layout
├── config/        Tool metadata, icons and limits
├── core/          PDF, Word, ZIP, redaction and worker logic
├── features/      Camera, scanner, page picker and file delivery
├── islands/       React components
├── components/    Legal dialogs and Originkit UI
└── utils/         Filenames, ranges, routing, theme, rate limit
tests/             Node test runner
```

</details>

## Limits

| Limit | Value |
| --- | --- |
| Files per job | 50 |
| Total size | 100 MB |
| Pages per job | 500 |
| PDF to images, Compress scan, Redact | 50 pages |

- **No OCR.** PDF to Word needs selectable text and does not rebuild the original layout.
- **Word to PDF** drops formatting and images, and supports Western European characters only. Watermark text has the same character limit.
- **Compress scan** and **Redact & Blackout** turn pages into images, so selectable text, links, forms and annotations are lost.
- **Redact & Blackout** covers a fixed top band only. Check the saved file before you share it.

<div align="center">

---

If Docsify saved you some time, consider giving it a ⭐

</div>

---

Original idea by [hb-codes11](https://github.com/hb-codes11).
