/* Menú superior en una sola fila: lo que no cabe pasa al botón "Más". */
(function () {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const links = [...nav.querySelectorAll(':scope > a')];
  const box = document.createElement('div');
  box.className = 'nav-mas hide';
  box.innerHTML = '<button type="button" class="nav-mas-btn" aria-expanded="false" aria-haspopup="true">Más <i class="fa-solid fa-chevron-down"></i></button><div class="nav-mas-menu" role="menu"></div>';
  nav.appendChild(box);
  const btn = box.querySelector('button');
  const menu = box.querySelector('.nav-mas-menu');
  const close = () => { box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); const o = box.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); });
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  function fit() {
    close();
    links.forEach((a) => nav.insertBefore(a, box));
    box.classList.add('hide');
    if (window.innerWidth <= 1200) return;
    let i = links.length - 1;
    while (nav.scrollWidth > nav.clientWidth + 1 && i > 0) {
      box.classList.remove('hide');
      menu.prepend(links[i]);
      i--;
    }
    box.classList.toggle('on', !!menu.querySelector('a.on'));
  }
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 80); });
  window.addEventListener('hashchange', () => setTimeout(() => box.classList.toggle('on', !!menu.querySelector('a.on')), 30));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  window.addEventListener('load', fit);
  fit();
})();
