'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const template = id => $(id).content.firstElementChild.cloneNode(true);
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="7.2"/><path d="m16 16 5 5"/>',
  more: '<path stroke-width="3.6" d="M12 5v.1M12 12v.1M12 19v.1"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  top: '<path d="M5 4h14M12 21V8m-6 6 6-6 6 6"/>',
  play: '<path stroke="none" fill="currentColor" d="M6 4.9a1.6 1.6 0 0 1 2.45-1.35l11.1 7.1a1.6 1.6 0 0 1 0 2.7l-11.1 7.1A1.6 1.6 0 0 1 6 19.1Z"/>',
  pause: '<path stroke-width="4.6" d="M8 5.5v13M16 5.5v13"/>',
  repeatOne: '<path d="M3 11V9a4 4 0 0 1 4-4h13m-3-3 3 3-3 3M21 13v2a4 4 0 0 1-4 4H4m3-3-3 3 3 3M10.5 10.4 12.5 9v6"/>',
  prev: '<path fill="currentColor" d="M5 5v14m14-13L8 12l11 6Z"/>',
  next: '<path fill="currentColor" d="M19 5v14M5 6l11 6-11 6Z"/>',
  shuffle: '<path d="M3 6h2.5c4.8 0 7.4 12 12.4 12H21M18 15l3 3-3 3M3 18h2.5c1.9 0 3-1.5 4.2-3.2M14 9c1.2-1.9 2.3-3 4-3h3m-3-3 3 3-3 3"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5"/>',
  chevron: '<path stroke-width="2.5" d="m6.5 14.5 5.5-5.6 5.5 5.6"/>',
  expand: '<path d="m7 8 5-5 5 5m-10 8 5 5 5-5"/>',
  collapse: '<path d="m7 3 5 5 5-5m-10 18 5-5 5 5"/>',
  人物图鉴: '<circle cx="10" cy="7.3" r="3.8"/><path d="M2.8 20v-1.4a7.5 5.1 0 0 1 14.5 0V20M17 4.5a3.4 3.4 0 0 1 0 6.1m1.5 3.6c2 1 2.8 2.2 2.8 4.5"/>',
  人间烟火: `<g transform="translate(24 0) scale(-1 1)"><g transform="rotate(45 12 12)" stroke-width="1.7">
    <path d="M12-1.5v3.2m0 4.5v2m0 4v2m0 4.5v7"/>
    <rect x="8.2" y="1.7" width="7.6" height="4.5" rx="1.6"/>
    <rect x="7.2" y="8.2" width="9.6" height="4" rx="1.7"/>
    <rect x="8" y="14.2" width="8" height="4.5" rx="1.6"/>
    <path d="m11 1.8-.5 1.5m3.2 9 .5-1.5m-3 3.5-.5 1.5" stroke-width="1.35"/>
  </g><path d="M4 9c1.7-1.8-1.5-2.7.3-4.6M8 6c1.5-1.6-1.4-2.3.2-4" stroke-width="1.5"/></g>`,
  动物图鉴: '<ellipse cx="5" cy="9.6" rx="1.8" ry="2.4"/><ellipse cx="10" cy="5.8" rx="1.7" ry="2.5"/><ellipse cx="15.4" cy="6.1" rx="1.7" ry="2.5"/><ellipse cx="19.5" cy="10.8" rx="1.7" ry="2.3"/><path d="M7.7 14c3.7-5.8 7.2-2.4 9.8 2.1 1.8 3.4-.8 5.4-3.1 4.4-2.1-1-3.5-1-5.8-.1-3.7 1.2-5.6-2.7-.9-6.4Z"/>',
  史料文献: '<path d="M12 6Q7 2 2 5v14q5-3 10 .8 5-3.8 10-.8V5Q17 2 12 6v14"/>',
  插画壁纸: '<path d="M12 3a9 9 0 1 0 0 18c4 0 .3-5.9 4.5-5.9 7.8 0 5.4-12.1-4.5-12.1Z"/><path stroke-width="3" d="M7 13v.1M9 8v.1M14 7.5v.1M17 11v.1"/>',
  漫画图文: '<path d="M7 19H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5 3Z"/><path d="M7 9h10M7 14h5"/>',
  风光图景: '<path d="M2 20 10 5l5 9 3-5 5 11Zm5-9 3 2 2-2"/><circle cx="18.8" cy="4.5" r="1.8"/>'
};
const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[key] + '</svg>';
function label(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}
function drawIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
}
drawIcons(document);

const groups = window.OPLAYER;
const library = $('#library');
const query = $('#query');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function syncHeader() { document.body.classList.toggle('scrolled', window.scrollY > 8); }
window.addEventListener('scroll', syncHeader, {passive:true});
syncHeader();
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
const titleOrder = title => title.replace(/（([一二三四五])）$/, (_, n) => String('一二三四五'.indexOf(n) + 1));
const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function searchKeys(track, group) {
  const base = track.title.split(/[（(]/, 1)[0];
  const fields = [track.title, base, track.artist, track.instrument, track.credit, group.name,
    ...(track.keys || []), ...(group.keys || [])];
  return [...new Set(fields.filter(Boolean).map(normalize).filter(Boolean))];
}
function matches(keys, word) {
  if (keys.some(key => key.includes(word))) return true;
  // Allow a title and performer (or instrument) in either order without spaces.
  return keys.some(key => key.length >= 2 && word.startsWith(key) &&
    keys.some(other => other !== key && other.includes(word.slice(key.length))));
}
function time(value) {
  const sec = Math.floor(Math.max(0, value || 0));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function count(group) {
  const minutes = Math.round(group.visible.reduce((n, t) => n + t.seconds, 0) / 60);
  const hours = Math.floor(minutes / 60);
  $('.group-copy small', group.el).textContent = group.visible.length + ' 首 · ' +
    (hours ? hours + ' 小时 ' : '') + (minutes % 60) + ' 分钟';
}
function nameTrack(el, track) {
  const byline = [track.artist, track.instrument].filter(Boolean).join(' · ');
  for (const [selector, text] of [['b',track.title],['small',byline]]) {
    $(selector, el).replaceChildren(Object.assign(document.createElement('span'), {textContent:text}));
  }
}
function revealNames(el, active) {
  for (const line of el.querySelectorAll('.names span')) {
    line.getAnimations().forEach(a => a.cancel());
    line.classList.remove('pan');
    if (!active || reduce.matches) continue;
    const distance = line.parentElement.scrollWidth - line.parentElement.clientWidth;
    if (distance < 2) continue;
    line.classList.add('pan');
    const duration = Math.max(3000, distance * 38 + 1900);
    line.animate([
      {transform:'translateX(0)',offset:0},
      {transform:'translateX(0)',offset:1000/duration},
      {transform:'translateX(-' + distance + 'px)',offset:1-900/duration},
      {transform:'translateX(-' + distance + 'px)',offset:1},
    ], {duration,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  }
}
function makeCard(track, group) {
  const el = template('#card');
  const button = $('.track-play', el);
  const seek = $('.lesson-seek', el);
  const clock = $('.lesson-clock', el);
  const mark = $('.play-icon', el);
  const full = [track.title, track.artist, track.credit].filter(Boolean).join(' · ');
  nameTrack(el, track);
  label(button, '播放 ' + full);
  button.onpointerenter = e => { if (e.pointerType === 'mouse') revealNames(button, true); };
  button.onpointerleave = () => revealNames(button, false);
  button.onfocus = () => { if (button.matches(':focus-visible')) revealNames(button, true); };
  button.onblur = () => revealNames(button, false);
  mark.innerHTML = icon('play');
  clock.textContent = time(track.seconds);
  seek.max = track.seconds;
  seek.setAttribute('aria-label', track.title + ' 播放进度');
  seek.setAttribute('aria-valuetext', '0:00 / ' + time(track.seconds));
  Object.assign(track, {group, el, button, seek, mark, clock, full,
    keys: searchKeys(track, group), position: 0});
  button.onclick = () => {
    if (current === track) toggle();
    else startQueue(group.visible, track, false);
  };
  seek.oninput = () => {
    track.position = Number(seek.value);
    if (track === current) seekTo(track.position);
    else updateTime(track, track.position, track.seconds);
  };
  return el;
}

function fold(group, closed) {
  group.closed = closed;
  group.el.classList.toggle('closed', closed);
  group.body.inert = closed;
  for (const btn of group.toggles) {
    btn.setAttribute('aria-expanded', String(!closed));
    label(btn, (closed ? '展开' : '收起') + group.name);
  }
}
function makeGroup(group, index) {
  const el = template('#group');
  const grid = $('.tracks', el);
  const body = $('.body', el);
  const toggles = [$('.group-toggle', el), $('.fold', el)];
  group.tracks.sort((a,b) => {
    const lead = name => /^[\u3400-\u9fff]/.test(name) ? 0 : 1;
    return lead(a.artist) - lead(b.artist) || collator.compare(a.artist, b.artist) ||
      collator.compare(titleOrder(a.title), titleOrder(b.title));
  });
  Object.assign(group, { el, body, grid, toggles, visible: group.tracks });
  drawIcons(el);
  $('.badge', el).innerHTML = icon(group.name);
  $('.group-copy strong', el).textContent = group.name;
  el.setAttribute('aria-label', group.name);
  body.id = 'songs-' + index;
  for (const button of toggles) {
    button.setAttribute('aria-controls', body.id);
    button.onclick = () => {
      const above = el.getBoundingClientRect().top < $('header').offsetHeight;
      if (!group.closed && above) el.scrollIntoView({block:'start', behavior:'instant'});
      fold(group, !group.closed);
    };
  }
  fold(group, false);
  const [play, shuffle] = $('.shortcuts', el).children;
  label(play, '顺序播放' + group.name);
  label(shuffle, '随机播放' + group.name);
  play.onclick = () => startQueue(group.visible, group.visible[0], true);
  shuffle.onclick = () => mix(group.visible);
  count(group);
  const fragment = document.createDocumentFragment();
  for (const track of group.tracks) fragment.append(makeCard(track, group));
  grid.append(fragment);
  const button = document.createElement('button');
  label(button, group.name);
  button.innerHTML = icon(group.name);
  button.append(Object.assign(document.createElement('span'), {textContent:group.name}));
  button.onclick = () => jump(group);
  $('#jumps').append(button);
}
groups.forEach(makeGroup);

// Keep the groups in the same columns while folding. Only a change in
// viewport or search results recalculates the shortest column.
let columnCount = 0;
function layout(force = false) {
  const width = library.clientWidth;
  const n = width >= 1240 ? 3 : width >= 824 ? 2 : 1;
  if (!force && columnCount === n) return;
  columnCount = n;
  const shown = groups.filter(g => g.visible.length);
  const columns = Array.from({length: Math.min(n, shown.length)}, () => document.createElement('div'));
  const weights = columns.map(() => 0);
  for (const group of shown) {
    const i = weights.indexOf(Math.min(...weights));
    columns[i].append(group.el);
    weights[i] += group.visible.length + 2;
  }
  library.replaceChildren(...columns);
}
layout();
new ResizeObserver(() => layout()).observe(library);

let filtering = false;
let lastQuery = '';
function search() {
  if (query.value === lastQuery) return;
  lastQuery = query.value;
  const words = query.value.trim().split(/\s+/).map(normalize).filter(Boolean);
  const active = words.length > 0;
  let total = 0;
  for (const group of groups) {
    if (active && !filtering) group.preSearchClosed = group.closed;
    const visible = active ? group.tracks.filter(t => words.every(w => matches(t.keys, w))) : group.tracks;
    if (visible.length !== group.visible.length || visible.some((t, i) => t !== group.visible[i])) {
      group.visible = visible;
      group.grid.replaceChildren(...visible.map(t => t.el));
      count(group);
    }
    total += group.visible.length;
    if (active || filtering) fold(group, active ? false : group.preSearchClosed);
  }
  filtering = active;
  $('#clear').hidden = !query.value;
  $('kbd').hidden = !!query.value;
  $('#mix').disabled = !total;
  $('#empty').hidden = !!total;
  layout(true);
  window.scrollTo(0, 0);
}
// Some IMEs send the last input while still composing, with no later input event.
query.addEventListener('input', search);
query.addEventListener('compositionend', search);
query.addEventListener('search', search);
function reset() {
  query.value = '';
  search();
}
$('#clear').onclick = () => { reset(); query.focus(); };
$('#reset').onclick = reset;
$('#mix').onclick = () => mix(groups.flatMap(g => g.visible));

const more = $('#more'), menu = $('#menu');
function showMenu(open) {
  menu.hidden = !open;
  more.setAttribute('aria-expanded', String(open));
}
more.onclick = () => showMenu(menu.hidden);
menu.onclick = () => showMenu(false);
document.addEventListener('click', e => {
  if (!menu.contains(e.target) && !more.contains(e.target)) showMenu(false);
});
function jump(group, track = null) {
  if (!group.visible.length || (track && !group.visible.includes(track))) reset();
  const wasClosed = group.closed;
  fold(group, false);
  const target = track ? track.el : group.el;
  const go = () => target.scrollIntoView({block: track ? 'center' : 'start', behavior: reduce.matches ? 'instant' : 'smooth'});
  if (wasClosed && !reduce.matches) {
    void group.body.offsetHeight;
    Promise.allSettled(group.body.getAnimations().map(a => a.finished)).then(go);
  } else go();
  if (!reduce.matches) $('.badge', group.el).animate([{transform:'scale(1)'},{transform:'scale(1.16)'},{transform:'scale(1)'}],350);
}
function allClosed(closed) {
  window.scrollTo(0,0);
  groups.forEach(g => fold(g, closed));
}
$('#collapse').onclick = () => allClosed(true);
$('#expand').onclick = () => allClosed(false);
const sky = $('sky-chat-background');
const motion = $('#motion');
function syncMotion() {
  const paused = sky.hasAttribute('data-paused') || reduce.matches;
  motion.disabled = reduce.matches;
  motion.setAttribute('aria-pressed', String(paused));
  motion.firstElementChild.innerHTML = icon(paused ? 'play' : 'pause');
  motion.lastElementChild.textContent = reduce.matches ? '已跟随系统减少动效' : paused ? '播放背景动画' : '暂停背景动画';
}
motion.onclick = () => {
  sky.toggleAttribute('data-paused');
  sky.syncMotion();
  syncMotion();
};
reduce.addEventListener('change', syncMotion);
syncMotion();
$('#top').onclick = () => {
  window.scrollTo({top:0,behavior:reduce.matches ? 'instant' : 'smooth'});
};
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.key === 'Escape') {
    if (!menu.hidden) { showMenu(false); more.focus(); }
    else if (query.value) reset();
    else query.blur();
  }
  if (e.target.matches('input,select,textarea')) return;
  if (e.key === '/') { e.preventDefault(); query.focus(); }
  if (e.code === 'Space' && current && !e.target.closest('button')) { e.preventDefault(); toggle(); }
});
