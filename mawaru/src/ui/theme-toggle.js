// Conmutador de tema oscuro (por defecto) / claro, como ThemeToggle de kontororu-starter.
// El tema real vive en la clase de <html>; el script inline de index.html ya la
// pone antes del primer paint, así que aquí sólo se alterna y se guarda.
const KEY = 'mawaru-theme';

function apply(mode){
  const root = document.documentElement;
  root.classList.toggle('light', mode === 'light');
  root.classList.toggle('dark', mode === 'dark');
  const btn = document.getElementById('themeToggle');
  if (btn) btn.setAttribute('aria-label', mode === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
}

const btn = document.getElementById('themeToggle');
if (btn) {
  apply(document.documentElement.classList.contains('light') ? 'light' : 'dark');
  btn.addEventListener('click', () => {
    const next = document.documentElement.classList.contains('light') ? 'dark' : 'light';
    apply(next);
    try { localStorage.setItem(KEY, next); } catch {}
  });
}
