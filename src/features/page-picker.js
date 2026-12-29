import { iconMarkup, icons } from '../config/icons.js';
import { pageSelection } from '../utils/ranges.js';

export function createPagePicker({ grid, toolbar, feedback, rangeInput, onChange }) {
  let controller;
  let pages = [];
  let objectUrls = [];
  let organizing = false;
  let disabled = false;
  let draggedPage;
  const history = [];

  const reverseBtn = toolbar.querySelector('[data-page-action="reverse"]');
  const rotateAllBtn = toolbar.querySelector('[data-page-action="rotate"]');
  const undoBtn = toolbar.querySelector('[data-page-action="undo"]');
  const countLabel = toolbar.querySelector('#page-tools-count');

  const syncToolbar = () => {
    toolbar.hidden = !organizing || !pages.length;
    countLabel.textContent = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;
    reverseBtn.disabled = disabled || pages.length < 2;
    rotateAllBtn.disabled = disabled || !pages.length;
    undoBtn.disabled = disabled || !history.length;
  };

  const snapshot = () => {
    history.push(pages.map(page => ({ page, turn: page.turn })));
    if (history.length > 30) history.shift();
  };

  const batchEdit = (button, mutate) => {
    if (button.disabled) return;
    snapshot();
    mutate();
    onChange(false);
    render();
  };

  reverseBtn.addEventListener('click', () => batchEdit(reverseBtn, () => pages.reverse()));
  rotateAllBtn.addEventListener('click', () =>
    batchEdit(rotateAllBtn, () => {
      for (const page of pages) page.turn = (page.turn + 90) % 360;
    })
  );
  undoBtn.addEventListener('click', () => {
    if (undoBtn.disabled) return;
    pages = history.pop().map(({ page, turn }) => {
      page.turn = turn;
      return page;
    });
    onChange(false);
    render();
    if (undoBtn.disabled) rotateAllBtn.focus();
  });

  const movePage = (page, targetIndex) => {
    pages.splice(pages.indexOf(page), 1);
    pages.splice(targetIndex, 0, page);
  };

  function reset() {
    controller?.abort();
    controller = undefined;
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    objectUrls = [];
    pages = [];
    history.length = 0;
    draggedPage = undefined;
    grid.replaceChildren();
    grid.hidden = true;
    feedback.textContent = '';
    syncToolbar();
  }

  function render(focusTarget) {
    const selected = new Set();
    try {
      if (rangeInput.value.trim()) {
        for (const index of pageSelection(rangeInput.value, pages.length)) {
          selected.add(index);
        }
      }
    } catch {
      // Allow incomplete typing inside range input without blocking UI.
    }

    const cards = pages.map((page, position) => {
      const item = document.createElement('li');
      item.dataset.page = String(page.index);

      const img = document.createElement('img');
      img.alt = '';
      img.style.rotate = `${page.turn}deg`;
      if (page.url) img.src = page.url;

      const label = `Page ${page.index + 1}`;

      if (!organizing) {
        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'page-tile-select';
        selectBtn.dataset.action = 'select';
        selectBtn.disabled = disabled;
        selectBtn.setAttribute('aria-pressed', String(selected.has(page.index)));
        selectBtn.append(img, label);
        selectBtn.addEventListener('click', () => {
          if (selected.has(page.index)) selected.delete(page.index);
          else selected.add(page.index);
          rangeInput.value = [...selected].map(i => i + 1).join(', ');
          onChange(false);
          render([page.index, 'select']);
        });
        item.append(selectBtn);
        return item;
      }

      const caption = document.createElement('span');
      caption.className = 'page-tile-label';
      caption.textContent = label;
      item.append(img, caption);

      item.draggable = !disabled;
      item.addEventListener('dragstart', event => {
        draggedPage = page;
        event.dataTransfer.setData('text/plain', label);
      });
      item.addEventListener('dragend', () => {
        draggedPage = undefined;
      });
      item.addEventListener('dragover', event => {
        if (draggedPage) event.preventDefault();
      });
      item.addEventListener('drop', event => {
        if (!draggedPage || disabled) return;
        event.preventDefault();
        event.stopPropagation();
        if (pages.indexOf(draggedPage) !== position) {
          snapshot();
          movePage(draggedPage, position);
        }
        draggedPage = undefined;
        onChange(false);
        render();
      });

      const bar = document.createElement('div');
      bar.className = 'page-tile-actions';
      const specs = [
        [icons.arrowUp, 'Move earlier', () => movePage(page, position - 1), position === 0],
        [icons.arrowDown, 'Move later', () => movePage(page, position + 1), position === pages.length - 1],
        [icons.rotate, 'Rotate 90°', () => { page.turn = (page.turn + 90) % 360; }, false],
        [icons.remove, 'Remove', () => pages.splice(position, 1), pages.length === 1],
      ];

      for (const [svg, action, run, blocked] of specs) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'icon-btn';
        btn.innerHTML = iconMarkup(svg);
        btn.title = action;
        btn.dataset.action = action;
        btn.setAttribute('aria-label', `${action} ${label.toLowerCase()}`);
        btn.disabled = disabled || blocked;
        btn.addEventListener('click', () => {
          snapshot();
          run();
          onChange(false);
          const nextFocusPage = pages.includes(page)
            ? page.index
            : pages[Math.min(position, pages.length - 1)].index;
          render([nextFocusPage, action]);
        });
        bar.append(btn);
      }

      item.append(bar);
      return item;
    });

    grid.replaceChildren(...cards);
    grid.hidden = !cards.length;
    syncToolbar();

    if (focusTarget) {
      const card = cards.find(el => Number(el.dataset.page) === focusTarget[0]);
      const enabledButtons = [...(card?.querySelectorAll('button:enabled') ?? [])];
      (enabledButtons.find(btn => btn.dataset.action === focusTarget[1]) ?? enabledButtons[0])?.focus();
    }
  }

  async function load(file, editMode, restoredEdits) {
    reset();
    organizing = editMode;
    if (!file) return;

    controller = new AbortController();
    const { signal } = controller;
    feedback.textContent = 'Rendering page thumbnails…';

    try {
      const [{ withPdf, renderPageBlob }, bytes] = await Promise.all([
        import('../core/pdf-renderer.js'),
        file.arrayBuffer(),
      ]);
      await withPdf(bytes, signal, async pdf => {
        pages = organizing && restoredEdits?.length
          ? restoredEdits.map(item => ({ ...item }))
          : Array.from({ length: pdf.numPages }, (_, index) => ({ index, turn: 0 }));

        render();
        onChange(true);
        feedback.textContent = organizing
          ? 'Drag cards or use buttons to reorder, rotate, and remove pages.'
          : 'Select thumbnails or type a range. Leave blank to include all pages.';

        const list = [...pages];
        for (const page of list) {
          try {
            const blob = await renderPageBlob(pdf, page.index, 140, signal);
            if (signal.aborted) return;
            page.url = URL.createObjectURL(blob);
            objectUrls.push(page.url);
            const img = grid.querySelector(`[data-page="${page.index}"] img`);
            if (img) img.src = page.url;
          } catch {
            if (signal.aborted) return;
          }
        }
      });
    } catch {
      if (!signal.aborted) {
        feedback.textContent = 'Could not preview this PDF. Make sure it is valid and unlocked.';
      }
    }
  }

  return {
    load,
    reset,
    updateRange: () => render(),
    setDisabled(next) {
      if (disabled === next) return;
      disabled = next;
      render();
    },
    getEdits: () => pages.map(({ index, turn }) => ({ index, turn })),
  };
}
