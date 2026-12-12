import Link from 'next/link';

/**
 * عرض نص طويل بصيغة مبسطة وآمنة (بدون HTML) لوصف الخدمات.
 *
 * الصيغة المدعومة:
 * - `## عنوان`  → عنوان فرعي (h3)
 * - `- عنصر`    → قائمة نقطية
 * - `[نص](/path)` → رابط داخلي (أو خارجي https)
 *
 * أي وسوم HTML في النص تُعرض كنص عادي، فلا حاجة لتعقيم المحتوى.
 */
const INLINE_LINK = /\[([^\]\n]{1,120})\]\((\/[^)\s]{0,200}|https:\/\/[^)\s]{0,300})\)/g;

function renderInline(text: string, keyPrefix: string) {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let index = 0;
  INLINE_LINK.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = INLINE_LINK.exec(text)) !== null) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const [, label, href] = match;
    const key = `${keyPrefix}-lnk-${index}`;

    if (href.startsWith('/')) {
      nodes.push(
        <Link key={key} href={href} className="font-semibold text-coffee-medium underline decoration-coffee-medium/30 underline-offset-4 hover:text-coffee-dark">
          {label}
        </Link>
      );
    } else {
      nodes.push(
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-coffee-medium underline decoration-coffee-medium/30 underline-offset-4 hover:text-coffee-dark"
        >
          {label}
        </a>
      );
    }

    cursor = match.index + match[0].length;
    index += 1;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ').trim() });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({ kind: 'list', items: [...list] });
      list = [];
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    if (line.startsWith('## ')) {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'heading', text: line.slice(3).trim() });
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      flushParagraph();
      list.push(line.slice(2).trim());
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

export default function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(text ?? '');
  if (!blocks.length) return null;

  return (
    <div className={className ?? 'space-y-5 text-lg leading-relaxed text-muted-foreground'}>
      {blocks.map((block, index) => {
        if (block.kind === 'heading') {
          return (
            <h3 key={`h-${index}`} className="pt-2 text-xl font-bold text-foreground md:text-2xl">
              {renderInline(block.text, `h-${index}`)}
            </h3>
          );
        }

        if (block.kind === 'list') {
          return (
            <ul key={`ul-${index}`} className="space-y-2.5">
              {block.items.map((item, itemIndex) => (
                <li key={`li-${index}-${itemIndex}`} className="flex gap-3">
                  <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coffee-medium" />
                  <span>{renderInline(item, `li-${index}-${itemIndex}`)}</span>
                </li>
              ))}
            </ul>
          );
        }

        return <p key={`p-${index}`}>{renderInline(block.text, `p-${index}`)}</p>;
      })}
    </div>
  );
}
