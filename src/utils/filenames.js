export function outputFilename(input, fallback) {
  const dot = fallback.lastIndexOf('.');
  const extension = dot >= 0 ? fallback.slice(dot) : '';
  let name = String(input ?? '').trim().replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '-');
  while (extension && name.toLowerCase().endsWith(extension.toLowerCase())) {
    name = name.slice(0, -extension.length).trimEnd();
  }
  name = [...name].slice(0, 100).join('').replace(/^[. ]+|[. ]+$/g, '');
  if (!name) return fallback;
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) {
    name = '_' + name;
  }
  return name + extension;
}

export function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  if (bytes >= 1024) return Math.ceil(bytes / 1024) + ' KB';
  return bytes + ' B';
}
