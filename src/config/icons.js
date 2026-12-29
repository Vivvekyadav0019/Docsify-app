import archive from 'lucide-static/icons/file-archive.svg?raw';
import arrowDown from 'lucide-static/icons/arrow-down.svg?raw';
import arrowRight from 'lucide-static/icons/arrow-right.svg?raw';
import arrowUp from 'lucide-static/icons/arrow-up.svg?raw';
import camera from 'lucide-static/icons/camera.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import chevronDown from 'lucide-static/icons/chevron-down.svg?raw';
import download from 'lucide-static/icons/download.svg?raw';
import edit from 'lucide-static/icons/crop.svg?raw';
import file from 'lucide-static/icons/file-text.svg?raw';
import image from 'lucide-static/icons/image.svg?raw';
import keyboard from 'lucide-static/icons/keyboard.svg?raw';
import layers from 'lucide-static/icons/layers-2.svg?raw';
import moon from 'lucide-static/icons/moon.svg?raw';
import monitor from 'lucide-static/icons/monitor.svg?raw';
import plus from 'lucide-static/icons/plus.svg?raw';
import preview from 'lucide-static/icons/eye.svg?raw';
import remove from 'lucide-static/icons/x.svg?raw';
import reset from 'lucide-static/icons/rotate-ccw.svg?raw';
import reverse from 'lucide-static/icons/arrow-up-down.svg?raw';
import rotate from 'lucide-static/icons/rotate-cw.svg?raw';
import save from 'lucide-static/icons/folder-down.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import share from 'lucide-static/icons/share-2.svg?raw';
import shield from 'lucide-static/icons/shield-check.svg?raw';
import sun from 'lucide-static/icons/sun.svg?raw';
import trash from 'lucide-static/icons/trash-2.svg?raw';
import upload from 'lucide-static/icons/upload-cloud.svg?raw';

export const icons = {
  archive,
  arrowDown,
  arrowRight,
  arrowUp,
  camera,
  check,
  chevronDown,
  download,
  edit,
  file,
  image,
  keyboard,
  layers,
  moon,
  monitor,
  plus,
  preview,
  remove,
  reset,
  reverse,
  rotate,
  save,
  search,
  share,
  shield,
  sun,
  trash,
  upload,
};

export function iconMarkup(svg, className = '') {
  const cls = className ? `ui-icon ${className}` : 'ui-icon';
  return svg.replace('<svg ', `<svg class="${cls}" aria-hidden="true" focusable="false" `);
}
