import type { Try } from './trip';

/** How long the server had it, in ms: `took` in supabase/functions/_shared/pictures.ts. */
const TOOK = 'x-took';

type Request = {
  method?: 'POST' | 'PUT';
  headers: Record<string, string>;
  body: string | Uint8Array<ArrayBuffer>;
  /** The answer so far, each time there's more. */
  onText?: (all: string) => void;
};

/** One request, whose answer comes bit by bit and says how long the server had it. The connection goes when `t` is over. */
export const send = (url: string, { method = 'POST', headers, body, onText }: Request, t: Try) =>
  new Promise<{ status: number; text: string; header: (name: string) => string | null }>(
    (resolve, reject) => {
      if (t.signal.aborted) return reject(new Error('Cancelled'));
      const xhr = new XMLHttpRequest();
      t.signal.addEventListener('abort', () => xhr.abort());
      xhr.open(method, url);
      for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
      if (onText)
        xhr.onprogress = () => {
          t.heard();
          onText(xhr.responseText);
        };
      xhr.onload = () => {
        const took = xhr.getResponseHeader(TOOK);
        t.heard(took ? Number(took) : undefined);
        resolve({
          ...{ status: xhr.status, text: xhr.responseText },
          header: (name) => xhr.getResponseHeader(name),
        });
      };
      xhr.onerror = () => reject(new Error('The connection was lost'));
      t.part(body.length);
      xhr.send(body);
    },
  );
