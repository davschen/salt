import type { Try } from './trip';

type Request = {
  method?: 'POST' | 'PUT';
  headers: Record<string, string>;
  body: string | Uint8Array<ArrayBuffer>;
  /** The answer so far, each time there's more. */
  onText?: (all: string) => void;
};

/** One request that says how far it is, which `fetch` doesn't. The connection goes when `t` is over. */
export const send = (url: string, { method = 'POST', headers, body, onText }: Request, t: Try) =>
  new Promise<{ status: number; text: string; header: (name: string) => string | null }>(
    (resolve, reject) => {
      if (t.signal.aborted) return reject(new Error('Cancelled'));
      const xhr = new XMLHttpRequest();
      t.signal.addEventListener('abort', () => xhr.abort());
      xhr.open(method, url);
      for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
      xhr.upload.onprogress = ({ loaded, total }) => {
        t.moved(loaded, total || undefined);
        if (total && loaded >= total) t.gone();
      };
      if (onText)
        xhr.onprogress = () => {
          t.gone();
          t.heard();
          onText(xhr.responseText);
        };
      xhr.onload = () =>
        resolve({
          ...{ status: xhr.status, text: xhr.responseText },
          header: (name) => xhr.getResponseHeader(name),
        });
      xhr.onerror = () => reject(new Error('The connection was lost'));
      t.moved(0, body.length);
      xhr.send(body);
    },
  );
