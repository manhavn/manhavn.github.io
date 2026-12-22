<script lang="ts">
  import { ArrowRight, ArrowUpRight, ChevronUp } from '@lucide/svelte';
  import Pixel from './Pixel.svelte';

  const projects = [
    { name: 'tcptotcpgo', icon: 'terminal', tech: 'Go', topic: 'Networking', description: 'A lightweight TCP bridge that relays data between two streams in both directions.' },
    { name: 'blockbucket', icon: 'box', tech: 'Rust', topic: 'Storage', description: 'A tiny key-value store that keeps binary keys and values in a single file.' },
    { name: 'quick-deploy', icon: 'rocket', tech: 'Rust', topic: 'DevOps', description: 'Build and test container images with a set of simple Podman scripts.' },
    { name: 'tcptotcp', icon: 'terminal', tech: 'Rust', topic: 'Networking', description: 'Bridge two TCP streams in Rust without external dependencies.' },
    { name: 'blockbucketgo', icon: 'box', tech: 'Go', topic: 'Storage', description: 'An embedded, file-backed key-value store for Go applications.' },
    { name: 'otp2fa', icon: 'terminal', tech: 'Go', topic: 'CLI', description: 'Manage two-factor authentication codes and QR images from the command line.' },
  ] as const;

  const guides = [
    ['vite-vue-embed', 'Embedding Vue with Vite'],
    ['dashboard-react-app', 'Shopify dashboard with React'],
    ['dashboard-vue-app', 'Vue dashboard with TypeScript'],
    ['get-shopify-shop-app-access-token', 'Shopify app access tokens'],
    ['MACOS-CONFIG-SHELL', 'macOS shell configuration'],
    ['SHELL-SCRIPTS', 'Shell scripts'],
    ['linux-fstab-feature', 'Linux mounts and setup'],
    ['ASUS-B560-PRIME-PLUS-HACKINTOSH-SEQUOIA', 'ASUS B560 · macOS Sequoia'],
    ['DELL-Precision-5540-TAHOE-OC-1.0.6', 'Dell Precision 5540 · macOS Tahoe'],
  ];
  let expanded = $state(false);
</script>

<section class="wrap block" id="projects">
  <div class="section-heading">
    <h2><Pixel icon="folder" />{expanded ? 'All projects' : 'Featured projects'}</h2>
    <button class="text-link" aria-expanded={expanded} aria-controls="project-list" onclick={() => expanded = !expanded}>
      {#if expanded}Show less <ChevronUp size={18} />{:else}View all <ArrowRight size={18} />{/if}
    </button>
  </div>
  <div id="project-list">
    <div class="grid">
      {#each projects.slice(0, expanded ? projects.length : 3) as project (project.name)}
        <a class="card project" href="https://manhavn.github.io/{project.name}/" target="_blank" rel="noreferrer">
          <h3><Pixel icon={project.icon} size={40} />{project.name}<ArrowUpRight size={21} /></h3>
          <p>{project.description}</p>
          <div class="meta"><span class:rust={project.tech === 'Rust'}>{project.tech}</span><span>{project.topic}</span></div>
        </a>
      {/each}
    </div>
    {#if expanded}
      <h3 class="guide-heading">Guides &amp; configurations</h3>
      <div class="grid guides">
        {#each guides as [slug, title]}
          <a href="https://github.com/manhavn/manhavn.github.io/tree/main/{slug}" target="_blank" rel="noreferrer">{title}<ArrowUpRight size={17} /></a>
        {/each}
      </div>
    {/if}
  </div>
</section>
