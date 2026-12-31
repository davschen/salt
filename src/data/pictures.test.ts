import { asked, pack, PACKED } from '../../supabase/functions/_shared/pictures';

it('packs pictures as they are, and the server reads the same question', async () => {
  const jpeg = btoa(String.fromCharCode(...Array.from({ length: 20_000 }, (_, i) => i % 256)));
  const question = {
    frames: [
      { time: 0, jpeg },
      { time: 1.5, jpeg: btoa('b') },
    ],
    title: 'Açaí',
  };
  const body = pack(question);
  expect(body.length).toBeLessThan(JSON.stringify(question).length * 0.8);
  const req = (type: string, answer: object) =>
    ({ headers: { get: () => type }, ...answer }) as unknown as Request;
  const packed = req(PACKED, { arrayBuffer: async () => body.buffer });
  await expect(asked(packed)).resolves.toEqual(question);
  await expect(asked(req('application/json', { json: async () => question }))).resolves.toEqual(
    question,
  );
  const cut = req(PACKED, { arrayBuffer: async () => body.slice(0, 900).buffer });
  await expect(asked(cut)).resolves.toEqual({});
});
