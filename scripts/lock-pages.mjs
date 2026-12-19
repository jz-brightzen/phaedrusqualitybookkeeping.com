#!/usr/bin/env node
// Locks the password-protected pages during the Vercel build.
//
// Runs after `hugo`. For every folder protected/<slug>/ that holds both
//   gate.html     the password prompt, with the token __PQB_LOCKED_DATA__ where the locked data goes
//   content.html  the page to protect (unlocked)
// it encrypts content.html with the password in the environment variable
// PQB_LOCK_<SLUG> (slug upper-cased, anything not A-Z or 0-9 turned into _),
// and writes the locked page to public/<slug>/index.html.
//
// Encryption matches the gates already in use: PBKDF2-SHA256 (250,000 rounds,
// 16-byte salt) -> AES-256-GCM (12-byte IV), all base64, decrypted in the browser.
//
// Fails safe: if any page that has content.html is missing its variable, the
// build stops and nothing is deployed. The password is never printed.
// A folder with gate.html but no content.html is skipped; the locked copy
// committed in static/<slug>/ (if any) is served as before.

import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { webcrypto as crypto } from 'node:crypto';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'protected');
const OUT = path.join(ROOT, 'public');
const TOKEN = '__PQB_LOCKED_DATA__';
const ITER = 250000;

const b64 = (u8) => Buffer.from(u8).toString('base64');
const envName = (slug) => 'PQB_LOCK_' + slug.toUpperCase().replace(/[^A-Z0-9]/g, '_');
const exists = (p) => stat(p).then(() => true, () => false);

async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function lock(plain, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)));
  // Round trip, so a bad lock never ships.
  const back = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, c));
  if (back !== plain) throw new Error('round-trip check failed');
  return { s: b64(salt), i: b64(iv), c: b64(c), n: ITER };
}

// A few distinctive lines of the unlocked page must not appear in the output.
function leaks(plain, out) {
  const lines = plain.split('\n').map((l) => l.trim()).filter((l) => l.length >= 40);
  const step = Math.max(1, Math.floor(lines.length / 20));
  for (let k = 0; k < lines.length; k += step) if (out.includes(lines[k])) return true;
  return false;
}

async function main() {
  if (!(await exists(SRC))) { console.log('lock-pages: no protected/ folder, nothing to lock'); return; }
  if (!(await exists(OUT))) throw new Error('public/ not found; run hugo first');

  const slugs = (await readdir(SRC, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const todo = [];
  const missing = [];
  for (const slug of slugs) {
    const dir = path.join(SRC, slug);
    const hasGate = await exists(path.join(dir, 'gate.html'));
    const hasContent = await exists(path.join(dir, 'content.html'));
    if (!hasContent) { console.log(`lock-pages: /${slug}/ has no content.html, keeping the committed locked copy`); continue; }
    if (!hasGate) throw new Error(`protected/${slug}/content.html has no gate.html next to it`);
    const pass = process.env[envName(slug)];
    if (!pass) { missing.push(envName(slug)); continue; }
    todo.push({ slug, dir, pass });
  }
  if (missing.length) {
    console.error(`lock-pages: STOPPING THE BUILD. Missing environment variable(s): ${missing.join(', ')}`);
    console.error('lock-pages: add them in Vercel (Project > Settings > Environment Variables). Nothing was published.');
    process.exit(1);
  }

  for (const { slug, dir, pass } of todo) {
    const gate = await readFile(path.join(dir, 'gate.html'), 'utf8');
    if (gate.split(TOKEN).length !== 2) throw new Error(`protected/${slug}/gate.html must hold ${TOKEN} exactly once`);
    const plain = await readFile(path.join(dir, 'content.html'), 'utf8');
    const data = await lock(plain, pass);
    const out = gate.replace(TOKEN, JSON.stringify(data));
    if (leaks(plain, out)) throw new Error(`/${slug}/ output contains unlocked text`);
    const target = path.join(OUT, slug, 'index.html');
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, out);
    console.log(`lock-pages: locked /${slug}/ (${plain.length} bytes) with ${envName(slug)}`);
  }

  // protected/ must never be served.
  if (await exists(path.join(OUT, 'protected'))) throw new Error('public/protected exists; unlocked sources would be served');
}

main().catch((e) => { console.error('lock-pages: ' + e.message); process.exit(1); });
