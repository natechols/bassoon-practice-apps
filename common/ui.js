// Page controls: remembered settings, number steppers, and drawing when the page is ready.
// Every page has these ids: play, msg, bpm, a4, tone, vol and click.
export const $ = id => document.getElementById(id);

// Restores the named controls from this browser. save() stores them, along with anything else given.
export function settings(key, fields) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch {}
  for (const f of fields) if (f in saved) $(f).type === 'checkbox' ? $(f).checked = saved[f] : $(f).value = saved[f];
  const save = extra => {
    const s = { ...extra };
    for (const f of fields) s[f] = $(f).type === 'checkbox' ? $(f).checked : $(f).value;
    try { localStorage.setItem(key, JSON.stringify(s)); } catch {}
  };
  return { saved, save };
}

// The value of a number box. A half-typed or empty number keeps the last valid value in use.
const good = {};
export function num(f) {
  const el = $(f), v = parseFloat(el.value);
  if (v >= +el.min && v <= +el.max) good[f] = v;
  return good[f] ??= parseFloat(el.defaultValue);
}

// Calls changed(id) whenever one of the named controls changes. Buttons with data-f and data-d
// step the number box they name.
export function bindControls(fields, changed) {
  const steppers = document.querySelectorAll('[data-f]');
  for (const b of steppers) b.addEventListener('click', () => {
    const el = $(b.dataset.f);
    el.value = Math.min(el.max, Math.max(el.min, num(el.id) + +b.dataset.d));
    changed(el.id);
  });
  for (const f of fields) $(f).addEventListener('input', () => changed(f));
  for (const r of document.querySelectorAll('[type=range]')) { // light the slider up to its place
    const light = () => r.style.setProperty('--v', (r.value - r.min) / (r.max - r.min));
    light(); r.addEventListener('input', light);
  }
  for (const f of new Set([...steppers].map(b => b.dataset.f))) $(f).addEventListener('change', () => { // clamp when typing is done
    const el = $(f), v = parseFloat(el.value);
    el.value = isNaN(v) ? num(f) : Math.min(el.max, Math.max(el.min, v));
    changed(f);
  });
}
// The play button and the space bar.
export function bindPlay(toggle) {
  $('play').addEventListener('click', toggle);
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.repeat || /^(SELECT|BUTTON)$/.test(e.target.tagName) || e.target.type === 'checkbox') return;
    e.preventDefault(); toggle();
  });
}

// The full-screen button, which also keeps the screen from going to sleep. Where a page can't fill
// the screen, as on an iPhone, it only keeps the screen on.
export function bindScreen() {
  const b = $('wide'), root = document.documentElement, full = document.fullscreenEnabled && root.requestFullscreen;
  const warning = 'This browser can’t keep the screen on here, so it may still go to sleep.';
  let on = false, lock = null, asking = false;
  if (!full && !navigator.wakeLock) return;
  b.title = full ? 'Full screen, and keep the screen on' : 'Keep the screen on';
  b.setAttribute('aria-label', b.title); b.classList.toggle('sun', !full); b.hidden = false;

  // The browser lets go of the lock whenever the page is hidden, so this is called again on return.
  async function stayOn() {
    if (!on || lock || asking || document.hidden) return;
    asking = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (on) { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } else l.release();
    } catch { if (on && !document.hidden) $('msg').textContent = warning; }
    asking = false;
  }
  function set(value) {
    on = value; b.setAttribute('aria-pressed', on);
    if (on) return stayOn();
    lock?.release(); lock = null;
    if ($('msg').textContent === warning) $('msg').textContent = '';
  }
  b.addEventListener('click', () => {
    set(!on); // ask for the lock first, while the click still counts
    if (!full) return;
    if (on) root.requestFullscreen().catch(() => {}); // the screen still stays on
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  });
  // Also when it is left another way, such as Esc or a swipe down on an iPad.
  document.addEventListener('fullscreenchange', () => set(!!document.fullscreenElement));
  document.addEventListener('visibilitychange', stayOn);
}

// Call once the page has drawn its music. Draws it again when the music font is in, and whenever
// the box changes width.
export function keepDrawn(box, render) {
  let last = box.clientWidth;
  new ResizeObserver(() => { const w = box.clientWidth; if (w !== last) { last = w; render(); } }).observe(box);
  if (window.VexFlow) document.fonts.load('30px Bravura').finally(() => { render(); keepPlace(); });
  else $('msg').textContent = 'The notation could not load. The sound still works.';
}
// Go back to the same place after a reload. The browser tries before the music is there, while the
// page is still too short.
function keepPlace() {
  const key = 'scroll ' + location.pathname, [nav] = performance.getEntriesByType('navigation');
  try {
    history.scrollRestoration = 'manual';
    if (nav && nav.type !== 'navigate') scrollTo(0, +sessionStorage.getItem(key) || 0);
    addEventListener('pagehide', () => sessionStorage.setItem(key, scrollY));
  } catch {}
}
