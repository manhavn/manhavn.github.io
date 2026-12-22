<script lang="ts">
  import { ArrowDown, ArrowUpRight } from '@lucide/svelte';
  import Pixel from './Pixel.svelte';
  import Landscape from './Landscape.svelte';

  let { dark }: { dark: boolean } = $props();
</script>

<section class="hero" id="home" aria-labelledby="name">
  <div class="wrap">
    <div class="intro">
      <p class="greeting">Hi, I'm <Pixel icon="sparkle" size={23} /></p>
      <h1 id="name">Bùi Văn Mạnh</h1>
      <p class="role">Go &amp; Rust Developer<span aria-hidden="true"></span></p>
      <p class="bio">I build small, dependency-free tools for systems and networking.</p>
      <div class="actions">
        <a class="button primary" href="#projects">View projects <ArrowDown size={19} strokeWidth={2.5} /></a>
        <a class="button" href="https://github.com/manhavn" target="_blank" rel="noreferrer">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.79-.25.79-.56v-2.16c-3.23.7-3.91-1.37-3.91-1.37-.53-1.34-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.19 1.78 1.19 1.04 1.77 2.72 1.26 3.38.96.1-.75.41-1.26.74-1.55-2.58-.3-5.29-1.29-5.29-5.74 0-1.27.45-2.31 1.19-3.12-.12-.3-.52-1.48.12-3.08 0 0 .97-.32 3.19 1.19a11.1 11.1 0 0 1 5.8 0c2.22-1.51 3.19-1.19 3.19-1.19.64 1.6.24 2.78.12 3.08a4.5 4.5 0 0 1 1.19 3.12c0 4.46-2.72 5.44-5.3 5.73.42.36.79 1.07.79 2.16v3.18c0 .31.21.67.8.56A11.6 11.6 0 0 0 12 .7Z"/></svg>
          GitHub <ArrowUpRight size={17} />
        </a>
      </div>
    </div>
  </div>
  <Landscape {dark} />
</section>
