<script lang="ts">
  let { icon, size = 36 }: { icon: 'folder' | 'terminal' | 'box' | 'rocket' | 'stack' | 'activity' | 'sparkle' | 'flag'; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="#302146" shape-rendering="crispEdges" aria-hidden="true">
  {#if icon === 'folder'}
    <path d="M1 4h9v2h11v2h2v12h-2v1H2v-1H0V5h1z"/>
    <path fill="#9972ed" d="M2 6h7v2h11v10H2z"/>
    <path fill="#e1d3ff" d="M4 9h15v3H4z"/>
    <path d="M1 10h8V9h13v2h-1v8H2z"/>
    <path fill="#bda0ff" d="M2 12h8v-1h11v8H2z"/>
    <path fill="#9870f1" d="M2 17h18v-5h1v7H2z"/>
  {:else if icon === 'terminal'}
    <path d="M3 2h18v2h2v14h-2v1h-6v1h4v2H5v-2h4v-1H3v-1H1V4h2z"/>
    <path fill="#7be1f4" d="M3 4h18v13H3z"/>
    <path fill="#26a6cb" d="M3 15h18v2H3z"/>
    <path fill="#283857" d="M5 6h14v8H5z"/>
    <path fill="#88faf0" d="M7 7h2v1h1v1h1v2h-1v1H9v1H7v-2h2V9H7zm5 4h4v2h-4z"/>
    <path fill="#c4f8ff" d="M3 4h17v1H4v10H3z"/>
  {:else if icon === 'box'}
    <path d="M10 1h4v1h2v1h2v1h2v1h2v1h1v12h-2v1h-2v1h-2v1h-2v1h-2v1h-2v-1H9v-1H7v-1H5v-1H3v-1H1V6h1V5h2V4h2V3h2V2h2z"/>
    <path fill="#fff0aa" d="M10 3h4v1h2v1h2v1h2v1h-2v1h-2v1h-2v1h-4V9H8V8H6V7H4V6h2V5h2V4h2z"/>
    <path fill="#ffbd65" d="M3 8h2v1h2v1h2v1h2v9H9v-1H7v-1H5v-1H3z"/>
    <path fill="#e97e43" d="M21 8h-2v1h-2v1h-2v1h-2v9h2v-1h2v-1h2v-1h2z"/>
    <path fill="#ac5238" d="M7 4h2v1h2v1h2v1h2v1h2v6h-2V9h-2V8h-2V7H9V6H7z"/>
  {:else if icon === 'rocket'}
      <path d="M15 1h8v8h-1v3h-2v2h-1v5h-2v2h-2v1h-3v-5H8v-1H7v-4H2V9h1V7h2V5h6V4h1V3h3z"/>
      <path fill="#ff6082" d="M17 3h4v4h-2V5h-2zM5 8h4v2H4V9h1zm9 8h3v2h-1v1h-2z"/>
      <path fill="#fff3ed" d="M15 4h1v2h2v2h2v3h-2v2h-2v1h-2v1h-4v-1H9v-4h1V8h2V6h3z"/>
      <path fill="#bfaefa" d="M10 13h4v-1h2v-2h2V8h2v3h-2v2h-2v1h-2v1h-4z"/>
      <path d="M13 6h3v1h1v3h-1v1h-3v-1h-1V7h1zM4 14h2v2h2v2h2v2H7v2H4v1H1v-3h1v-3h2z"/>
      <path fill="#79deff" d="M14 7h2v2h-2z"/><path fill="#ff8f44" d="M5 16h1v2h2v1H6v2H3v-3h2z"/><path fill="#fff299" d="M5 18h1v1H5z"/>
  {:else if icon === 'sparkle'}
    <path d="M10 1h3v5h2v3h3v1h4v3h-4v1h-3v3h-2v5h-3v-5H8v-3H5v-1H1v-3h4V9h3V6h2z"/>
    <path fill="#ffc943" d="M11 4h1v4h2v2h2v1h3v1h-3v1h-2v2h-2v4h-1v-4H9v-2H7v-1H4v-1h3v-1h2V8h2z"/>
  {:else if icon === 'stack'}
    {#each [10,5,0] as y}
      <g transform="translate(0 {y})"><path d="M10 1h4v1h3v2h3v1h3v3h-3v1h-3v2h-3v1h-4v-1H7V9H4V8H1V5h3V4h3V2h3z"/><path fill="#b797ff" d="M10 3h4v1h3v2h3v1h-3v1h-3v2h-4V8H7V7H4V6h3V4h3z"/></g>
    {/each}
  {:else if icon === 'activity'}
    <path d="M2 3h20v18H2z"/><path fill="#bf9bff" d="M4 5h16v14H4z"/>
    <path d="M6 13h3v4H6zm5-4h3v8h-3zm5-2h2v10h-2z"/>
  {:else if icon === 'flag'}
    <path fill="#e6384b" d="M0 4h24v16H0z"/><path fill="#ffe252" d="M11 7h2v3h4v1h-1v1h-2v2h1v2h-2v-1h-2v1H9v-2h1v-2H8v-1H7v-1h4z"/>
  {/if}
</svg>
