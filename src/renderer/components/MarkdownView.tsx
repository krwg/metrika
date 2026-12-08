import { useMemo } from 'react';
import { marked } from 'marked';

marked.setOptions({
  gfm: true,
  breaks: true,
});

type Props = {
  source: string;
  className?: string;
};

function sanitizeHref(href: string) {
  const value = String(href || '').trim();
  if (!value) return '#';
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(value)) return value;
  return '#';
}

export default function MarkdownView({ source, className }: Props) {
  const html = useMemo(() => {
    const raw = String(source || '');
    if (!raw.trim()) return '';
    try {
      const parsed = marked.parse(raw, { async: false }) as string;
      return parsed
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/\shref="([^"]*)"/gi, (_m, href) => ` href="${sanitizeHref(href)}" rel="noreferrer noopener" target="_blank"`)
        .replace(/\ssrc="([^"]*)"/gi, (_m, src) => {
          const safe = /^(https?:|data:image\/|metrika-photo:)/i.test(String(src || '')) ? src : '';
          return safe ? ` src="${safe}"` : ' src=""';
        });
    } catch {
      return `<pre>${raw.replace(/[<>&]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[ch] || ch))}</pre>`;
    }
  }, [source]);

  return (
    <div
      className={`markdown-view${className ? ` ${className}` : ''}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
