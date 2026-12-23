export function formatMinutes(minutes) {
  if (minutes == null || !Number.isFinite(minutes)) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

export function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function shortDuration(seconds) {
  if (seconds >= 3600) {
    const h = seconds / 3600;
    return `${Number.isInteger(h) ? h : h.toFixed(1)} hr`;
  }
  if (seconds >= 60) return `${Math.round(seconds / 60)} min`;
  return `${seconds} sec`;
}

/** The question the hero asks, depending on the time of day. */
export function mealQuestion(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 11) return "What's for breakfast?";
  if (h >= 11 && h < 16) return "What's for lunch?";
  if (h >= 16 && h < 22) return "What's for dinner?";
  return 'Midnight snack?';
}

export function ticketTime(date = new Date()) {
  const day = date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`.toUpperCase();
}

export function relativeTime(value) {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Request an appropriately sized image from Pexels/Unsplash CDNs. */
export function sizedImage(url, width) {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.hostname.endsWith('pexels.com')) {
      u.search = '';
      u.searchParams.set('auto', 'compress');
      u.searchParams.set('cs', 'tinysrgb');
      u.searchParams.set('w', String(width));
      return u.toString();
    }
    if (u.hostname.endsWith('unsplash.com')) {
      u.searchParams.set('w', String(width));
      u.searchParams.set('auto', 'format');
      u.searchParams.set('fit', 'crop');
      u.searchParams.set('q', '75');
      return u.toString();
    }
  } catch {
    /* not a URL we can resize */
  }
  return url;
}

export function srcSet(url, widths) {
  if (!url || !/(pexels|unsplash)\.com/.test(url)) return undefined;
  return widths.map((w) => `${sizedImage(url, w)} ${w}w`).join(', ');
}

// Fallback covers are set like a kitchen menu board, on one of three fields.
const COVER_TONES = ['ink', 'basil', 'butcher'];

export function coverTone(seed = '') {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return COVER_TONES[h % COVER_TONES.length];
}
