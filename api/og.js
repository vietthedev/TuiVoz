// Server-rendered Open Graph preview handler.

export const config = { runtime: 'edge', regions: ['sin1'] };

const SITE = 'https://voz.vn';
const API_BASE = `${SITE}/api`;
const GUEST_KEY = '5tYQHu6ETKPFQ4W-fQGd_78ttL1LyZpD';
const UA = 'VOZ/MA26';
const DEFAULT_DESCRIPTION = 'Voz của tui, xài voz theo cách của tui';
const SHARE_IMAGE_PATH = '/assets/img/voz-icon-512.png';
const SHARE_IMAGE_WIDTH = 512;
const SHARE_IMAGE_HEIGHT = 512;

function idFromSegment(segment) {
  const raw = String(segment || '');
  const tail = raw.includes('.') ? raw.slice(raw.lastIndexOf('.') + 1) : raw;
  return Number(tail) || 0;
}

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toText(html, limit = 220) {
  const text = String(html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|blockquote|li)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
}

async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json', 'XF-Api-Key': GUEST_KEY, 'User-Agent': UA },
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return res.json();
}

async function preview(pathname) {
  const segments = pathname.split('/').filter(Boolean);
  const head = segments[0];

  if (head === 't') {
    const id = idFromSegment(segments[1]);
    if (!id) return null;
    const data = await apiGet(`/threads/${id}/?with_posts=true`);
    const thread = data.thread || {};
    const first = (data.posts || []).find((post) => post && post.message_parsed) || {};
    if (!thread.title) return null;
    return {
      title: `${thread.title} | TuiVoz`,
      description: toText(first.message_parsed) || thread.title,
      type: 'article',
    };
  }

  if (head === 'f' || head === 's') {
    const id = idFromSegment(segments[1]);
    if (!id) return null;
    const data = head === 'f'
      ? await apiGet(`/forums/${id}/`)
      : await apiGet(`/search-forums/${id}/`);
    const node = data.forum || data.node || {};
    if (!node.title) return null;
    return {
      title: `${node.title} | TuiVoz`,
      description: toText(node.description) || DEFAULT_DESCRIPTION,
      type: 'website',
    };
  }

  if (head === 'u') {
    const id = idFromSegment(segments[1]);
    if (!id) return null;
    const data = await apiGet(`/users/${id}/`);
    const user = data.user || {};
    if (!user.username) return null;
    const bits = [user.user_title, user.location].filter(Boolean).join(' · ');
    return {
      title: `${user.username} | TuiVoz`,
      description: bits || DEFAULT_DESCRIPTION,
      type: 'profile',
    };
  }

  return null;
}

function metaTags(meta, origin, pathname) {
  const url = `${origin}${pathname}`;
  const image = `${origin}${SHARE_IMAGE_PATH}`;
  const entries = [
    ['property', 'og:site_name', 'TuiVoz'],
    ['property', 'og:locale', 'vi_VN'],
    ['property', 'og:type', meta.type],
    ['property', 'og:title', meta.title],
    ['property', 'og:description', meta.description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ['property', 'og:image:secure_url', image],
    ['property', 'og:image:type', 'image/png'],
    ['property', 'og:image:width', String(SHARE_IMAGE_WIDTH)],
    ['property', 'og:image:height', String(SHARE_IMAGE_HEIGHT)],
    ['property', 'og:image:alt', meta.title],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', meta.title],
    ['name', 'twitter:description', meta.description],
    ['name', 'twitter:image', image],
  ];
  return entries
    .map(([attr, key, value]) => `<meta ${attr}="${key}" content="${esc(value)}">`)
    .join('\n');
}

function inject(html, meta, origin, pathname) {
  const title = `<title>${esc(meta.title)}</title>`;
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, title)
    .replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" content="${esc(meta.description)}">`);
  out = out.replace('</head>', `<!--og-->\n${metaTags(meta, origin, pathname)}\n<link rel="canonical" href="${esc(`${origin}${pathname}`)}">\n</head>`);
  return out;
}

export default async function handler(request) {
  const url = new URL(request.url);
  if (url.searchParams.has('__path')) {
    const rest = url.searchParams.get('__path') || '';
    url.searchParams.delete('__path');
    url.pathname = `/${rest.replace(/^\/+/, '')}`;
  }

  let shell;
  try {
    const res = await fetch(`${url.origin}/index.html`, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`shell ${res.status}`);
    shell = await res.text();
  } catch {
    return new Response('Could not load SPA shell', { status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  let meta = null;
  try {
    meta = await preview(url.pathname);
  } catch {
    meta = null;
  }

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Vary': 'User-Agent',
    'Cache-Control': meta
      ? 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400'
      : 'public, max-age=60',
  });

  if (!meta) return new Response(shell, { status: 200, headers });
  return new Response(inject(shell, meta, url.origin, url.pathname), { status: 200, headers });
}
