<script lang="ts">
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { Pause, Play } from '@lucide/svelte';

  let { dark }: { dark: boolean } = $props();
  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  let playing = $derived(!reducedMotion.current);
  let visible = $state(false);
  let canvas: HTMLCanvasElement;
  let elapsed = 0;

  // Coordinates match the original 640 × 196 pixel scene, before CSS cropping.
  const birds = [[339, 67, 3], [349, 63, 2], [371, 71, 2], [374, 57, 3], [317, 80, 2], [310, 76, 1]];
  const stars = [[323, 18], [389, 32], [464, 51], [351, 60], [532, 20], [303, 98], [84, 38], [268, 58]];
  const { cos, sin, round, min, PI } = Math;
  const clouds = [[17, 23, 4], [83, 44, 6], [125, 13, 3]];

  function draw(ctx: CanvasRenderingContext2D, time: number, night: boolean) {
    ctx.clearRect(0, 0, 640, 196);

    // Wind across the open sky between the title and the cherry tree.
    for (const [offset, y, speed] of clouds) {
      const x = round(445 - (offset + time * speed) % 167);
      ctx.globalAlpha = min(1, (x - 278) / 28, (445 - x) / 28) * (night ? .5 : .85);
      ctx.fillStyle = night ? '#6661ab' : '#fff8f2';
      ctx.fillRect(x - 20, y, 40, 2);
      ctx.fillRect(x - 12, y - 3, 21, 4);
      ctx.fillRect(x - 7, y - 6, 11, 4);
      ctx.fillRect(x + 12, y - 1, 4, 1);
      ctx.fillStyle = night ? '#504d92' : '#ffdeec';
      ctx.fillRect(x - 17, y + 1, 29, 2);
      ctx.fillRect(x - 8, y - 2, 9, 4);
      ctx.fillRect(x + 18, y + 4, 9, 1);
    }

    if (night) {
      const phase = time % 7;
      if (phase < 1.5) {
        const x = round(410 - 54 * phase);
        const y = round(6 + 23 * phase);
        ctx.fillStyle = '#fff2d6';
        for (let i = 0; i < 14; i++) {
          ctx.globalAlpha = (1 - i / 14) * sin(PI * phase / 1.5);
          ctx.fillRect(x + i * 2, y - i, 2, i === 0 ? 3 : 1);
        }
      }
    }

    // Chimney smoke expands and drifts to the left as it rises.
    ctx.fillStyle = night ? '#aca6ed' : '#fff7ef';
    for (let i = 0; i < 10; i++) {
      const age = (time / 3.8 + i / 10) % 1;
      const x = round(452 - 38 * age * age + sin(time * 2 - age * 11) * (1 + age * 4));
      const y = round(65 - age * 36);
      const r = round(2 + age * 6);
      ctx.globalAlpha = (1 - age * age) * (night ? .45 : .76);
      ctx.fillRect(x - r, y - 2, 2 * r, 4);
      ctx.fillRect(x - r + 2, y - 3, 2 * r - 4, 6);
    }

    ctx.fillStyle = night ? '#191544' : '#49335f';
    for (const [start, altitude, size] of birds) {
      const x = round(288 + (start - 288 + time * (10 + size)) % 128);
      const y = round(altitude + 4 * sin(time * 1.2 + start) - (x - start) * .12);
      const wing = round(sin(time * 7 + start) * 2);
      ctx.globalAlpha = min(1, (x - 288) / 14, (416 - x) / 16);
      ctx.fillRect(x, y + 1, 1, 1);
      for (const side of [-1, 1]) {
        ctx.fillRect(x + side, y, 1, 1);
        ctx.fillRect(x + side * 2, y + Math.sign(wing), 1, 1);
        ctx.fillRect(x + (side < 0 ? -size - 2 : 3), y + wing, size, 1);
      }
    }

    // Ripples stay within the narrow strip of lake between the two banks.
    ctx.fillStyle = night ? '#bcbfff' : '#fffbd8';
    for (let i = 0; i < 34; i++) {
      const phase = (time / (1.5 + i % 3) + i * .37) % 1;
      const x = round(177 + i * 53 % 149 + phase * 16);
      const y = 175 + i * 7 % 19;
      ctx.globalAlpha = sin(PI * phase) * .9;
      ctx.fillRect(x, y, 2 + i % 7, 1);
      if (i % 6 === 0 && phase > .4 && phase < .6) ctx.fillRect(x + 2, y - 2, 1, 5);
    }

    ctx.fillStyle = night ? '#f0ddff' : '#ffffea';
    for (const [x, y] of stars) {
      const light = (1 + sin(time * 2 + x)) / 2;
      const radius = round(3 * light);
      ctx.globalAlpha = light;
      ctx.fillRect(x - radius, y, 2 * radius + 1, 1);
      ctx.fillRect(x, y - radius, 1, 2 * radius + 1);
    }

    // Blossom petals fall at different speeds and turn edge-on in the wind.
    for (let i = 0; i < 48; i++) {
      const fall = (time / (5 + i % 6) + i * .618) % 1;
      const sway = time * 2.1 + i;
      const x = round(477 + i * 31 % 102 - fall * (60 + i * 17 % 157) + 12 * sin(sway));
      const y = round(32 + i % 4 * 8 + fall * 150 + 4 * cos(sway));
      const size = i % 3 === 0 ? 2 : 1;
      ctx.globalAlpha = min(1, fall * 8, (1 - fall) * 7);
      ctx.fillStyle = night ? '#ec94f0' : '#f65e95';
      ctx.fillRect(x, y, cos(sway * 2) > 0 ? size * 2 : size, size);
      ctx.fillStyle = night ? '#ffd1f6' : '#fff1ef';
      ctx.fillRect(x + 1, y - 1, size, size);
    }
    ctx.globalAlpha = 1;
  }

  onMount(() => {
    const observer = new IntersectionObserver(([entry]) => visible = entry.isIntersecting);
    observer.observe(canvas);
    return () => observer.disconnect();
  });

  $effect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    draw(ctx, elapsed, dark);
    if (!playing || !visible) return;
    const timer = setInterval(() => {
      elapsed += 1 / 12;
      draw(ctx, elapsed, dark);
    }, 1000 / 12);
    return () => clearInterval(timer);
  });
</script>

<canvas bind:this={canvas} class="landscape" width="640" height="196" aria-hidden="true"></canvas>
<button class="motion" aria-label={playing ? 'Pause background animation' : 'Play background animation'} onclick={() => playing = !playing}>
  {#if playing}
    <Pause size={15} fill="currentColor" />
  {:else}
    <Play size={15} fill="currentColor" /> Play animation
  {/if}
</button>

<style>
  .motion {
    position: absolute;
    right: 14px;
    bottom: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 0 12px;
    font-size: 13px;
    font-weight: 700;
    min-width: 41px;
    height: 41px;
    border-radius: 22px;
    background: #1d153ebb;
    color: white;
    border: 1px solid #ffffff70;
  }
  .motion:hover, .motion:focus-visible { background: #25194c; }
</style>
