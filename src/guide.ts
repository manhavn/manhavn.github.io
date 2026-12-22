import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/space-mono/latin-700.css';
import 'highlight.js/styles/github-dark.css';
import './guide.css';

const theme = document.querySelector<HTMLButtonElement>('.theme')!;
const root = document.documentElement;
theme.setAttribute('aria-pressed', String(root.classList.contains('night')));
theme.onclick = () => {
  const dark = root.classList.toggle('night');
  theme.setAttribute('aria-pressed', String(dark));
  localStorage.setItem('theme', dark ? 'dark' : 'light');
};

for (const button of document.querySelectorAll<HTMLButtonElement>('.toolbar button')) {
  const code = button.closest('.snippet')!.querySelector('code')!;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied!';
    } catch {
      // Clipboard access is unavailable on plain HTTP over the LAN.
      window.getSelection()?.selectAllChildren(code);
      button.textContent = 'Text selected';
    }
    setTimeout(() => button.textContent = 'Copy', 1800);
  };
}

const menu = document.querySelector('details')!;
const desktop = matchMedia('(min-width: 881px)');
menu.open = desktop.matches;
desktop.onchange = () => menu.open = desktop.matches;

const sections = Array.from(document.querySelectorAll<HTMLAnchorElement>('aside nav a'), link => ({
  link,
  heading: document.getElementById(link.hash.slice(1))!,
}));

if (sections.length) {
  const header = document.querySelector('header')!;
  let lastHash: string;
  let active: (typeof sections)[number] | undefined;
  let destination: typeof active;

  function setActive(section: typeof active) {
    if (section === active) return;
    active?.link.removeAttribute('aria-current');
    active = section;
    active?.link.setAttribute('aria-current', 'location');
  }

  function followHash() {
    lastHash = location.hash;
    destination = sections.find(section => section.link.hash === lastHash);
    setActive(destination);
  }

  function updateSection() {
    // Native anchor jumps can scroll before hashchange fires.
    if (location.hash !== lastHash) return;
    const atTop = window.scrollY <= 0;
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    const marker = Math.max(header.offsetHeight, window.innerHeight * .35);
    if (destination) {
      // Short sections near the footer can share the same scroll position.
      const top = destination.heading.getBoundingClientRect().top;
      if (top >= header.offsetHeight - 1 && (atEnd || top <= marker)) return;
      destination = undefined;
    }

    const section = atTop ? undefined : atEnd ? sections.at(-1)
      : sections.findLast(item => item.heading.getBoundingClientRect().top <= marker);
    if (section === active) return;
    setActive(section);
    lastHash = section?.link.hash ?? '';
    history.replaceState(history.state, '', lastHash || location.pathname + location.search);
  }

  followHash();
  window.addEventListener('hashchange', followHash);
  window.addEventListener('scroll', updateSection, { passive: true });
  window.addEventListener('resize', updateSection);
}
