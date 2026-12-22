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
