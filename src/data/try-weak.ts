/* eslint-disable */
import { File, Paths } from 'expo-file-system';
import { AppState } from 'react-native';
import { hearSound, uploadVideo } from './remote';
import { send } from './send';
import { newTrip } from './trip';

const t0 = Date.now();
const note = (what: string, more: object = {}) =>
  void fetch('http://127.0.0.1:9100/note', { method: 'POST', body: JSON.stringify({ s: (Date.now() - t0) / 1000, what, ...more }) }).catch(() => {});
const line = (l: string) => fetch(`http://127.0.0.1:9100/line?${l}`);
const run = async (name: string, how: string, work: () => Promise<unknown>) => {
  await line(how);
  note(`${name}: begins`);
  const began = Date.now();
  try {
    const is = await work();
    note(`${name}: done`, { is, ms: Date.now() - began });
  } catch (e) {
    note(`${name}: failed`, { why: String(e), ms: Date.now() - began });
  }
};
const video = () => {
  const f = new File(Paths.cache, 'video.mp4');
  if (f.exists) f.delete();
  f.create();
  const h = f.open('w' as never);
  const piece = new Uint8Array(1_000_000).fill(7);
  return (async () => {
    for (let i = 0; i < 20; i++) await h.writeBytes(piece);
    h.close();
    return f.uri;
  })();
};
const saying = (name: string) => {
  let was = '';
  return (l: { is: string; sent: number; total: number }) => {
    if (l.is !== was) note(`${name}: ${l.is}`, { sent: l.sent });
    was = l.is;
  };
};
AppState.addEventListener('change', (s) => note(`app ${s}`));
void (async () => {
  await new Promise((r) => setTimeout(r, 4000));
  const uri = await video();
  note('video made');
  const sound = new Uint8Array(900_000).fill(5);
  // How finely iOS says what has gone.
  await run('grain', 'up=100000', () => {
    const moves: [number, number][] = [];
    const began = Date.now();
    const t = { n: 0, weak: false, slow: false, signal: new AbortController().signal, heard() {}, gone: () => note('grain: all gone', { ms: Date.now() - began }), moved: (n: number) => void moves.push([Date.now() - began, n]) };
    return send('http://127.0.0.1:9101/functions/v1/hear', { headers: { 'content-type': 'audio/aac' }, body: sound }, t).then(() => {
      const gaps = moves.slice(1).map((m, i) => [m[0] - moves[i][0], m[1] - moves[i][1]]);
      return { events: moves.length, longest: Math.max(...gaps.map((g) => g[0])), biggest: Math.max(...gaps.map((g) => g[1])), first: moves.slice(0, 6) };
    });
  });
  await run('hear at 30', 'up=30000', () => hearSound(sound, newTrip(saying('hear at 30'))));
  await run('hear over cuts', 'up=200000&cut=3', () => hearSound(sound.slice(0, 450_000) as never, newTrip(saying('hear over cuts'))));
  await run('video over cuts', 'up=1000000&cut=6', () => uploadVideo(uri, { onLine: saying('video over cuts') }));
  await run('video dead', 'up=1000000&dead=6,70', () => uploadVideo(uri, { onLine: saying('video dead') }));
  note('leave now');
  await run('video left', 'up=400000', () => uploadVideo(uri, { onLine: saying('video left') }));
  note('leave now, again');
  await run('pieces left', 'up=400000', () => uploadVideo(uri, { weak: true, onLine: saying('pieces left') }));
  await line('up=9000000');
  note('all done');
})();
