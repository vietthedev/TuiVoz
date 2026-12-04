/** Synchronize social metadata after SPA route changes. */

const DEFAULT_DESCRIPTION = 'Voz của tui, xài voz theo cách của tui';
const SHARE_IMAGE = '/assets/img/voz-icon-512.png';

function upsertMeta(attribute, key, value) {
  const selector = `meta[${attribute}="${key}"]`;
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.setAttribute('content', value);
}

function plainText(element, limit = 220) {
  const text = String(element?.textContent || '').replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
}

export function syncSocialMeta(pathname = location.pathname) {
  const title = document.title || 'VOZ';
  const thread = pathname.split('/').filter(Boolean)[0] === 't';
  const description = plainText(
    thread
      ? document.querySelector('.message-userContent')
      : document.querySelector('#app .block-header-title, #app .block-header, #app h1'),
  ) || DEFAULT_DESCRIPTION;
  const url = `${location.origin}${pathname}`;
  const image = `${location.origin}${SHARE_IMAGE}`;
  const type = thread ? 'article' : 'website';

  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:site_name', 'TuiVoz');
  upsertMeta('property', 'og:locale', 'vi_VN');
  upsertMeta('property', 'og:type', type);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:image', image);
  upsertMeta('property', 'og:image:secure_url', image);
  upsertMeta('property', 'og:image:type', 'image/png');
  upsertMeta('property', 'og:image:width', '512');
  upsertMeta('property', 'og:image:height', '512');
  upsertMeta('property', 'og:image:alt', title);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', image);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.append(canonical);
  }
  canonical.href = url;
}
