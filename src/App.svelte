<script lang="ts">
  import { onMount } from 'svelte';
  import { ArrowUp, ArrowUpRight, Menu, Moon, Sun, X } from '@lucide/svelte';
  import Me from './lib/Me.svelte';
  import Links from './lib/links.svelte';
  import Pixel from './lib/Pixel.svelte';
  import cat from './assets/cat.svg';

  const sections = [
    ['home', 'Home'], ['projects', 'Projects'], ['stack', 'Tech stack'], ['activity', 'Activity'],
  ];
  const stack = [
    ['Systems', 'Go', 'Rust', 'Linux', 'Alpine', 'Ubuntu', 'Debian', 'Fedora'],
    ['Infrastructure', 'Networking', 'Docker', 'Podman', 'Kubernetes', 'Nginx', 'Shell'],
    ['Web', 'JavaScript', 'TypeScript', 'React', 'Vue', 'Svelte', 'Vite', 'Node.js', 'HTML', 'CSS'],
    ['Data', 'MySQL', 'MongoDB', 'InfluxDB', 'DuckDB', 'SQLite', 'Firebase', 'GraphQL'],
    ['Tools', 'Git', 'GitHub', 'GitLab', 'npm', 'VS Code', 'GoLand', 'WebStorm', 'RustRover', 'Shopify'],
  ];
  const stats = [
    ['Profile views', 'https://komarev.com/ghpvc/?username=manhavn&color=7755cf&label=Profile+views'],
    ['Followers', 'https://img.shields.io/github/followers/manhavn?color=7755cf&label=Followers'],
    ['Stars', 'https://img.shields.io/github/stars/manhavn?color=7755cf&label=Stars'],
  ];
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
  let time = $state(clock.format());
  let dark = $state(localStorage.getItem('theme') === 'dark');
  let menuOpen = $state(false);
  let menuButton: HTMLButtonElement;
  let active = $state('home');
  let graphFailed = $state(false);

  onMount(() => {
    const timer = setInterval(() => time = clock.format(), 10000);
    const targets = sections.map(([id]) => document.getElementById(id)!);
    function updateActive() {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      const selected = targets.find(section => `#${section.id}` === location.hash);
      if (bottom) {
        // Two short sections can share the same final scroll position.
        active = selected && selected.getBoundingClientRect().top >= 65 ? selected.id : 'activity';
      } else {
        active = targets.findLast(section => section.getBoundingClientRect().top <= 110)?.id ?? 'home';
      }
    }
    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('hashchange', updateActive);
    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('hashchange', updateActive);
    };
  });
</script>

<svelte:window onkeydown={(event) => {
  if (event.key === 'Escape' && menuOpen) {
    menuOpen = false;
    menuButton.focus();
  }
}} />

<div class="site" class:dark>
  <header>
    <div class="wrap bar">
      <a class="brand" href="#home" onclick={() => menuOpen = false}><img src={cat} width="39" height="32" alt="" />manhavn</a>
      <nav id="navigation" class:open={menuOpen} aria-label="Main">
        {#each sections as [id, label]}
          <a href="#{id}" aria-current={active === id ? 'location' : undefined} onclick={() => menuOpen = false}>{label}</a>
        {/each}
      </nav>
      <div class="controls">
        <span class="clock" title="Vietnam local time"><Pixel icon="flag" size={21} />{time} ICT</span>
        <button class="icon-button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onclick={() => {
          dark = !dark;
          localStorage.setItem('theme', dark ? 'dark' : 'light');
        }}>
          {#if dark}<Sun size={20} />{:else}<Moon size={20} />{/if}
        </button>
        <button class="icon-button hamburger" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-controls="navigation" aria-expanded={menuOpen} bind:this={menuButton} onclick={() => menuOpen = !menuOpen}>
          {#if menuOpen}<X />{:else}<Menu />{/if}
        </button>
      </div>
    </div>
  </header>

  <main>
    <Me />
    <Links />
    <section class="wrap block" id="stack">
      <div class="section-heading"><h2><Pixel icon="stack" />Tech stack</h2></div>
      <dl class="card stack">
        {#each stack as [category, ...items]}
          <div>
            <dt>{category}</dt>
            <dd>{#each items as item}<span>{item}</span>{/each}</dd>
          </div>
        {/each}
      </dl>
    </section>
    <section class="wrap block" id="activity">
      <div class="section-heading">
        <h2><Pixel icon="activity" />GitHub activity</h2>
        <a class="text-link" href="https://github.com/manhavn?tab=repositories" target="_blank" rel="noreferrer">Repos <ArrowUpRight size={18} /></a>
      </div>
      <div class="card activity">
        <div class="badges">
          {#each stats as [label, url]}
            <img loading="lazy" src={url} alt={label} height="20" onerror={event => event.currentTarget.setAttribute('hidden', '')} />
          {/each}
        </div>
        <a href="https://github.com/manhavn#year-list-container" target="_blank" rel="noreferrer">
          {#if graphFailed}
            <span class="text-link">View contributions on GitHub <ArrowUpRight size={18} /></span>
          {:else}
            <img class="graph" loading="lazy" width="663" height="104" src="https://ghchart.rshah.org/8956de/manhavn" alt="Bùi Văn Mạnh’s GitHub contributions" onerror={() => graphFailed = true} />
          {/if}
        </a>
      </div>
    </section>
  </main>
  <footer class="wrap">
    <span>Built by Bùi Văn Mạnh</span>
    <a href="https://crates.io/users/manhavn" target="_blank" rel="noreferrer">Crates.io <ArrowUpRight size={16} /></a>
    <a href="#home">Back to top <ArrowUp size={16} /></a>
  </footer>
</div>
