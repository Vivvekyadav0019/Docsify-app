# Docsify

Docsify is a privacy-first toolkit built for everyday PDF and document workflows without ever sending your files to the cloud. All processing happens directly in your browser — no accounts, no backend, and no uploads.

## Included Tools (14)

- **Pages:** Merge PDFs, Split PDF, Organize PDF, Page numbers, Watermark PDF
- **Convert:** Images to PDF, PDF to images, Word to PDF, PDF to Word, Compress scan
- **Capture & protect:** Document scanner, Sign PDF, Sanitize PDF, Redact & Blackout

## Project Structure

```text
.
├── index.html                  # App entry HTML
├── package.json                # Dependencies, scripts, Node engine (>=22.13)
├── package-lock.json           # Locked dependency tree
├── vite.config.js              # Vite build & ES worker configuration
├── vercel.json                 # Vercel deploy config, SPA rewrite, headers
├── netlify.toml                # Netlify deploy config, SPA redirect, headers
├── .nvmrc                      # Node 22 version pin
├── .gitignore                  # Ignores node_modules, dist, .originkit, .env
├── public/
│   └── favicon.svg             # App icon
├── src/
│   ├── main.js                 # App shell, tool views, state & event wiring
│   ├── style.css               # Design tokens (light/pitch-black dark), layout
│   ├── components/
│   │   ├── legal.js            # Privacy policy, terms, about dialogs
│   │   └── originkit/ui/       # Downloaded Originkit UI components
│   ├── config/
│   │   ├── icons.js            # Icon definitions (lucide-static)
│   │   ├── limits.js           # File, size, and page caps
│   │   └── tools.js            # Tool metadata, routes, copy & FAQs
│   ├── core/
│   │   ├── worker.js           # Background Web Worker for pdf-lib jobs
│   │   ├── pdf-ops.js          # Merge, split, organize helpers
│   │   ├── pdf-renderer.js     # pdfjs-dist rendering & worker setup
│   │   ├── pdf-images.js       # PDF-to-image export helpers
│   │   ├── convert.js          # Images/text to PDF helpers
│   │   ├── docx-reader.js      # .docx XML text extractor
│   │   ├── word.js             # PDF text to .docx builder
│   │   ├── stamp.js            # Watermark & page number stamping
│   │   ├── protect.js          # Sign & sanitize PDF helpers
│   │   ├── redact.js           # Pixel-burned top-band redaction
│   │   ├── scan-geometry.js    # Perspective homography & corner math
│   │   └── zip.js              # ZIP packaging (JSZip)
│   ├── features/
│   │   ├── camera.js           # Live camera capture with fallbacks
│   │   ├── delivery.js         # File save/download/share & workflow chaining
│   │   ├── page-picker.js      # Reorder/rotate/delete page grid with undo
│   │   ├── scan.js             # Scanner workflow controller
│   │   └── scan-editor.js      # Interactive 4-corner crop editor
│   ├── islands/
│   │   ├── mount.jsx           # React 19 island mounts
│   │   ├── islands.css         # Island wrapper styles
│   │   ├── BrandWordmark.jsx   # PixelDrift "Docsify" wordmark
│   │   ├── ThemeSwitch.jsx     # Neutral frosted-glass theme switcher
│   │   ├── ToolDustCarousel.jsx# DustCarousel tool selector (14 cards)
│   │   ├── VelourActionButton.jsx # VelourBolster primary/secondary buttons
│   │   ├── FormatToggle.jsx    # Animated image format segmented toggle
│   │   ├── ClearButton.jsx     # Clear queue button with 8s undo fuse
│   │   └── ProgressRing.jsx    # Job progress indicator
│   └── utils/
│       ├── filenames.js        # Safe filename sanitization
│       ├── ranges.js           # Page range parser
│       ├── rate-limit.js       # Client-side action throttle
│       ├── router.js           # Hash/path tool routing
│       └── theme.js            # Light/dark/system theme persistence
└── tests/                      # Node built-in unit tests
```

## Architecture

- **Shell:** Vite + Vanilla JavaScript with focused React 19 + Motion islands (`BrandWordmark`, `ThemeSwitch`, `ToolDustCarousel`, `VelourActionButton`, `FormatToggle`, `ClearButton`, `ProgressRing`).
- **Processing Worker (`src/core/worker.js`):** Runs `pdf-lib` operations off the main thread with progress updates and cancellation.
- **Rendering & Extraction (`src/core/pdf-renderer.js`):** Uses `pdfjs-dist` (`isEvalSupported: false`, `useWasm: false`) plus offscreen `<canvas>` for previews, image export, scan compression, text extraction, and pixel-burned redaction.
- **Scanner:** Live camera capture (`getUserMedia`), homography corner correction, 90° rotation, and optional grayscale conversion.
- **Delivery:** Safe filenames, `showSaveFilePicker()` when supported, download fallback, share sheet, and **Continue with this PDF** chaining.

## Run Locally

Requires **Node.js 22.13+** and npm.

```sh
npm install
npm run dev
```

## Scripts

```sh
npm test       # Run Node unit tests
npm run build  # Build production bundle into dist/
npm run preview
```

## Deploy

### GitHub
Push this folder to a new GitHub repository (for example, `docsify`). `.gitignore` excludes `node_modules/`, `dist/`, `.originkit/`, and `.env*` files.

```sh
git init
git add .
git commit -m "Initial commit: Docsify"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Vercel
1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Vercel auto-detects **Vite** using `vercel.json` (`npm run build` → `dist`).
3. No environment variables are required. Click **Deploy**.

### Netlify
1. Go to [app.netlify.com/start](https://app.netlify.com/start) and import your GitHub repository.
2. Netlify reads `netlify.toml` (`npm run build` → `dist`, Node `22`).
3. No environment variables are required. Click **Deploy site**.

## Known Scope Limits

- Maximum 50 files, 100 MB total, and 500 pages per job (50 pages max for PDF-to-images, Compress scan, and Redact & Blackout).
- PDF to Word extracts selectable text only (no OCR or layout reconstruction).
- Word to PDF renders plain text from `.docx` files using Western European (WinAnsi) characters.
- Watermark PDF and Page numbers support Western European characters on 0°/90°/180°/270° rotated pages.
- Redact & Blackout covers a fixed top band on selected pages and rebuilds every page as an image.
