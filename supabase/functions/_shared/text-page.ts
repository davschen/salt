// cookwithsalt.com/privacy, /terms and /help, from their Markdown. Pure; tests in src/data/page.test.ts.
import { escape } from './notify.ts';
import { html, notHere, wrap } from './page.ts';

/** The planner opens a page by adding it here, once the owner has read it: 'privacy', 'terms', 'help'. */
export const OPEN: string[] = [];

/** A text with a [BRACKET] left, or that still calls itself a draft, never shows. */
export const unfinished = (text: string) =>
  /\\\[|\[[A-Z][A-Z ]+\]/.test(text) || /^# .*draft/im.test(text);

const STYLE = `
.text{padding:24px 20px max(48px,env(safe-area-inset-bottom))}
.text .mark{display:inline-block;font:400 32px/30px "Salt Serif",serif;letter-spacing:-2.56px;color:var(--text);text-decoration:none;padding:7px 0}
.text h1{font-size:56px;line-height:52px;margin:40px 0 24px -2px}
.text h2{font-size:32px;line-height:32px;letter-spacing:-1px;margin:48px 0 12px -1px}
.text p,.text li{color:var(--muted);text-wrap:pretty;overflow-wrap:break-word}
.text p{margin:0 0 14px}
.text strong{font-weight:500;color:var(--text)}
.text p>strong:only-child{display:block}
.text ul{padding:0 0 0 18px;margin:0 0 14px}
.text li{margin:0 0 10px}
.text a{color:var(--text)}
.text dl{margin:0 0 14px;border-top:1px solid var(--rule)}
.text dl div{padding:12px 0;border-bottom:1px solid var(--rule)}
.text dt{font-weight:500}
.text dd{color:var(--muted)}
`.trim();

const inline = (text: string) =>
  escape(text.replace(/\\([[\]*_])/g, '$1'))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(
      /\bhttps:\/\/[^\s<]*[^\s<.,)]/g,
      (link) => `<a href="${link}" rel="noopener">${link.slice(8)}</a>`,
    )
    .replace(/\b[\w.]+@[\w-]+(\.[\w-]+)+/g, (mail) => `<a href="mailto:${mail}">${mail}</a>`);

const cells = (row: string) =>
  row
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());

/** As much Markdown as these texts use: headings, paragraphs, lists, bold and tables (as a list: they fit a phone). */
export function toHtml(markdown: string) {
  const out: string[] = [];
  for (const block of markdown.trim().split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim());
    const heading = /^(#{1,2}) (.*)/.exec(lines[0]);
    if (heading) {
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      lines.shift();
    }
    if (!lines.length) continue;
    if (lines[0].startsWith('|')) {
      const [top, , ...rows] = lines.map(cells);
      // The third column on needs its heading: under the others it says nothing by itself.
      const cell = (c: string, i: number) => `<dd>${inline(i ? `${top[i + 1]}: ${c}` : c)}</dd>`;
      out.push(
        `<dl>${rows.map(([name, ...rest]) => `<div><dt>${inline(name)}</dt>${rest.map(cell).join('')}</div>`).join('')}</dl>`,
      );
    } else if (lines[0].startsWith('- ')) {
      const items = lines.join('\n').split(/^- /m).slice(1);
      out.push(
        `<ul>${items.map((i) => `<li>${inline(i.trim().replace(/\n/g, ' '))}</li>`).join('')}</ul>`,
      );
    } else {
      // A question and its answer: the question on a line of its own.
      const asked = /^\*\*[^*]+\*\*$/.test(lines[0]) && lines.length > 1 ? lines.shift() : null;
      out.push(`<p>${asked ? inline(asked) : ''}${inline(lines.join(' '))}</p>`);
    }
  }
  return out.join('');
}

export function textPage(name: string, text: string | undefined, open = OPEN) {
  if (!text || !open.includes(name) || unfinished(text)) return notHere();
  const title = /^# (.*)/.exec(text)?.[1] ?? 'salt';
  return html(
    200,
    wrap(
      `${title} · salt`,
      '',
      `<main class="text"><a class="mark" href="/">salt</a>${toHtml(text)}</main>`,
      STYLE,
    ),
  );
}
