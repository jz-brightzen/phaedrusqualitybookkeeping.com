const crypto = require('crypto');

const COOKIE = 'otter_session';
const MAX_AGE_SEC = 60 * 60 * 24 * 30;

function applyHeaders(res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

function send(res, status, html) {
  applyHeaders(res);
  res.statusCode = status;
  res.end(html);
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function codesMatch(input, expected) {
  const a = crypto.createHash('sha256').update(String(input), 'utf8').digest();
  const b = crypto.createHash('sha256').update(String(expected), 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function sign(exp, secret) {
  const body = `v1.${exp}`;
  const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return `${body}.${sig}`;
}

function verify(token, secret) {
  if (!token || !secret) return false;
  const parts = String(token).split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const body = `${parts[0]}.${parts[1]}`;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  const got = Buffer.from(parts[2]);
  const want = Buffer.from(expected);
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return false;
  const exp = Number(parts[1]);
  return Number.isFinite(exp) && exp > Date.now();
}

function readCookie(req) {
  const raw = req.headers && (req.headers.cookie || req.headers.Cookie) || '';
  for (const part of String(raw).split(/; */)) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    if (part.slice(0, i) === COOKIE) return decodeURIComponent(part.slice(i + 1));
  }
  return '';
}

function cookieHeader(token) {
  return `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/otter; Max-Age=${MAX_AGE_SEC}`;
}

function safeNext(value) {
  const path = String(value || '');
  if (/^\/otter\/?$/.test(path) || /^\/otter\/[a-z0-9-]+\/?$/.test(path)) return path;
  return '/otter/';
}

function queryValue(req, key) {
  const fromQuery = req.query && req.query[key];
  if (Array.isArray(fromQuery)) return String(fromQuery[0] || '');
  if (typeof fromQuery === 'string') return fromQuery;
  try {
    const url = new URL(req.url || '/', 'https://local');
    return url.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

function readFields(req) {
  const fromObject = (body) => ({
    code: String(body.code || ''),
    next: String(body.next || ''),
  });
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(fromObject(req.body));
  }
  if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
    const params = new URLSearchParams(raw);
    return Promise.resolve({ code: params.get('code') || '', next: params.get('next') || '' });
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const params = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
      resolve({ code: params.get('code') || '', next: params.get('next') || '' });
    });
    req.on('error', reject);
  });
}

function loadClips() {
  const raw = (process.env.OTTER_CLIPS_JSON || '').replace(/^\uFEFF/, '').trim();
  if (!raw) return null;
  const data = JSON.parse(raw);
  const clips = Array.isArray(data) ? data : data && data.clips;
  if (!Array.isArray(clips)) return null;
  return clips.filter((clip) => clip && /^[a-z0-9-]+$/.test(String(clip.slug || '')));
}

function safeHref(href) {
  if (typeof href !== 'string') return '';
  if (!href.startsWith('/') || href.startsWith('//')) return '';
  return href;
}

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="robots" content="noindex, nofollow">
  <link rel="icon" href="/favicon.ico">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700&display=swap" rel="stylesheet">
  <style>
    :root { --navy-950:#071726; --navy-900:#0b1f33; --teal-500:#2a9d98; --teal-300:#39d0c6; --mist-100:#eaf4f6; --cloud-50:#f8fbfc; --slate-600:#526578; --white:#fff; --border:rgba(11,31,51,.14); }
    * { box-sizing: border-box; }
    body { margin: 0; color: var(--navy-900); background: var(--cloud-50); font-family: "DM Sans", sans-serif; line-height: 1.6; }
    a { color: inherit; }
    header { background: var(--navy-950); color: var(--white); }
    .bar { max-width: 760px; margin: 0 auto; padding: 22px 20px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-family: Manrope, sans-serif; font-weight: 700; letter-spacing: -.03em; text-decoration: none; }
    .brand span { color: var(--teal-300); }
    .note { color: rgba(255,255,255,.55); font-size: 12px; }
    main { max-width: 760px; margin: 0 auto; padding: 40px 20px 80px; }
    h1 { font-family: Manrope, sans-serif; letter-spacing: -.04em; font-size: 34px; line-height: 1.15; margin: 0 0 12px; }
    .lede, .meta { color: var(--slate-600); }
    .clips { display: flex; flex-direction: column; gap: 12px; margin-top: 28px; }
    .clip { display: block; background: var(--white); border: 1px solid var(--border); border-radius: 14px; padding: 20px 22px; text-decoration: none; }
    .clip h2 { font-family: Manrope, sans-serif; font-size: 20px; margin: 0 0 6px; letter-spacing: -.03em; }
    .clip p { margin: 0; color: var(--slate-600); }
    .date { margin-top: 8px; color: var(--teal-500); font-size: 13px; font-weight: 600; }
    blockquote { margin: 28px 0; padding: 4px 0 4px 18px; border-left: 3px solid var(--teal-500); font-size: 18px; }
    .links { margin-top: 28px; }
    .links a { color: var(--teal-500); font-weight: 600; }
    form { margin-top: 28px; display: flex; flex-direction: column; gap: 12px; max-width: 360px; }
    label { font-size: 14px; font-weight: 600; }
    input { font: inherit; padding: 12px 14px; border-radius: 8px; border: 1px solid var(--border); }
    button { font: inherit; font-weight: 700; background: var(--teal-500); color: var(--navy-950); border: 0; border-radius: 8px; padding: 12px 16px; cursor: pointer; }
    .err { color: #9f1239; font-size: 14px; }
    .back { display: inline-block; margin-bottom: 18px; color: var(--teal-500); font-weight: 600; text-decoration: none; }
  </style>
</head>
<body>
  <header><div class="bar"><a class="brand" href="/otter/">Otter <span>· clips</span></a><span class="note">noindex</span></div></header>
  <main>${body}</main>
</body>
</html>`;
}

function formPage(next, rejected) {
  const message = rejected ? '<p class="err">That code was not accepted.</p>' : '<p class="lede">Enter the access code to read these clips.</p>';
  return page('Otter', `<h1>Otter</h1>${message}<form method="post"><input type="hidden" name="next" value="${esc(next)}"><label for="code">Access code</label><input id="code" name="code" type="password" autocomplete="current-password" required><button type="submit">Continue</button></form>`);
}

function indexPage(clips) {
  const items = clips.map((clip) => {
    const href = `/otter/${clip.slug}/`;
    return `<a class="clip" href="${esc(href)}"><h2>${esc(clip.title)}</h2><p>${esc(clip.description || '')}</p><p class="date">${esc(clip.date)}</p></a>`;
  }).join('');
  return page('Otter · Spoken clips', `<h1>Otter · Spoken clips</h1><p class="lede">These are spoken clips John captured with Otter Bot while co-authoring "Zen and the Art of Weekly Accounting".</p><div class="clips">${items}</div>`);
}

function clipPage(clip) {
  const links = Array.isArray(clip.links) ? clip.links : [];
  const extra = links.map((link) => {
    const href = safeHref(link && link.href);
    if (!href) return '';
    return `<a href="${esc(href)}">${esc(link.label || href)}</a>`;
  }).filter(Boolean).join('<br>');
  const related = extra ? `<p class="links">${extra}</p>` : '';
  return page(clip.title || 'Otter', `<a class="back" href="/otter/">All clips</a><h1>${esc(clip.title)}</h1><p class="meta">${esc(clip.date)} · ${esc(clip.speaker)}</p><blockquote>${esc(clip.quote)}</blockquote>${related}`);
}

module.exports = async function otter(req, res) {
  const accessCode = (process.env.OTTER_ACCESS_CODE || '').trim();
  const secret = (process.env.OTTER_COOKIE_SECRET || '').trim();
  const next = safeNext(queryValue(req, 'path') || '/otter/');

  if (!accessCode || !secret) {
    send(res, 503, page('Otter', '<h1>Otter</h1><p class="lede">This page is not available.</p>'));
    return;
  }

  if (req.method === 'POST') {
    let fields;
    try {
      fields = await readFields(req);
    } catch {
      send(res, 400, formPage(next, true));
      return;
    }
    const dest = safeNext(fields.next || next);
    if (!fields.code || !codesMatch(fields.code.trim(), accessCode)) {
      send(res, 401, formPage(dest, true));
      return;
    }
    const token = sign(Date.now() + MAX_AGE_SEC * 1000, secret);
    applyHeaders(res);
    res.setHeader('Set-Cookie', cookieHeader(token));
    res.statusCode = 303;
    res.setHeader('Location', dest);
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    applyHeaders(res);
    res.setHeader('Allow', 'GET, HEAD, POST');
    res.statusCode = 405;
    res.end('');
    return;
  }

  if (!verify(readCookie(req), secret)) {
    send(res, 401, req.method === 'HEAD' ? '' : formPage(next, false));
    return;
  }

  let clips;
  try {
    clips = loadClips();
  } catch {
    clips = null;
  }
  if (!clips) {
    send(res, 503, page('Otter', '<h1>Otter</h1><p class="lede">This page is not available.</p>'));
    return;
  }

  const slug = queryValue(req, 'slug');
  if (!slug) {
    send(res, 200, req.method === 'HEAD' ? '' : indexPage(clips));
    return;
  }
  const clip = clips.find((item) => item.slug === slug);
  if (!clip) {
    send(res, 404, req.method === 'HEAD' ? '' : page('Otter', '<h1>Not found</h1><p class="lede"><a href="/otter/">All clips</a></p>'));
    return;
  }
  send(res, 200, req.method === 'HEAD' ? '' : clipPage(clip));
};
