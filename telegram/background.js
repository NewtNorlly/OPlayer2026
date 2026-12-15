/* SPDX-License-Identifier: GPL-3.0-only
 * Adapted from Telegram Web K, with the original gradient calculation and copyright notice below.
 * Changes: sky-blue palette and a loop for website backgrounds.
 * https://github.com/TelegramOrg/Telegram-web-k/blob/master/src/helpers/freeformGradient.ts
 */
(() => {
'use strict';
/*
 * Copyright (C) 2019-2021 Artem Kolnogorov and unknown creator of the script taken from http://useless.altervista.org/gradient.html
 */

// * the freeform gradient of the chat wallpapers (`ChatBackgroundGradientRenderer`) and of the outgoing bubbles of a theme
// * whose colours move (`outgoingMessageGradient`): up to four colours at points that turn by a phase at a time

                                                   

// * a picture of it this big is stretched over what it fills
const GRADIENT_SIZE = 50;

const GRADIENT_POSITIONS                  = [
  {x: 0.80, y: 0.10},
  {x: 0.60, y: 0.20},
  {x: 0.35, y: 0.25},
  {x: 0.25, y: 0.60},
  {x: 0.20, y: 0.90},
  {x: 0.40, y: 0.80},
  {x: 0.65, y: 0.75},
  {x: 0.75, y: 0.40}
];

const GRADIENT_PHASES = GRADIENT_POSITIONS.length;

/**
 * The freeform gradient of up to four colours at a phase, `progress` of the way to it from the phase after it
 * (1 is the phase itself): RGBA pixels of a picture of `width`×`height`
 */
function getGradientPixels(
  colors                                     ,
  phase        ,
  progress = 1,
  width = GRADIENT_SIZE,
  height = GRADIENT_SIZE,
  pixels = new Uint8ClampedArray(width * height * 4)
) {
  const colorsLength = colors.length;

  const positionsForPhase = (phase        ) => {
    const result                  = [];
    for(let i = 0; i != 4; ++i) {
      result[i] = {...GRADIENT_POSITIONS[(phase + i * 2) % GRADIENT_POSITIONS.length]};
      result[i].y = 1.0 - result[i].y;
    }
    return result;
  };

  const previousPhase = (phase + 1) % GRADIENT_POSITIONS.length;
  const previous = positionsForPhase(previousPhase);
  const current = positionsForPhase(phase);

  let offset = 0;
  for(let y = 0; y < height; ++y) {
    const directPixelY = y / height;
    const centerDistanceY = directPixelY - 0.5;
    const centerDistanceY2 = centerDistanceY * centerDistanceY;
    for(let x = 0; x < width; ++x) {
      const directPixelX = x / width;
      const centerDistanceX = directPixelX - 0.5;
      const centerDistance = Math.sqrt(centerDistanceX * centerDistanceX + centerDistanceY2);

      const swirlFactor = 0.35 * centerDistance;
      const theta = swirlFactor * swirlFactor * 0.8 * 8.0;
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);

      const pixelX = Math.max(0.0, Math.min(1.0, 0.5 + centerDistanceX * cosTheta - centerDistanceY * sinTheta));
      const pixelY = Math.max(0.0, Math.min(1.0, 0.5 + centerDistanceX * sinTheta + centerDistanceY * cosTheta));

      let distanceSum = 0.0;
      let r = 0.0;
      let g = 0.0;
      let b = 0.0;
      for(let i = 0; i < colorsLength; ++i) {
        const colorX = previous[i].x + (current[i].x - previous[i].x) * progress;
        const colorY = previous[i].y + (current[i].y - previous[i].y) * progress;

        const distanceX = pixelX - colorX;
        const distanceY = pixelY - colorY;

        let distance = Math.max(0.0, 0.9 - Math.sqrt(distanceX * distanceX + distanceY * distanceY));
        distance = distance * distance * distance * distance;
        distanceSum += distance;

        r += distance * colors[i].r;
        g += distance * colors[i].g;
        b += distance * colors[i].b;
      }

      pixels[offset++] = r / distanceSum;
      pixels[offset++] = g / distanceSum;
      pixels[offset++] = b / distanceSum;
      pixels[offset++] = 0xFF;
    }
  }

  return pixels;
}

  // Classic theme colors in their original order.
  const cobaltColors = [0xf8fcff, 0x8fcaf1, 0xecf8ff, 0xb2ddf7].map((color) => ({
    r: color >> 16,
    g: (color >> 8) & 255,
    b: color & 255,
  }));
  // Each of Web K's eight phases advances over 16 seconds on the website.
  const phaseDuration = 16_000;

  class SkyChatBackground extends HTMLElement {
    constructor() {
      super();
      this.canvas = document.createElement('canvas');
      this.canvas.width = GRADIENT_SIZE;
      this.canvas.height = GRADIENT_SIZE;
      this.context = this.canvas.getContext('2d');
      this.frame = this.context?.createImageData(GRADIENT_SIZE, GRADIENT_SIZE);
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');
      this.elapsed = 0;
      this.animation = null;
      this.lastTimestamp = null;
      this.tick = this.tick.bind(this);
      this.syncMotion = this.syncMotion.bind(this);
    }

    connectedCallback() {
      this.setAttribute('aria-hidden', 'true');
      this.append(this.canvas);
      if (!this.frame) return;
      this.applyTheme();
      this.motion.addEventListener('change', this.syncMotion);
      document.addEventListener('visibilitychange', this.syncMotion);
      this.syncMotion();
    }

    disconnectedCallback() {
      this.motion.removeEventListener('change', this.syncMotion);
      document.removeEventListener('visibilitychange', this.syncMotion);
      this.stop();
    }

    syncMotion() {
      if (this.hasAttribute("data-paused") || this.motion.matches || document.hidden) {
        this.stop();
      } else if (this.animation === null) {
        this.animation = requestAnimationFrame(this.tick);
      }
    }

    stop() {
      if (this.animation !== null) cancelAnimationFrame(this.animation);
      this.animation = null;
      this.lastTimestamp = null;
    }

    tick(timestamp) {
      if (this.lastTimestamp !== null) {
        this.elapsed = (this.elapsed + timestamp - this.lastTimestamp) %
          (phaseDuration * GRADIENT_PHASES);
        this.draw();
      }
      this.lastTimestamp = timestamp;
      this.animation = requestAnimationFrame(this.tick);
    }

    applyTheme() {
      const root = document.documentElement;
      const tint = getComputedStyle(root).getPropertyValue('--mmv-theme-tint').trim();
      const number = /^#[a-f0-9]{6}$/i.test(tint) ? parseInt(tint.slice(1),16) : 0;
      const color = {r:number>>16,g:(number>>8)&255,b:number&255};
      const whiteMix = [.83,.04,.70,.31];
      this.colors = !number || root.dataset.theme === 'cobalt' ? cobaltColors : whiteMix.map(amount =>
        Object.fromEntries(Object.entries(color).map(([channel,value])=>[channel,Math.round(value+(255-value)*amount)]))
      );
      if (this.frame) this.draw();
    }

    draw() {
      const step = this.elapsed / phaseDuration;
      const phase = Math.floor(step);
      const fraction = step - phase;
      const ease = fraction * fraction * (3 - 2 * fraction);
      getGradientPixels(this.colors || cobaltColors, phase, 1 - ease, GRADIENT_SIZE, GRADIENT_SIZE, this.frame.data);
      this.context.putImageData(this.frame, 0, 0);
    }
  }

  if (!customElements.get('sky-chat-background')) {
    customElements.define('sky-chat-background', SkyChatBackground);
  }

})();
