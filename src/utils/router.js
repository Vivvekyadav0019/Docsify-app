import { defaultToolId, getToolByKey, tools } from '../config/tools.js';

export function getInitialToolId() {
  const hash = location.hash.replace(/^#\/?/, '');
  const hashTool = getToolByKey(hash);
  if (hashTool) return hashTool.id;
  const path = location.pathname.replace(/^\/|\/$/g, '');
  return getToolByKey(path)?.id ?? defaultToolId;
}

export function syncRoute(toolId, navigate = false) {
  const tool = tools[toolId];
  if (!tool) return;
  document.title = `${tool.title} — Docsify`;
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = tool.hint;
  if (navigate) {
    const target = new URL('/', location.origin);
    target.hash = toolId === defaultToolId ? '' : '/' + tool.slug;
    if (target.href !== location.href) history.pushState(null, '', target);
  }
}
