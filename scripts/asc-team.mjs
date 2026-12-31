// Prints the Apple team's id, which App Store Connect gives with the app's id (made there the first time).
// Usage: ASC_KEY_ID=… ASC_ISSUER_ID=… node scripts/asc-team.mjs <key file>
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const APP = 'com.cookwithsalt.app';
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const unsigned = `${part({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' })}.${part({
  ...{ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' },
})}`;
const key = createPrivateKey(readFileSync(process.argv[2]));
const token = `${unsigned}.${sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;

const ask = async (path, body) => {
  const res = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const said = await res.json();
  if (!res.ok) throw new Error(`Apple: ${res.status} ${said.errors?.[0]?.detail ?? ''}`);
  return said.data;
};

const found = (await ask(`bundleIds?filter[identifier]=${APP}`)).find(
  (b) => b.attributes.identifier === APP,
);
const id =
  found ??
  (await ask('bundleIds', {
    data: { type: 'bundleIds', attributes: { identifier: APP, name: 'Salt', platform: 'IOS' } },
  }));
console.log(id.attributes.seedId);
