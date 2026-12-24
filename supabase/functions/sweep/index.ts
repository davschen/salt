// Deletes photos of what people made that nothing shows any more (migration photos, `lost_photos`).
// The database calls it when there are some. It only tidies, so anyone may ask.
import { admin } from '../_shared/admin.ts';

Deno.serve(async () => {
  const { data, error } = await admin.rpc('lost_photos');
  const names = (data ?? []) as string[];
  // At most a hundred at a time; the rest goes ten minutes later.
  const gone = names.length
    ? await admin.storage.from('made').remove(names.slice(0, 100))
    : { error: null };
  const failed = error ?? gone.error;
  if (failed) console.error('sweep', failed.message);
  else console.log('sweep', names.length);
  return Response.json({ ok: !failed }, { status: failed ? 500 : 200 });
});
