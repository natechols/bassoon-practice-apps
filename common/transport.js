// Starts, stops and keeps time. Sounds are scheduled a little ahead on the audio clock, and the
// screen follows through a queue of timed events.
//   begin():  set nextT and queue the first sounds
//   step():   sound whatever is due at nextT and move nextT on; return false when there is no more
//   show(e):  show the latest event whose time t has come
//   ended():  tidy up after stopping
import { $ } from './ui.js';
import { ctx, silence, startAudio } from './sound.js';

export function createTransport({ lead, begin, step, show, ended }) {
  let starting = false, timer;
  const tr = { playing: false, nextT: 0, queue: [], schedule, start, stop, toggle: () => tr.playing ? stop() : start() };
  function schedule() {
    // Background tabs only run timers about once a second, so look further ahead there.
    const ahead = document.hidden ? 1.6 : lead;
    if (tr.nextT < ctx.currentTime - .1) tr.nextT = ctx.currentTime + .1; // the machine slept
    while (tr.playing && tr.nextT < ctx.currentTime + ahead) if (step() === false) return;
  }
  function frame() {
    if (!tr.playing) return;
    const now = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
    let e;
    while (tr.queue.length && tr.queue[0].t <= now) e = tr.queue.shift();
    if (e) show(e);
    if (tr.playing) requestAnimationFrame(frame);
  }
  async function start() {
    if (tr.playing || starting || $('play').disabled) return;
    starting = true;
    try { await startAudio(); } catch { $('msg').textContent = 'The sound could not start. Reload the page and try again.'; starting = false; return; }
    starting = false; $('msg').textContent = '';
    tr.playing = true; tr.queue = []; tr.nextT = ctx.currentTime + .12;
    $('play').textContent = 'Stop';
    begin(); schedule();
    timer = setInterval(schedule, 25); requestAnimationFrame(frame);
  }
  function stop() {
    tr.playing = false; clearInterval(timer); silence();
    $('play').textContent = 'Start'; ended();
  }
  return tr;
}
