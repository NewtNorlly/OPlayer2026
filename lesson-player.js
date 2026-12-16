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
const meter = $('.music-meter', player);
const enableMeter = setupMeter(media, meter);
new ResizeObserver(() => revealNames(locate, !player.hidden)).observe(locate);
reduce.addEventListener('change', () => revealNames(locate, !player.hidden));
const local = location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const source = local ? './' : 'https://raw.githubusercontent.com/NewtNorlly/OPlayer2026/main/';
// GitHub serves WAV and FLAC as octet-stream, including partial responses.
// Request them in CORS mode so browsers can seek without opaque responses.
if (source.startsWith('https:')) media.crossOrigin = 'anonymous';
let current = null, queue = [], continuous = false, pendingSeek = null;
const loadTimeout = 12000;
const retryDelays = [1000, 2000, 4000];
// A distinct object per attempt also protects A → B → A from late callbacks.
let playback = null;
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
  if (media.readyState >= 1 && !media.error) {
    pendingSeek = null;
    media.currentTime = position;
  } else pendingSeek = position;
  if (playback && !playback.retrying) watchProgress(playback);
  syncTime();
}
progress.oninput = () => seekTo(Number(progress.value));
media.onloadedmetadata = () => {
  if (!current || !media.readyState) return;
  if (pendingSeek !== null) seekTo(pendingSeek);
  syncTime();
};
for (const event of ['durationchange','timeupdate','seeked']) media.addEventListener(event, syncTime);

function syncPlay() {
  if (!current) return;
  const playing = playback?.retrying || (!media.paused && !media.ended && !media.error);
  const glyph = icon(playing ? 'pause' : 'play');
  const text = playing ? '暂停' : '播放';
  player.classList.toggle('playing', playing);
  current.el.classList.toggle('playing', playing);
  current.mark.innerHTML = playButton.innerHTML = glyph;
  label(current.button, text + ' ' + current.full);
  label(playButton, text);
}
function cancelPlayback() {
  if (playback) clearTimeout(playback.timer);
  playback = null;
  player.classList.remove('loading');
  message.textContent = '';
}
function unloadAudio() {
  media.pause();
  media.removeAttribute('src');
  media.load();
}
function clearCurrent() {
  cancelPlayback();
  if (!current) return;
  unloadAudio();
  const old = current;
  current = null;
  old.el.classList.remove('current','playing');
  old.mark.innerHTML = icon('play');
  old.position = 0;
  label(old.button, '播放 ' + old.full);
  updateTime(old, 0, old.seconds);
  pendingSeek = null;
  player.classList.remove('playing');
}

function watchProgress(attempt) {
  clearTimeout(attempt.timer);
  attempt.position = media.currentTime;
  attempt.timer = setTimeout(() => {
    if (attempt !== playback || attempt.retrying || media.ended) return;
    // A background tab may delay timeupdate even while audio keeps playing.
    if (!media.seeking && media.currentTime !== attempt.position) watchProgress(attempt);
    else recover(attempt);
  }, loadTimeout);
}
function recover(attempt, error) {
  // A single failed load can trigger both an error event and a rejected play().
  if (!attempt || attempt !== playback || attempt.retrying) return;
  clearTimeout(attempt.timer);
  attempt.retrying = true;
  const blocked = error?.name === 'NotAllowedError';
  const decodeError = media.error?.code === MediaError.MEDIA_ERR_DECODE;
  pendingSeek ??= media.currentTime || current.position;
  unloadAudio();
  if (blocked || decodeError || attempt.retries >= retryDelays.length) {
    cancelPlayback();
    message.textContent = blocked ? '浏览器限制了自动播放，请点播放继续。'
      : decodeError ? '这首歌无法解码，请切换歌曲。'
      : '连接暂时未恢复，可点播放重试或切换歌曲。';
  } else {
    player.classList.add('loading');
    message.textContent = `加载中断，正在自动重试（${attempt.retries + 1}/${retryDelays.length}）…`;
    attempt.timer = setTimeout(() => {
      if (playback === attempt) play(attempt.retries + 1);
    }, retryDelays[attempt.retries]);
  }
  syncPlay();
}
function play(retries = 0) {
  const attempt = playback = {retries, retrying:false};
  if (!retries) message.textContent = '';
  if (!media.hasAttribute('src') || media.error) {
    media.src = source + encodeURIComponent(current.group.name) + '/' + encodeURIComponent(current.file);
    media.defaultPlaybackRate = media.playbackRate = Number(speed.value);
  }
  enableMeter();
  watchProgress(attempt);
  media.play().catch(e => {
    if (e.name !== 'AbortError') recover(attempt, e);
  });
  syncPlay();
}
function toggle() {
  if (!current) return;
  if (playback?.retrying || (!media.paused && !media.ended)) {
    cancelPlayback();
    if (media.hasAttribute('src') && (media.seeking || media.readyState < 3)) {
      pendingSeek ??= media.currentTime || current.position;
      unloadAudio();
    } else media.pause();
    syncPlay();
  } else play();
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
  revealNames(locate, false);
  player.hidden = true;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
};
media.onended = () => {
  if (!current || !media.ended) return;
  cancelPlayback();
  if (continuous && queue.indexOf(current) < queue.length - 1) step(1);
  else syncPlay();
};
media.onplay = () => {
  if (!current || media.paused) return;
  // Playback can also be resumed through the operating system's media keys.
  if (!playback) {
    playback = {retries:0, retrying:false};
    watchProgress(playback);
  }
  syncPlay();
};
media.onpause = () => {
  if (!media.paused || !playback || playback.retrying || media.error) return;
  cancelPlayback();
  syncPlay();
};
media.onwaiting = () => { if (playback && !media.paused) player.classList.add('loading'); };
media.onplaying = () => {
  if (!playback || playback.retrying || media.paused) return;
  player.classList.remove('loading');
  message.textContent = '';
  syncPlay();
};
media.ontimeupdate = () => {
  if (playback && !playback.retrying && !media.paused && !media.seeking &&
      media.currentTime !== playback.position) watchProgress(playback);
};
media.onerror = () => { if (media.error) recover(playback); };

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

function setupMeter(audio, element) {
  // MMV 客厅原有的静止轮廓。播放时从左到右依次显示低音至高音。
  const idle = [.23,.50,.44,.60,.82,.66,.80,.38,.50,.66,.34,.70,.43,.34,.70,.74,.23,.84];
  const hz = [30,75,125,180,250,340,460,610,800,1060,1400,1850,2450,3230,4280,5650,7500,10000,14600];
  const bars = idle.map(() => element.appendChild(document.createElement('i')));
  const heights = idle.slice();
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context, analyser, bins, spectrum, samples;
  let frame = 0, last = 0, average = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = last = 0;
  }
  function reset() {
    stop();
    average = 0;
    bars.forEach((bar, i) => {
      heights[i] = idle[i];
      bar.style.transform = 'scaleY(' + idle[i] + ')';
    });
  }
  function draw(now) {
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    analyser.getFloatTimeDomainData(samples);
    analyser.getFloatFrequencyData(spectrum);

    // 短时均方根反映响度。相对最近的平均值突出鼓点等瞬态。
    let power = 0;
    for (let i = 0; i < samples.length; i++) power += samples[i] * samples[i];
    const rms = Math.sqrt(power / samples.length);
    average += (rms - average) * (1 - Math.exp(-dt / 320));
    const level = rms / (rms + .075);
    const pulse = Math.max(0, Math.min(1, (rms - average) / (average + .045)));
    // 响亮的段落适当提高频谱显示下限，保留各频段的高低差。
    const floor = -70 + 18 * average / (average + .1);
    // 轻柔段落按各频段的实际强度增加起伏，随平均响度上升逐渐撤去增幅。
    const softBoost = .22 * Math.max(0, 1 - average / .16);
    const attack = 1 - Math.exp(-dt / 45);
    const release = 1 - Math.exp(-dt / 165);
    const muted = audio.muted || audio.volume === 0;
    let settled = true;
    for (let i = 0; i < bars.length; i++) {
      let peak = -Infinity;
      for (let k = bins[i]; k < bins[i + 1]; k++) peak = Math.max(peak, spectrum[k]);
      // 高频通常比低频弱，略作补偿。上升快、回落慢，按时间而非帧数平滑。
      const band = Math.max(0, Math.min(1, (peak + .5 * i - floor) / 33));
      const melody = (.38 + .46 * level) * band ** 1.75 + softBoost * band;
      const target = muted ? .12 : Math.min(1, .12 + .09 * level + .16 * pulse + melody);
      const delta = target - heights[i];
      heights[i] += delta * (delta > 0 ? attack : release);
      if (Math.abs(delta) > .0005) settled = false;
      bars[i].style.transform = 'scaleY(' + heights[i].toFixed(3) + ')';
    }
    if (muted && settled) stop();
    else frame = requestAnimationFrame(draw);
  }
  function sync() {
    if (context?.state !== 'running' || audio.paused || audio.ended || audio.error ||
        audio.seeking || audio.readyState < 3 || reduce.matches || document.hidden) {
      stop();
      return;
    }
    if (!analyser) {
      // 所有歌曲共用同一个音源。声音直接输出，分析器只在旁路读取信号。
      try {
        analyser = context.createAnalyser();
        analyser.fftSize = context.sampleRate > 64000 ? 4096 : 2048;
        analyser.smoothingTimeConstant = 0;
        bins = hz.map(f => Math.min(analyser.frequencyBinCount, Math.round(f * analyser.fftSize / context.sampleRate)));
        spectrum = new Float32Array(analyser.frequencyBinCount);
        samples = new Float32Array(analyser.fftSize);
        const input = context.createMediaElementSource(audio);
        input.connect(context.destination);
        input.connect(analyser);
      } catch {
        context.onstatechange = null;
        context.close();
        return;
      }
    }
    if (!frame) frame = requestAnimationFrame(draw);
  }
  // 在用户点击时启用 Web Audio。上下文不可用时保留原生播放和静态图案。
  function enable() {
    if (!AudioContextClass || location.protocol === 'file:' || (!context && reduce.matches)) return;
    if (!context) {
      try { context = new AudioContextClass(); } catch { return; }
      context.onstatechange = sync;
    }
    if (context.state === 'suspended' || context.state === 'interrupted') {
      context.resume().catch(() => {});
    }
    sync();
  }
  reset();
  for (const event of ['pause','ended','waiting','seeking','error']) audio.addEventListener(event, stop);
  // 换歌时从上一帧平滑过渡，关闭播放器后才恢复静止轮廓。
  audio.addEventListener('emptied', () => {
    stop();
    average = 0;
    if (!audio.hasAttribute('src')) reset();
  });
  for (const event of ['playing','seeked','volumechange']) audio.addEventListener(event, sync);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (!audio.paused) enable();
  });
  reduce.addEventListener('change', () => {
    if (reduce.matches) reset();
    else if (!audio.paused) enable();
  });
  return enable;
}
