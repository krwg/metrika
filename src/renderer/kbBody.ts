export type KbBodyBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] };

/** Parse article body: ## / ### headings, - bullets, 1. numbered lists, blank-line paragraphs. */
export function parseKbBody(source: string): KbBodyBlock[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: KbBodyBlock[] = [];
  let para: string[] = [];
  let bullets: string[] = [];
  let numbered: string[] = [];

  const flushPara = () => {
    const text = para.join(' ').trim();
    if (text) blocks.push({ type: 'p', text });
    para = [];
  };
  const flushBullets = () => {
    if (bullets.length) blocks.push({ type: 'ul', items: [...bullets] });
    bullets = [];
  };
  const flushNumbered = () => {
    if (numbered.length) blocks.push({ type: 'ol', items: [...numbered] });
    numbered = [];
  };
  const flushLists = () => {
    flushBullets();
    flushNumbered();
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushPara();
      flushLists();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushPara();
      flushLists();
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushPara();
      flushLists();
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
      continue;
    }

    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      flushPara();
      flushNumbered();
      bullets.push(bullet[1].trim());
      continue;
    }

    const num = trimmed.match(/^\d+\.\s+(.+)$/);
    if (num) {
      flushPara();
      flushBullets();
      numbered.push(num[1].trim());
      continue;
    }

    flushLists();
    para.push(trimmed);
  }

  flushPara();
  flushLists();
  return blocks;
}
