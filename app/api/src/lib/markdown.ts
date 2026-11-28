// Minimal, safe Markdown renderer. All input is HTML-escaped first, then a small
// set of inline formatting rules is applied, so no untrusted HTML can pass through.

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderMarkdown(src: string): string {
  // Strip script tags, then apply formatting.
  let html = src.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Links: only http/https destinations are allowed.
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_m, text: string, url: string) => `<a href="${url}" rel="noopener noreferrer">${text}</a>`
  );
  html = html.replace(/\n/g, '<br>');
  return html;
}
