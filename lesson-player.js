/* French 网站/public/lesson-player.js 的单音源版本。所有卡片共用同一个 audio。 */
'use strict';

const media = $('#audio');
const player = $('#player');
const progress = $('.lesson-seek', player);
const clock = $('.lesson-clock', player);
const volume = $('.lesson-volume', player);
const mute = $('.lesson-mute', player);
const speed = $('.lesson-speed', player);
const message = $('.lesson-alert', player);
const playButton = $('#toggle');
const repeatOne = $('#repeat-one');
const locate = $('#locate');
// MMV 客厅的 18 根波柱共用一个播放器，负延迟让初始高度自然错开。
const meter = $('.music-meter', player);
for (let index = 0; index < 18; index++) {
  const bar = document.createElement('i');
  bar.style.setProperty('--delay', (-index * .105) + 's');
  meter.append(bar);
}
new ResizeObserver(() => revealNames(locate, !player.hidden)).observe(locate);
reduce.addEventListener('change', () => revealNames(locate, !player.hidden));
const local = location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const source = local ? './' : 'https://raw.githubusercontent.com/NewtNorlly/OPlayer2026/main/';
// GitHub serves WAV and FLAC as octet-stream, including partial responses.
// Request them in CORS mode so browsers can seek without opaque responses.
if (source.startsWith('https:')) media.crossOrigin = 'anonymous';
let current = null, queue = [], continuous = false, pendingSeek = null, request = 0;
function slider(input, value, total) {
  input.max = total;
  input.value = value;
  input.style.setProperty('--played', (total ? 100 * value / total : 0) + '%');
}
function updateTime(track, position, duration) {
  const text = time(position) + ' / ' + time(duration);
  slider(track.seek, position, duration);
  track.seek.setAttribute('aria-valuetext', text);
  track.clock.textContent = position > 0 ? text : time(duration);
  if (track === current) {
    slider(progress, position, duration);
    progress.setAttribute('aria-valuetext', text);
    clock.textContent = text;
  }
}
function syncTime() {
  if (!current) return;
  const total = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : current.seconds;
  current.position = pendingSeek ?? media.currentTime;
  updateTime(current, current.position, total);
}
function seekTo(position) {
  if (media.readyState >= 1) {
    pendingSeek = null;
    media.currentTime = position;
  } else pendingSeek = position;
  syncTime();
}
progress.oninput = () => seekTo(Number(progress.value));
media.onloadedmetadata = () => {
  if (pendingSeek !== null) seekTo(pendingSeek);
  syncTime();
};
for (const event of ['durationchange','timeupdate','seeked']) media.addEventListener(event, syncTime);

function syncPlay() {
  if (!current) return;
  const playing = !media.paused && !media.ended && !media.error;
  const glyph = icon(playing ? 'pause' : 'play');
  const text = playing ? '暂停' : '播放';
  player.classList.toggle('playing', playing);
  current.el.classList.toggle('playing', playing);
  current.mark.innerHTML = playButton.innerHTML = glyph;
  label(current.button, text + ' ' + current.full);
  label(playButton, text);
}
function clearCurrent() {
  request++;
  media.pause();
  if (!current) return;
  const old = current;
  current = null;
  old.el.classList.remove('current','playing');
  old.mark.innerHTML = icon('play');
  old.position = 0;
  label(old.button, '播放 ' + old.full);
  updateTime(old, 0, old.seconds);
  pendingSeek = null;
  message.textContent = '';
  player.classList.remove('loading', 'playing');
}
function failed() {
  player.classList.remove('loading');
  message.textContent = '这首歌暂时无法载入，点播放重试或切换下一首。';
  syncPlay();
}
function play() {
  const id = ++request;
  message.textContent = '';
  if (media.error) media.load();
  media.play().catch(e => {
    if (id === request && e.name !== 'AbortError') failed();
  });
  syncPlay();
}
function toggle() {
  if (!current) return;
  if (!media.paused && !media.ended) media.pause();
  else play();
}
function select(track) {
  clearCurrent();
  current = track;
  pendingSeek = track.position || 0;
  track.el.classList.add('current');
  player.hidden = false;
  nameTrack(locate, track);
  label(locate, '定位到 ' + track.full);
  revealNames(locate, true);
  media.src = source + encodeURIComponent(track.group.name) + '/' + encodeURIComponent(track.file);
  media.defaultPlaybackRate = media.playbackRate = Number(speed.value);
  if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    navigator.mediaSession.metadata = new MediaMetadata({title:track.title, artist:track.artist, album:track.group.name});
  }
  updateTime(track, track.position, track.seconds);
  play();
}
function startQueue(tracks, track, autoplay) {
  queue = tracks;
  continuous = autoplay;
  select(track);
}
function mix(tracks) {
  if (!tracks.length) return;
  const shuffled = tracks.slice();
  for (let i = shuffled.length - 1; i > 0; --i) {
    const pick = Math.floor(Math.random() * (i + 1));
    [shuffled[i],shuffled[pick]] = [shuffled[pick],shuffled[i]];
  }
  if (shuffled[0] === current && shuffled.length > 1) shuffled.push(shuffled.shift());
  startQueue(shuffled, shuffled[0], true);
}
function step(direction) {
  if (current) select(queue[(queue.indexOf(current) + direction + queue.length) % queue.length]);
}
function setRepeatOne(enabled) {
  // The shared audio loops natively, leaving the original queue and position intact.
  media.loop = enabled;
  repeatOne.setAttribute('aria-pressed', String(enabled));
}
repeatOne.onclick = () => setRepeatOne(!media.loop);
playButton.onclick = toggle;
locate.onclick = () => jump(current.group, current);
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#dismiss').onclick = () => {
  clearCurrent();
  setRepeatOne(false);
  media.removeAttribute('src');
  media.load();
  revealNames(locate, false);
  player.hidden = true;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
};
media.onended = () => {
  if (!current || !media.ended) return;
  if (continuous && queue.indexOf(current) < queue.length - 1) step(1);
  else syncPlay();
};
media.onplay = syncPlay;
media.onpause = () => { player.classList.remove('loading'); syncPlay(); };
media.onwaiting = () => { if (!media.paused) player.classList.add('loading'); };
media.onplaying = () => { player.classList.remove('loading'); message.textContent = ''; syncPlay(); };
media.onerror = () => { if (current && media.error) failed(); };

speed.onchange = () => { media.defaultPlaybackRate = media.playbackRate = Number(speed.value); };
mute.onclick = () => {
  if (media.volume === 0) { media.volume = 1; media.muted = false; }
  else media.muted = !media.muted;
};
volume.oninput = () => { media.volume = Number(volume.value); media.muted = media.volume === 0; };
function syncVolume() {
  const silent = media.muted || media.volume === 0;
  label(mute, silent ? '取消静音' : '静音');
  mute.innerHTML = icon(silent ? 'mute' : 'volume');
  mute.setAttribute('aria-pressed', String(silent));
  slider(volume, silent ? 0 : media.volume, 1);
}
media.onvolumechange = syncVolume;
syncVolume();
