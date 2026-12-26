/* Comunidad Wargames — lógica de la web, el panel de control y la Taberna */
{
  const B = window.WG_BACKEND;
  const SEED = window.WG_SEED || { site: {}, items: [] };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeLink = (u) => (typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : '');
  const safeImg = (u) => (typeof u === 'string' && /^(https:\/\/|img\/|\/_blob\/|data:image\/)/i.test(u.trim()) ? u.trim() : '');
  const ytId = (u) => { const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/); return m ? m[1] : ''; };
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fdate = (d) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[3]} ${MES[+m[2] - 1]} ${m[1]}` : ''; };
  const rel = (d) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; const t = new Date(+m[1], m[2] - 1, +m[3]); const n = new Date(); const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - t) / 864e5); return days === 0 ? 'Hoy' : days === 1 ? 'Ayer' : days > 1 && days < 7 ? `Hace ${days} días` : fdate(d); };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const hhmm = (ts) => { const d = new Date(ts); return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }); };
  const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';

  const TIPOS = {
    addon: { n: 'Addons', s: 'Addon', nuevo: 'Nuevo addon', icon: 'fa-puzzle-piece', sec: 'addons', g: ['#3a0710', '#c8152c'] },
    weakaura: { n: 'WeakAuras', s: 'WeakAura', nuevo: 'Nueva WeakAura', icon: 'fa-eye', sec: 'weakauras', g: ['#04202f', '#1689c2'] },
    guia: { n: 'Videoguías', s: 'Videoguía', nuevo: 'Nueva videoguía', icon: 'fa-graduation-cap', sec: 'guias', g: ['#151b26', '#55657c'] },
    episodio: { n: 'La Serie', s: 'Episodio', nuevo: 'Nuevo episodio', icon: 'fa-film', sec: 'serie', g: ['#1d0508', '#8d1022'] },
    grupo: { n: 'Hermandades y equipos', s: 'Grupo', nuevo: 'Nuevo grupo', icon: 'fa-shield-halved', sec: 'hermandades', g: ['#16181d', '#4a5160'] },
    post: { n: 'Blog', s: 'Artículo', nuevo: 'Nuevo artículo', icon: 'fa-feather-pointed', sec: 'blog', g: ['#22140a', '#a8621a'] },
    evento: { n: 'Eventos', s: 'Evento', nuevo: 'Nuevo evento', icon: 'fa-calendar-days', sec: 'eventos', g: ['#0b1d2a', '#2a8fbf'] },
    juego: { n: 'Nuestros juegos', s: 'Juego', nuevo: 'Nuevo juego', icon: 'fa-gamepad', sec: 'juegos', g: ['#0e1a2b', '#38bdf8'] },
    miembro: { n: 'Salón de la Fama', s: 'Miembro', nuevo: 'Nuevo miembro', icon: 'fa-crown', sec: 'comunidad', g: ['#241a05', '#c9a24a'] }
  };
  const CANALES = [['general', 'General'], ['wow', 'WoW'], ['hots', 'HotS'], ['cs2', 'CS2'], ['pathwatch', 'Pathwatch']];
  const SECS = ['inicio', 'envivo', 'divisiones', 'juegos', 'addons', 'weakauras', 'guias', 'serie', 'hermandades', 'eventos', 'pathwatch', 'comunidad', 'galeria', 'blog'];

  const S = {
    items: [], site: {}, me: null, loaded: false, offline: false,
    f: { addon: 'Todas', weakaura: 'Todas', guia: 'Todas', grupo: 'Todos' }, q: { addon: '', weakaura: '' },
    canal: 'general', msgs: [], peers: [], names: {}, chatOff: null, chatOpen: false,
    tab: 'resumen', edit: null, chatDraft: ''
  };
  const site = () => Object.assign({}, SEED.site, S.site || {});
  const pub = (t) => S.items.filter((i) => i.tipo === t && i.estado === 'publicado').sort(order);
  const order = (a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0) || String(b.fecha || '').localeCompare(String(a.fecha || ''));
  const byDate = (a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''));

  /* ---------- Utilidades de interfaz ---------- */
  let toastT;
  function toast(msg) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = msg; t.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hide'), 2600); }
  function modal(html, cls) {
    const root = $('modalRoot'); root.innerHTML = `<div class="modal" id="mod"><div class="box ${cls || ''}" role="dialog" aria-modal="true"><button class="btn icon x" data-x aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button>${html}</div></div>`;
    const m = $('mod'); m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-x]')) closeModal(); });
    setTimeout(() => { const f = m.querySelector('input,textarea,button:not([data-x])'); f && f.focus(); }, 30);
    return m;
  }
  let onModalClose = null;
  function closeModal() { $('modalRoot').innerHTML = ''; const f = onModalClose; onModalClose = null; f && f(); }
  function confirmBox(msg, ok) {
    return new Promise((res) => {
      const m = modal(`<div class="mbody"><h3 style="font-size:24px">¿Seguro?</h3><p>${esc(msg)}</p><div class="foot" style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px"><button class="btn" data-no>Cancelar</button><button class="btn red" data-ok>${esc(ok || 'Sí, continuar')}</button></div></div>`, 'sm');
      onModalClose = () => res(false);
      m.querySelector('[data-no]').onclick = () => closeModal();
      m.querySelector('[data-ok]').onclick = () => { onModalClose = null; $('modalRoot').innerHTML = ''; res(true); };
    });
  }
  async function copy(text, okMsg) { try { await navigator.clipboard.writeText(text); toast(okMsg || 'Copiado'); } catch (e) { toast('No se pudo copiar: selecciona el texto y cópialo a mano'); } }

  /* ---------- Markdown sencillo y seguro ---------- */
  function inline(s) {
    return s.replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }
  function md(src) {
    const lines = esc(src || '').split(/\r?\n/); let out = '', list = null, para = [];
    const flushP = () => { if (para.length) { out += `<p>${inline(para.join('<br>'))}</p>`; para = []; } };
    const flushL = () => { if (list) { out += `</${list}>`; list = null; } };
    for (const l of lines) {
      let m;
      if (!l.trim()) { flushP(); flushL(); continue; }
      if ((m = l.match(/^(#{1,3})\s+(.*)/))) { flushP(); flushL(); const n = Math.min(4, m[1].length + 1); out += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
      if ((m = l.match(/^&gt;\s?(.*)/))) { flushP(); flushL(); out += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
      if ((m = l.match(/^\s*[-*]\s+(.*)/))) { flushP(); if (list !== 'ul') { flushL(); out += '<ul>'; list = 'ul'; } out += `<li>${inline(m[1])}</li>`; continue; }
      if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { flushP(); if (list !== 'ol') { flushL(); out += '<ol>'; list = 'ol'; } out += `<li>${inline(m[1])}</li>`; continue; }
      flushL(); para.push(l);
    }
    flushP(); flushL(); return out;
  }

  /* ---------- Portadas ---------- */
  function runes(seed, n) { let s = '', x = 0; for (const c of String(seed)) x = (x * 31 + c.charCodeAt(0)) >>> 0; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) >>> 0; s += RUNES[x % RUNES.length]; } return s; }
  function cover(it, opts) {
    const o = opts || {}; const t = TIPOS[it.tipo] || TIPOS.post;
    const img = safeImg(it.imagen);
    if (img) return `<img src="${esc(img)}" alt="" loading="lazy">`;
    const yt = ytId(it.enlace);
    if (B.embeds && yt) return `<img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt="" loading="lazy">`;
    const g = it.marca === 'pathwatch' ? ['#2a1205', '#ff7a1a'] : t.g;
    return `<div class="gen" data-runes="${runes(it.id || it.titulo, 140)}" style="background:radial-gradient(circle at 50% 40%,${g[1]}55,transparent 60%),linear-gradient(135deg,${g[0]},#07080c);color:${g[1]}"><div class="ring"><i class="fa-solid ${t.icon}"></i></div>${o.title ? `<div class="ttl">${esc(it.titulo)}</div>` : ''}</div>`;
  }
  const badgeV = (it) => (it.version ? `<span class="badge ice">${esc(it.version)}</span>` : '');
  const badgeC = (it) => (it.categoria ? `<span class="badge">${esc(it.categoria)}</span>` : '');
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  // Las horas de eventos se guardan como hora de Perú (UTC-5, sin horario de verano)
  const evTs = (it) => { const m = String(it.inicio || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4] + 5, +m[5]) : NaN; };
  const evParts = (it) => { const m = String(it.inicio || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if (!m) return null; const wd = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).getUTCDay(); return { d: +m[3], mes: MES[+m[2] - 1], dia: DIAS[wd], hora: `${m[4]}:${m[5]}`, anio: m[1] }; };
  function countdown(ts) {
    const ms = ts - Date.now(); if (isNaN(ms)) return '';
    if (ms <= 0) return ms > -3 * 3600e3 ? 'En curso' : 'Terminó';
    const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), mi = Math.floor(ms % 36e5 / 6e4), se = Math.floor(ms % 6e4 / 1e3);
    return d ? `${d} d ${h} h ${mi} min` : h ? `${h} h ${mi} min ${se} s` : `${mi} min ${se} s`;
  }
  const upcoming = () => pub('evento').filter((e) => evTs(e) > Date.now() - 3 * 3600e3).sort((a, b) => evTs(a) - evTs(b));
  const durB = (it) => (it.duracion ? `<span class="dur">${esc(it.duracion)}</span>` : '');
  const parseRoster = (t) => String(t || '').split(/\r?\n/).map((l) => l.split('|').map((x) => x.trim())).filter((r) => r[0]).slice(0, 40);
  const progPct = (t) => { const m = String(t || '').match(/(\d+)\s*\/\s*(\d+)/); return m && +m[2] ? Math.min(100, Math.round(+m[1] / +m[2] * 100)) : null; };
  const empty = (msg) => `<div class="empty">${S.loaded ? esc(msg) : '<i class="fa-solid fa-spinner fa-spin"></i> Cargando…'}</div>`;

  /* ---------- Render del sitio ---------- */
  function chips(el, tipo, values, all) {
    const cur = S.f[tipo];
    $(el).innerHTML = [all, ...values].map((v) => `<button class="chip ${v === cur ? 'on' : ''}" data-f="${esc(tipo)}" data-v="${esc(v)}">${esc(v)}</button>`).join('');
  }
  const uniq = (arr) => [...new Set(arr.filter(Boolean))];
  function filtered(tipo, field, all) {
    const q = (S.q[tipo] || '').toLowerCase(); const f = S.f[tipo];
    return pub(tipo).filter((i) => (f === all || i[field] === f) && (!q || `${i.titulo} ${i.resumen} ${i.categoria}`.toLowerCase().includes(q)));
  }
  function cardAddon(it) {
    const dl = safeLink(it.enlace);
    return `<article class="card"><div class="cover" data-open="${esc(it.id)}">${cover(it)}<div class="tag">${it.destacado ? '<span class="badge red"><i class="fa-solid fa-star"></i>Destacado</span>' : ''}</div></div>
      <div class="body"><div class="meta">${badgeV(it)}${it.vers ? `<span class="badge red">${esc(it.vers)}</span>` : ''}${updBadge(it)}${badgeC(it)}<span>${rel(it.fecha)}</span></div><h3 data-open="${esc(it.id)}">${esc(it.titulo)}</h3><p>${esc(it.resumen)}</p>${statLine(it)}
      <div class="foot">${dl ? `<a class="btn sm pri" href="${esc(dl)}" target="_blank" rel="noopener" data-dl="${esc(it.id)}"><i class="fa-solid fa-download"></i>Descargar addon</a>` : '<span class="btn sm" aria-disabled="true" style="opacity:.55"><i class="fa-regular fa-clock"></i>Enlace pendiente</span>'}<button class="btn sm ghost" data-open="${esc(it.id)}">Detalles</button></div></div></article>`;
  }
  function cardWA(it) {
    return `<article class="card"><div class="cover" data-open="${esc(it.id)}">${cover(it)}<div class="tag">${it.destacado ? '<span class="badge red"><i class="fa-solid fa-star"></i>Destacado</span>' : ''}</div></div>
      <div class="body"><div class="meta">${badgeV(it)}${updBadge(it)}${badgeC(it)}</div><h3 data-open="${esc(it.id)}">${esc(it.titulo)}</h3><p>${esc(it.resumen)}</p>${statLine(it)}
      ${it.wa ? `<div class="wa-str">${esc(it.wa)}</div>` : ''}
      <div class="foot">${it.wa ? `<button class="btn sm pri" data-copy="${esc(it.id)}" data-dl="${esc(it.id)}"><i class="fa-regular fa-copy"></i>Copiar WeakAura</button>` : ''}<button class="btn sm ghost" data-open="${esc(it.id)}">Detalles</button></div></div></article>`;
  }
  function cardVideo(it, label) {
    return `<article class="card ${label ? 'ep' : ''}"><div class="cover" data-open="${esc(it.id)}">${cover(it)}<div class="play"><i class="fa-solid fa-circle-play"></i></div>${durB(it)}</div>
      <div class="body">${label ? `<span class="epnum">${esc(label)}</span>` : `<div class="meta">${badgeV(it)}${badgeC(it)}<span>${rel(it.fecha)}</span></div>`}<h3 data-open="${esc(it.id)}">${esc(it.titulo)}</h3><p>${esc(it.resumen)}</p></div></article>`;
  }
  const epLabel = (it) => `T${it.temporada || 1} · E${it.episodio || '?'}`;
  function cardGuild(it) {
    const img = safeImg(it.imagen); const link = safeLink(it.enlace);
    const col = it.marca === 'pathwatch' ? 'rgba(255,122,26,.3)' : /hots|heroes/i.test(it.juego) ? 'rgba(92,200,255,.22)' : /cs|counter/i.test(it.juego) ? 'rgba(255,190,80,.2)' : 'rgba(211,23,47,.28)';
    const icon = /hots|heroes/i.test(it.juego) ? 'fa-bolt' : /cs|counter/i.test(it.juego) ? 'fa-crosshairs' : it.marca === 'pathwatch' ? 'fa-fire' : 'fa-shield-halved';
    return `<article class="guild" style="--gc:${col}"><div class="hd">${img ? `<div class="crest"><img src="${esc(img)}" alt="Escudo de ${esc(it.titulo)}"></div>` : `<div class="crest gen-crest"><i class="fa-solid ${icon}"></i></div>`}
      <div><h3>${esc(it.titulo)}</h3><span class="badge">${esc(it.juego || 'Juego')}</span> ${it.reclutando ? '<span class="badge ok"><i class="fa-solid fa-user-plus"></i>Reclutando</span>' : ''}</div></div>
      <p style="margin:0;color:var(--mute)">${esc(it.resumen)}</p>
      ${it.progreso ? (() => { const pc = progPct(it.progreso); return `<div class="prog"><span><b>Progreso</b><span>${esc(it.progreso)}</span></span>${pc != null ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}</div>`; })() : ''}
      ${Array.isArray(it.rosterFull) && it.rosterFull.length ? `<span class="sync"><i class="fa-solid fa-rotate"></i> Roster sincronizado ${esc(rel(new Date(it.rosterTs || Date.now()).toISOString().slice(0, 10)).toLowerCase())} · ${it.rosterFull.length} miembros</span>` : ''}
      <dl><dt>Reino o servidor</dt><dd>${esc(it.servidor || 'Por definir')}</dd><dt>Horario</dt><dd>${esc(it.horario || 'Por definir')}</dd>${it.miembros ? `<dt>Miembros</dt><dd>${esc(it.miembros)}</dd>` : ''}${it.roles ? `<dt>Buscamos</dt><dd>${esc(it.roles)}</dd>` : ''}</dl>
      ${parseRoster(it.roster).length ? `<div class="roster">${parseRoster(it.roster).slice(0, 3).map((r) => `<div><span class="av" style="background:${avColor(r[0])}">${esc(r[0].slice(0, 1).toUpperCase())}</span><span>${esc(r[0])} <small>${esc(r[1] || '')}</small></span><small>${esc(r[2] || '')}</small></div>`).join('')}</div>` : ''}
      <div class="foot" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">${it.reclutando ? `<button class="btn sm red" data-apply="${esc(it.id)}"><i class="fa-solid fa-scroll"></i>Postular</button>` : ''}${link ? `<a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-solid fa-door-open"></i>Unirme</a>` : ''}<button class="btn sm ghost" data-open="${esc(it.id)}">Ver más</button></div></article>`;
  }

  function renderSite() {
    const s = site();
    $('heroKicker').textContent = s.heroKicker || '';
    $('heroTitle').innerHTML = `${esc(s.heroTitulo || 'Comunidad')} <em>${esc(s.heroDestacado || 'Wargames')}</em>`;
    $('heroSub').textContent = s.heroSub || '';
    $('serieSub').textContent = s.serieSub || '';
    $('pwText').textContent = s.pathwatch || '';
    $('footAbout').textContent = s.sobre || '';
    const av = $('aviso'); av.textContent = s.aviso || ''; av.classList.toggle('hide', !s.aviso);
    const dc = safeLink(s.discord); const dcb = $('discordCta'); dcb.classList.toggle('hide', !dc); if (dc) dcb.href = dc;
    const games = String(s.juegos || '').split(',').map((x) => x.trim()).filter(Boolean);
    $('gamesRow').innerHTML = [...games, ...games, ...games, ...games].map((g) => `<span>${esc(g)}</span>`).join('');
    $('social').innerHTML = [['youtube', 'fa-youtube', 'YouTube'], ['discord', 'fa-discord', 'Discord'], ['twitch', 'fa-twitch', 'Twitch']].filter(([k]) => safeLink(s[k])).map(([k, ic, n]) => `<a href="${esc(safeLink(s[k]))}" target="_blank" rel="noopener" aria-label="${n}"><i class="fa-brands ${ic}"></i></a>`).join('');

    const n = (t) => pub(t).length;
    $('stats').innerHTML = S.loaded ? [['addon', 'Addons'], ['weakaura', 'WeakAuras'], ['guia', 'Videoguías'], ['episodio', 'Episodios'], ['grupo', 'Grupos']].map(([t, l]) => `<div><b>${n(t)}</b><span>${l}</span></div>`).join('') : '';

    chips('addonChips', 'addon', uniq(pub('addon').map((i) => i.version)), 'Todas');
    const ad = filtered('addon', 'version', 'Todas');
    $('addonGrid').innerHTML = ad.length ? ad.map(cardAddon).join('') : empty('Todavía no hay addons publicados con este filtro.');

    chips('waChips', 'weakaura', uniq(pub('weakaura').map((i) => i.version)), 'Todas');
    const wa = filtered('weakaura', 'version', 'Todas');
    $('waGrid').innerHTML = wa.length ? wa.map(cardWA).join('') : empty('Todavía no hay WeakAuras publicadas con este filtro.');

    chips('guiaChips', 'guia', uniq(pub('guia').map((i) => i.categoria)), 'Todas');
    const gu = filtered('guia', 'categoria', 'Todas');
    $('guiaGrid').innerHTML = gu.length ? gu.map((i) => cardVideo(i)).join('') : empty('Todavía no hay videoguías publicadas.');

    const eps = pub('episodio').sort((a, b) => (a.temporada || 1) - (b.temporada || 1) || (a.episodio || 0) - (b.episodio || 0));
    const top = eps.find((e) => e.destacado) || eps[eps.length - 1];
    $('serieTop').innerHTML = top ? `<div class="serie-top"><div class="big" data-open="${esc(top.id)}">${cover(top, { title: false })}<div style="position:absolute;inset:0;display:grid;place-items:center;font-size:64px;color:#fff;text-shadow:0 4px 30px #000"><i class="fa-solid fa-circle-play"></i></div></div>
      <div><span class="epnum">${esc(epLabel(top))} · ${top.destacado ? 'Episodio destacado' : 'Último episodio'}</span><h3>${esc(top.titulo)}</h3><p style="color:var(--mute)">${esc(top.resumen)}</p><button class="btn pri" data-open="${esc(top.id)}"><i class="fa-solid fa-play"></i>Ver episodio</button></div></div>` : '';
    $('rail').innerHTML = eps.length ? eps.map((e) => cardVideo(e, epLabel(e))).join('') : empty('Todavía no hay episodios publicados.');

    chips('grupoChips', 'grupo', uniq(pub('grupo').map((i) => i.juego)), 'Todos');
    const gr = pub('grupo').filter((i) => S.f.grupo === 'Todos' || i.juego === S.f.grupo);
    $('guildGrid').innerHTML = gr.length ? gr.map(cardGuild).join('') : empty('Todavía no hay hermandades ni equipos publicados.');

    const pw = S.items.filter((i) => i.marca === 'pathwatch' && i.estado === 'publicado').sort(byDate).slice(0, 4);
    $('pwGrid').innerHTML = pw.map((i) => `<article class="card"><div class="cover" data-open="${esc(i.id)}">${cover(i)}</div><div class="body"><div class="meta"><span class="badge ember">${esc((TIPOS[i.tipo] || {}).s || '')}</span></div><h3 data-open="${esc(i.id)}">${esc(i.titulo)}</h3><p>${esc(i.resumen)}</p></div></article>`).join('');

    renderV2(s); renderV4(s); renderGames();
    const posts = pub('post');
    const f = posts[0];
    $('blogBox').innerHTML = f ? `<div class="blog"><article class="card feat"><div class="cover" data-open="${esc(f.id)}">${cover(f, { title: true })}</div><div class="body"><div class="meta">${badgeC(f)}<span>${rel(f.fecha)}</span></div><h3 data-open="${esc(f.id)}">${esc(f.titulo)}</h3><p>${esc(f.resumen)}</p><div class="foot"><button class="btn sm pri" data-open="${esc(f.id)}">Leer artículo</button></div></div></article>
      <div class="list">${posts.slice(1, 6).map((p) => `<div class="post-row" data-open="${esc(p.id)}"><div class="cover">${cover(p)}</div><div class="tx"><div class="meta">${badgeC(p)}<span>${rel(p.fecha)}</span></div><h4>${esc(p.titulo)}</h4><p>${esc(p.resumen)}</p></div></div>`).join('')}</div></div>` : empty('Todavía no hay artículos publicados.');
  }

  /* ---------- Secciones v2 ---------- */
  function evCard(e, hero) {
    const p = evParts(e) || { d: '?', mes: '', dia: '', hora: '' }; const ts = evTs(e); const soon = ts - Date.now() < 48 * 3600e3;
    if (hero) return `<button class="next" data-open="${esc(e.id)}"><div class="ev-date"><b>${p.d}</b><span>${esc(p.mes)}</span></div><div><small><i class="fa-solid fa-hourglass-half"></i> Próximo evento</small><b>${esc(e.titulo)}</b><span class="cd" data-cd="${ts}">${esc(countdown(ts))}</span></div></button>`;
    return `<article class="event ${soon ? 'soon' : ''}" data-open="${esc(e.id)}"><div class="ev-date"><b>${p.d}</b><span>${esc(p.mes)}</span></div>
      <div><h3>${esc(e.titulo)}</h3><div class="meta"><span><i class="fa-regular fa-clock"></i> ${esc(p.dia)} ${esc(p.hora)} (Perú)</span>${e.juego ? `<span class="badge">${esc(e.juego)}</span>` : ''}${e.lugar ? `<span><i class="fa-solid fa-location-dot"></i> ${esc(e.lugar)}</span>` : ''}</div>${e.resumen ? `<p style="margin:6px 0 0;color:var(--mute)">${esc(e.resumen)}</p>` : ''}</div>
      <div class="cdchip"><small>Faltan</small><span data-cd="${ts}">${esc(countdown(ts))}</span><small><i class="fa-solid fa-user-check"></i> ${signCount(e.id)} apuntados</small></div></article>`;
  }
  const avatar = (m, cls) => { const img = safeImg(m.imagen); return img ? `<img src="${esc(img)}" alt="">` : esc(String(m.titulo || '?').slice(0, 1).toUpperCase()); };
  function renderV2(s) {
    // Cinta de noticias
    const tk = String(s.ticker || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((t) => `<span>${esc(t)}</span>`);
    const nx = upcoming()[0];
    if (nx) tk.push(`<button data-open="${esc(nx.id)}">Próximo evento: ${esc(nx.titulo)}</button>`);
    pub('post').slice(0, 3).forEach((p) => tk.push(`<button data-open="${esc(p.id)}">${esc(p.titulo)}</button>`));
    $('ticker').classList.toggle('hide', !tk.length);
    $('tickerRow').innerHTML = tk.length ? tk.concat(tk, tk.length < 4 ? tk.concat(tk) : []).join('') : '';
    // Próximo evento en el hero
    $('nextEvent').innerHTML = nx ? evCard(nx, true) : '';
    // Divisiones
    const grupos = pub('grupo');
    const wow = grupos.filter((g) => /warcraft|wow/i.test(g.juego || '') && g.marca !== 'pathwatch');
    const esp = grupos.filter((g) => !/warcraft|wow/i.test(g.juego || '') && g.marca !== 'pathwatch');
    const pwg = S.items.filter((g) => g.marca === 'pathwatch' && g.estado === 'publicado');
    const crest = wow.map((g) => safeImg(g.imagen)).find(Boolean);
    const cnt = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    $('divGrid').innerHTML = [
      { h: 'World of Warcraft', t: s.divWow, sec: 'hermandades', c: '#ff4560', g: 'rgba(211,23,47,.35)', art: crest ? `<div class="art plate"><img src="${esc(crest)}" alt=""></div>` : '<div class="art"><i class="fa-solid fa-shield-halved"></i></div>', n: cnt(wow.length, 'hermandad', 'hermandades') },
      { h: 'Esports', t: s.divEsports, sec: 'pathwatch', c: '#5cc8ff', g: 'rgba(92,200,255,.28)', art: '<div class="art"><i class="fa-solid fa-crosshairs"></i></div>', n: cnt(esp.length, 'equipo', 'equipos') },
      { h: 'Pathwatch', t: s.divPw, sec: 'pathwatch', c: '#ff8a2a', g: 'rgba(255,122,26,.35)', art: '<div class="art"><img src="img/pathwatch.webp" alt=""></div>', n: cnt(pwg.length, 'publicación', 'publicaciones') }
    ].map((d) => `<a class="div" href="#${d.sec}" style="--dc:${d.c};--dg:${d.g}">${d.art}<h3>${esc(d.h)}</h3><p>${esc(d.t || '')}</p><span class="go"><span>${esc(d.n)}</span><i class="fa-solid fa-arrow-right"></i></span></a>`).join('');
    // Eventos
    const evs = upcoming();
    $('eventList').innerHTML = evs.length ? evs.slice(0, 8).map((e) => evCard(e)).join('') : empty('No hay eventos programados por ahora.');
    // Pathwatch
    const icons = ['fa-trophy', 'fa-clapperboard', 'fa-users', 'fa-tower-broadcast', 'fa-chess-knight', 'fa-fire'];
    $('pwPillars').innerHTML = String(s.pwPilares || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6).map((x, i) => `<div class="pillar"><i class="fa-solid ${icons[i % icons.length]}"></i><b>${esc(x)}</b></div>`).join('');
    const pj = safeLink(s.pwEnlace); $('pwJoin').classList.toggle('hide', !pj); if (pj) $('pwJoin').href = pj;
    // Salón de la Fama
    const fame = pub('miembro').sort((a, b) => (+b.puntos || 0) - (+a.puntos || 0));
    const top = fame.slice(0, 3); const order3 = top.length === 3 ? [top[1], top[0], top[2]] : top;
    const pc = (m) => ['p1', 'p2', 'p3'][top.indexOf(m)];
    $('fame').innerHTML = fame.length ? `<div class="podium">${order3.map((m) => `<div class="pod ${pc(m)}" data-open="${esc(m.id)}"><div class="crown"><i class="fa-solid fa-crown"></i></div><div class="av" style="background:${avColor(m.titulo)}">${avatar(m)}</div><b>${esc(m.titulo)}</b><small>${esc(m.rango || '')}</small><div class="lb-pts">${m.puntos ? esc(Number(m.puntos).toLocaleString('es-PE')) + ' pts' : ''}</div></div>`).join('')}</div>
      <div class="lb">${fame.slice(3, 12).map((m, i) => `<div class="lb-row" data-open="${esc(m.id)}"><span class="n">${i + 4}</span><span class="av" style="background:${avColor(m.titulo)}">${avatar(m)}</span><span><b>${esc(m.titulo)}</b><small>${esc([m.rango, m.clase].filter(Boolean).join(' · '))}</small></span><span class="lb-pts">${m.puntos ? esc(Number(m.puntos).toLocaleString('es-PE')) : ''}</span></div>`).join('')}</div>` : empty('Aún no hay miembros en el Salón de la Fama.');
    const jd = safeLink(s.discord); $('joinDiscord').classList.toggle('hide', !jd); if (jd) $('joinDiscord').href = jd;
  }

  /* ---------- Detalle ---------- */
  function openItem(id) {
    const it = S.items.find((i) => i.id === id); if (!it) return;
    if (it.tipo === 'grupo') return openGuild(it);
    if (it.tipo === 'juego') return openGame(it);
    const t = TIPOS[it.tipo] || TIPOS.post; const yt = ytId(it.enlace); const link = safeLink(it.enlace);
    let heroHtml = cover(it, { title: false });
    if (B.embeds && yt && (it.tipo === 'guia' || it.tipo === 'episodio')) heroHtml = `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(it.titulo)}" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    let acts = '';
    if (it.tipo === 'addon') acts = link ? `<a class="btn pri" href="${esc(link)}" target="_blank" rel="noopener" data-dl="${esc(it.id)}"><i class="fa-solid fa-download"></i>Descargar addon</a>` : '<span class="badge">El enlace de descarga aún no está disponible</span>';
    if ((it.tipo === 'guia' || it.tipo === 'episodio') && link) acts = `<a class="btn red" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-brands fa-youtube"></i>Ver en YouTube</a>`;
    if (it.tipo === 'grupo' && link) acts = `<a class="btn red" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-solid fa-door-open"></i>Unirme</a>`;
    const wa = it.tipo === 'weakaura' && it.wa ? `<h3 style="font-size:20px;margin-top:18px">Código para importar</h3><div class="wa-box">${esc(it.wa)}</div><div style="margin-top:10px"><button class="btn pri" data-copy="${esc(it.id)}" data-dl="${esc(it.id)}"><i class="fa-regular fa-copy"></i>Copiar WeakAura</button></div>` : '';
    const sub = it.tipo === 'episodio' ? `<span class="epnum">${esc(epLabel(it))}</span>` : '';
    const ros = parseRoster(it.roster);
    let grp = it.tipo === 'grupo' ? `<p><b>Juego:</b> ${esc(it.juego || '—')} · <b>Reino o servidor:</b> ${esc(it.servidor || 'Por definir')} · <b>Horario:</b> ${esc(it.horario || 'Por definir')}${it.progreso ? ` · <b>Progreso:</b> ${esc(it.progreso)}` : ''}${it.miembros ? ` · <b>Miembros:</b> ${esc(it.miembros)}` : ''}${it.roles ? ` · <b>Buscamos:</b> ${esc(it.roles)}` : ''}</p>${ros.length ? `<h3 style="font-size:20px">Roster destacado</h3><table class="rtable"><thead><tr><th>Nombre</th><th>Clase</th><th>Rol</th></tr></thead><tbody>${ros.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1] || '')}</td><td>${esc(r[2] || '')}</td></tr>`).join('')}</tbody></table>` : ''}` : '';
    if (it.tipo === 'grupo') grp += rosterSection(it);
    if (it.tipo === 'evento') { const p = evParts(it); grp = `<p><b>Cuándo:</b> ${p ? `${esc(p.dia)} ${p.d} ${esc(p.mes)} ${p.anio}, ${esc(p.hora)} (hora de Perú)` : 'Por definir'}${it.juego ? ` · <b>Juego:</b> ${esc(it.juego)}` : ''}${it.lugar ? ` · <b>Dónde:</b> ${esc(it.lugar)}` : ''}</p><p class="cdchip" style="display:inline-block"><small>Faltan</small><span data-cd="${evTs(it)}">${esc(countdown(evTs(it)))}</span></p>`; if (link) acts = `<a class="btn red" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>Ir al evento</a>`; }
    if (it.tipo === 'miembro') grp = `<p>${[it.rango, it.clase].filter(Boolean).map(esc).join(' · ')}${it.puntos ? ` · <b>${esc(Number(it.puntos).toLocaleString('es-PE'))} puntos</b>` : ''}</p>${it.logro ? `<p><i class="fa-solid fa-medal" style="color:#e8c15a"></i> ${esc(it.logro)}</p>` : ''}`;
    if (it.tipo === 'post' && it.deLauncher && safeLink(it.verEn)) acts = `<a class="btn" href="${esc(safeLink(it.verEn))}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>Ver la noticia en ${esc(it.origen)}</a>`;
    modal(`<div class="mhero">${heroHtml}</div><div class="mbody">${sub}<div class="meta" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="badge red">${esc(t.s)}</span>${badgeV(it)}${badgeC(it)}<span style="color:var(--dim);font-size:14px">${fdate(it.fecha)}</span></div>
      <h2>${esc(it.titulo)}</h2><p style="color:var(--mute);font-size:18px">${esc(it.resumen)}</p>${grp}<div class="prose">${md(it.cuerpo)}</div>${wa}<div style="display:flex;gap:10px;flex-wrap:wrap;margin:18px 0">${acts}</div>${extraDetail(it)}</div>`);
    S.modalId = id;
    const rq = $('rosQ'), rb = $('rosBody'); if (rb) { rb.innerHTML = rosterRows(it, ''); rq.addEventListener('input', () => { rb.innerHTML = rosterRows(it, rq.value); }); }
    onModalClose = () => { S.modalId = null; if (location.hash === '#ver-' + id) history.replaceState(null, '', '#' + t.sec); };
  }

  /* ---------- Autenticación ---------- */
  function renderAuth() {
    const me = S.me;
    $('authLbl').textContent = me ? me.name : (B.canLogin ? 'Ingresar' : 'Invitado');
    $('panelBtn').classList.toggle('hide', !(me && me.isAdmin));
    const demo = $('demo');
    if (B.kind === 'local') { demo.classList.remove('hide'); demo.textContent = 'Modo demo: los cambios se guardan solo en este navegador. Conecta Supabase en js/config.js para tener usuarios reales.'; }
    renderGate();
  }
  function openAuth(mode) {
    const me = S.me;
    if (B.kind === 'claude') { modal(`<div class="mbody"><h3 style="font-size:24px">Tu cuenta</h3><p>${me ? `Estás dentro como <b>${esc(me.name)}</b> con tu cuenta de Claude.${me.isAdmin ? ' Puedes usar el Panel de control.' : ''}` : 'Abre esta página con tu cuenta de Claude para participar.'}</p><p class="note">Cuando publiques la web con Supabase, aquí aparecerá el registro de usuarios con correo y contraseña.</p>${me ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-myprof><i class="fa-solid fa-id-card"></i>Editar mi perfil</button><button class="btn" data-prof="${esc(me.id)}">Ver mi perfil</button></div>` : ''}</div>`, 'sm'); return; }
    if (me) {
      const m = modal(`<div class="mbody"><h3 style="font-size:24px">Hola, ${esc(me.name)}</h3><p>${me.isAdmin ? 'Tienes permisos de administrador.' : 'Eres miembro de la comunidad.'}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-myprof><i class="fa-solid fa-id-card"></i>Editar nombre y personajes</button><button class="btn" data-prof="${esc(me.id)}">Ver mi perfil</button><button class="btn ghost" id="outB"><i class="fa-solid fa-right-from-bracket"></i>Cerrar sesión</button></div></div>`, 'sm');
      m.querySelector('#outB').onclick = async () => { await B.signOut(); closeModal(); toast('Sesión cerrada'); };
      return;
    }
    const reg = mode === 'reg'; const demo = B.kind === 'local';
    const m = modal(`<div class="mbody"><h3 style="font-size:26px">${reg ? 'Crear cuenta' : 'Ingresar'}</h3>
      ${demo ? '<p class="note">Modo demo: solo escribe un nombre para probar.</p>' : ''}
      <form id="authF">${reg || demo ? '<div class="field"><label for="aN">Nombre de jugador</label><input id="aN" required maxlength="32" autocomplete="nickname"></div>' : ''}
      ${demo ? '' : '<div class="field"><label for="aE">Correo</label><input id="aE" type="email" required autocomplete="email"></div><div class="field"><label for="aP">Contraseña</label><input id="aP" type="password" required minlength="8" autocomplete="' + (reg ? 'new-password' : 'current-password') + '"><small>Mínimo 8 caracteres.</small></div>'}
      <p class="err" id="aErr"></p><button class="btn pri" style="width:100%">${reg ? 'Crear cuenta' : 'Entrar'}</button></form>
      ${B.canDiscord ? `<div class="or-sep"><span>o</span></div><button type="button" class="btn discord" id="aDc" style="width:100%"><i class="fa-brands fa-discord"></i>${reg ? 'Crear cuenta con Discord' : 'Ingresar con Discord'}</button>` : ''}
      ${demo ? '' : `<p style="text-align:center;margin-top:14px"><a href="#" id="aSw">${reg ? '¿Ya tienes cuenta? Ingresa' : '¿Nuevo aquí? Crea tu cuenta'}</a></p>`}</div>`, 'sm');
    const sw = m.querySelector('#aSw'); if (sw) sw.onclick = (e) => { e.preventDefault(); openAuth(reg ? 'in' : 'reg'); };
    const dc = m.querySelector('#aDc'); if (dc) dc.onclick = async () => { dc.disabled = true; try { await B.signInDiscord(); } catch (x) { dc.disabled = false; m.querySelector('#aErr').textContent = x.message || 'No se pudo abrir Discord.'; } };
    m.querySelector('#authF').onsubmit = async (e) => {
      e.preventDefault(); const err = m.querySelector('#aErr'); err.textContent = '';
      const name = m.querySelector('#aN')?.value.trim(); const email = m.querySelector('#aE')?.value.trim(); const pass = m.querySelector('#aP')?.value;
      try {
        if (reg) { const r = await B.signUp(email, pass, name); if (r === 'confirmar') { m.querySelector('.mbody').innerHTML = '<h3 style="font-size:24px">Revisa tu correo</h3><p>Te enviamos un enlace para confirmar tu cuenta. Después vuelve e ingresa.</p>'; return; } }
        else await B.signIn(email, pass, name);
        closeModal(); toast('¡Bienvenido a la comunidad!');
      } catch (x) { err.textContent = /Invalid login/i.test(x.message) ? 'Correo o contraseña incorrectos.' : (x.message || 'No se pudo completar.'); }
    };
  }

  /* ---------- La Taberna (chat) ---------- */
  const avColor = (id) => { let h = 0; for (const c of String(id)) h = (h * 33 + c.charCodeAt(0)) % 360; return `hsl(${h} 55% 38%)`; };
  const nameOf = (m) => (S.perfiles && S.perfiles[m.uid] && S.perfiles[m.uid].personaje) || m.nombre || S.names[m.uid] || 'Alguien';
  function renderChans() { $('chans').innerHTML = CANALES.map(([k, n]) => `<button class="chip ${k === S.canal ? 'on' : ''}" data-canal="${k}"># ${n}</button>`).join('') + `<button class="chip ${S.canal === 'p2p' ? 'on' : ''}" data-canal="p2p"><i class="fa-solid fa-link"></i> Sala P2P</button>`; }

  /* ---------- Sala privada P2P (WebRTC directo entre navegadores, vía PeerJS) ---------- */
  const P2P = { peer: null, conns: [], host: false, code: '', msgs: [], status: '', uid: 'p' + Math.random().toString(36).slice(2, 9) };
  const p2pName = () => (S.me && S.me.name) || 'Invitado';
  function p2pLoad() { return window.Peer ? Promise.resolve() : new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; sc.onload = ok; sc.onerror = () => ko(new Error('No se pudo cargar PeerJS')); document.head.appendChild(sc); }); }
  function p2pAdd(m) { P2P.msgs = P2P.msgs.concat(Object.assign({ id: 'x' + Math.random().toString(36).slice(2), ts: Date.now() }, m)).slice(-200); if (S.canal === 'p2p') renderMsgs(); }
  function p2pSet(st) { P2P.status = st; if (S.canal === 'p2p') renderMsgs(); }
  function p2pWire(conn) {
    conn.on('open', () => { P2P.conns.push(conn); p2pSet(P2P.host ? `Sala abierta · ${P2P.conns.length + 1} conectados` : 'Conectado a la sala'); if (!P2P.host) conn.send({ sys: true, nombre: p2pName(), texto: `${p2pName()} entró a la sala` }); if (!P2P.host) p2pAdd({ sys: true, texto: 'Conectado. Los mensajes van directo entre navegadores y no se guardan.' }); });
    conn.on('data', (d) => {
      if (!d || typeof d.texto !== 'string') return;
      p2pAdd({ uid: String(d.uid || ''), nombre: String(d.nombre || 'Jugador').slice(0, 32), texto: d.texto.slice(0, 500), sys: !!d.sys });
      if (P2P.host) P2P.conns.forEach((c) => { if (c !== conn && c.open) c.send(d); });
    });
    conn.on('close', () => { P2P.conns = P2P.conns.filter((c) => c !== conn); p2pSet(P2P.host ? `Sala abierta · ${P2P.conns.length + 1} conectados` : 'La sala se cerró'); });
  }
  function p2pLeave() { try { P2P.peer && P2P.peer.destroy(); } catch (e) {} P2P.peer = null; P2P.conns = []; P2P.code = ''; P2P.host = false; }
  async function p2pStart(join) {
    try {
      p2pSet('Conectando…'); await p2pLoad(); p2pLeave();
      if (join) {
        const code = join.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); if (!code) return p2pSet('Escribe el código de la sala');
        P2P.code = code; P2P.peer = new window.Peer();
        P2P.peer.on('open', () => p2pWire(P2P.peer.connect('wargames-' + code, { reliable: true })));
      } else {
        const code = Math.random().toString(36).slice(2, 8).toUpperCase();
        P2P.code = code; P2P.host = true; P2P.peer = new window.Peer('wargames-' + code);
        P2P.peer.on('open', () => { p2pSet('Sala abierta · comparte el código'); p2pAdd({ sys: true, texto: `Sala ${code} creada. Comparte el código con tus amigos.` }); });
        P2P.peer.on('connection', p2pWire);
      }
      P2P.peer.on('error', (e) => p2pSet(e && e.type === 'peer-unavailable' ? 'No existe una sala con ese código' : 'Error de conexión P2P'));
    } catch (x) { p2pSet(x.message || 'No se pudo conectar'); }
  }
  function p2pPanel() {
    if (B.kind === 'claude') return `<div class="p2p"><h4><i class="fa-solid fa-link"></i> Sala privada P2P</h4><p>Conecta navegadores directamente, sin servidor que guarde los mensajes. Funciona en tu web publicada; dentro de Claude el navegador no permite conexiones directas.</p></div>`;
    return `<div class="p2p"><h4><i class="fa-solid fa-link"></i> Sala privada P2P</h4><p>Mensajes directos de navegador a navegador. No se guardan: al cerrar, desaparecen.</p>
      ${P2P.code ? `<div class="row" style="align-items:center"><span class="code">${esc(P2P.code)}</span><button class="btn sm" data-p2pcopy>Copiar código</button><button class="btn sm ghost" data-p2pleave>Salir</button></div>` : `<div class="row"><button class="btn sm pri" data-p2pnew><i class="fa-solid fa-plus"></i>Crear sala</button></div><div class="row"><input id="p2pCode" maxlength="8" placeholder="Código" aria-label="Código de la sala"><button class="btn sm ice" data-p2pjoin>Unirme</button></div>`}
      ${P2P.status ? `<p><b>${esc(P2P.status)}</b></p>` : ''}</div>`;
  }
  function subscribeChat() {
    if (S.canal === 'p2p') return renderMsgs();
    if (S.chatOff) S.chatOff();
    S.msgs = []; renderMsgs();
    S.chatOff = B.watchChat(S.canal, async (list) => {
      S.msgs = list || [];
      const missing = uniq(S.msgs.filter((m) => !m.nombre && !S.names[m.uid]).map((m) => m.uid));
      if (missing.length) Object.assign(S.names, await B.names(missing));
      renderMsgs();
    }, () => { $('msgs').innerHTML = '<div class="empty">El chat no está disponible en este momento.</div>'; });
    B.setPresence({ canal: S.canal, escribiendo: false });
  }
  function renderMsgs() {
    const box = $('msgs'); const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    const me = S.me; const admin = me && me.isAdmin;
    if (S.canal === 'p2p') {
      const focused = document.activeElement && document.activeElement.id === 'p2pCode' ? $('p2pCode').value : null;
      box.innerHTML = p2pPanel() + P2P.msgs.map((m) => `<div class="msg ${m.sys ? 'sys' : ''} ${m.uid === P2P.uid ? 'mine' : ''}"><div class="av" style="background:${m.sys ? '#2a3140' : avColor(m.uid)}">${m.sys ? '<i class="fa-solid fa-link"></i>' : esc(String(m.nombre || '?').slice(0, 1).toUpperCase())}</div><div>${m.sys ? '' : `<div class="nm">${esc(m.nombre)}<small>${hhmm(m.ts)}</small></div>`}<div class="tx">${esc(m.texto)}</div></div></div>`).join('');
      if (focused !== null) { const i = $('p2pCode'); if (i) { i.value = focused; i.focus(); } }
      box.scrollTop = box.scrollHeight; renderGate(); return;
    }
    box.innerHTML = S.msgs.length ? S.msgs.map((m) => `<div class="msg ${me && m.uid === me.id ? 'mine' : ''}"><div class="av" style="background:${avColor(m.uid)}">${esc(nameOf(m).slice(0, 1).toUpperCase())}</div><div><div class="nm"><button class="who-btn plain" data-prof="${esc(m.uid)}">${esc(nameOf(m))}</button><small>${hhmm(m.ts)}</small>${admin || (me && m.uid === me.id) ? `<button class="del" data-del="${esc(m.id)}" aria-label="Borrar mensaje"><i class="fa-solid fa-trash-can"></i></button>` : ''}</div><div class="tx">${esc(m.texto)}</div></div></div>`).join('')
      : `<div class="empty">Nadie ha escrito en # ${esc((CANALES.find((c) => c[0] === S.canal) || [])[1])} todavía. ¡Rompe el hielo!</div>`;
    if (atBottom || box.dataset.first !== S.canal) { box.scrollTop = box.scrollHeight; box.dataset.first = S.canal; }
    renderModList();
  }
  function renderPeers() {
    const n = S.peers.length; const on = $('onlineN'); on.textContent = n; on.classList.toggle('hide', !n);
    $('who').innerHTML = n ? `<span class="dot"></span> ${n} ${n === 1 ? 'persona conectada' : 'personas conectadas'}` : '<span class="dot" style="background:var(--dim)"></span> Conectando…';
    const typing = S.peers.filter((p) => p.escribiendo && !p.isMe && p.canal === S.canal);
    if (typeof updCounts === 'function') updCounts();
    $('typing').textContent = typing.length ? (typing.length === 1 ? `${S.names[typing[0].id] || typing[0].name || 'Alguien'} está escribiendo…` : 'Varias personas están escribiendo…') : '';
  }
  function renderGate() {
    const me = S.me; const form = $('chatForm'), gate = $('chatGate');
    let msg = '';
    if (S.canal === 'p2p') msg = B.kind === 'claude' ? 'La sala P2P está disponible en tu web publicada.' : (P2P.conns.length ? '' : 'Crea una sala o únete con un código para escribir.');
    else if (B.kind === 'claude' && !B.ready()) msg = 'El chat necesita la base de datos de la página, que no está disponible en esta vista.';
    else if (!me) msg = B.canLogin ? '<button class="btn pri" data-auth>Ingresa para escribir</button>' : 'Abre la página con tu cuenta para escribir.';
    else if (!me.canChat) msg = 'Tu acceso a esta página es solo de lectura. Pide al dueño acceso de colaborador para escribir.';
    form.classList.toggle('hide', !!msg); gate.classList.toggle('hide', !msg); gate.innerHTML = msg;
  }
  function openChat() { S.chatOpen = true; $('chat').classList.add('open'); if (!S.chatOff) subscribeChat(); renderChans(); renderGate(); setTimeout(() => $('chatIn').focus(), 200); }
  function closeChat() { S.chatOpen = false; $('chat').classList.remove('open'); if (location.hash === '#chat') history.replaceState(null, '', '#inicio'); }
  let typingT;
  $('chatIn').addEventListener('input', (e) => { S.chatDraft = e.target.value; B.setPresence({ canal: S.canal, escribiendo: true }); clearTimeout(typingT); typingT = setTimeout(() => B.setPresence({ canal: S.canal, escribiendo: false }), 2500); });
  $('chatIn').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('chatForm').requestSubmit(); } });
  $('chatForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const t = $('chatIn').value.trim(); if (!t) return;
    $('chatIn').value = ''; S.chatDraft = '';
    if (S.canal === 'p2p') { const d = { uid: P2P.uid, nombre: p2pName(), texto: t.slice(0, 500) }; P2P.conns.forEach((c) => c.open && c.send(d)); p2pAdd(d); return; }
    try { await B.send(S.canal, t.slice(0, 500)); B.setPresence({ canal: S.canal, escribiendo: false }); }
    catch (x) { $('chatIn').value = t; toast(x.message && x.message.length < 120 ? x.message : 'No se pudo enviar el mensaje'); }
  });

  /* ---------- Panel de control ---------- */
  const FIELDS = {
    base: [['titulo', 'Título', 'text', true], ['resumen', 'Resumen corto', 'text']],
    addon: [['version', 'Versión del juego', 'version'], ['vers', 'Versión del addon', 'text', false, 'Ej.: v1.2'], ['categoria', 'Categoría', 'text', false, 'Ej.: Banda, Interfaz, PvP'], ['enlace', 'Enlace de descarga', 'url', false, 'Pega un enlace https (GitHub, Google Drive, Mega, CurseForge…)'], ['cambios', 'Historial de versiones', 'area', false, 'Una versión por línea, la más nueva arriba: v1.1 | 2026-12-20 | Qué cambió. Sale el aviso Actualizado por 14 días.'], ['cuerpo', 'Descripción e instrucciones', 'md']],
    weakaura: [['version', 'Versión del juego', 'version'], ['categoria', 'Clase o rol', 'text', false, 'Ej.: Mago, Sanador, Banda'], ['wa', 'Código de importación', 'code', false, 'El texto que empieza con !WA:'], ['cambios', 'Historial de versiones', 'area', false, 'Una versión por línea, la más nueva arriba: v1.1 | 2026-12-20 | Qué cambió'], ['cuerpo', 'Descripción', 'md']],
    guia: [['version', 'Versión del juego', 'version'], ['categoria', 'Categoría', 'text', false, 'Ej.: Clases, Mazmorras, HotS'], ['enlace', 'Enlace de YouTube', 'url'], ['duracion', 'Duración', 'text', false, 'Ej.: 12:45'], ['cuerpo', 'Notas de la guía', 'md']],
    episodio: [['temporada', 'Temporada', 'number'], ['episodio', 'Episodio', 'number'], ['enlace', 'Enlace de YouTube', 'url'], ['duracion', 'Duración', 'text', false, 'Ej.: 18:30'], ['cuerpo', 'Notas del episodio', 'md']],
    grupo: [['juego', 'Juego', 'text', false, 'Ej.: World of Warcraft, Heroes of the Storm, CS2'], ['servidor', 'Reino o servidor', 'text'], ['horario', 'Horario', 'text', false, 'Ej.: Mié y Vie 21:00 (Perú)'], ['enlace', 'Enlace para unirse', 'url', false, 'Invitación de Discord u otra página'], ['progreso', 'Progreso', 'text', false, 'Ej.: ICC 25H 11/12 (se dibuja una barra si pones números)'], ['miembros', 'Cantidad de miembros', 'number'], ['roles', 'Puestos que buscan', 'text', false, 'Ej.: Tanque, Sanador'], ['rosterFull', 'Roster sincronizado desde el juego', 'rostersync'], ['roster', 'Roster destacado', 'area', false, 'Una persona por línea: Nombre | Clase | Rol'], ['reclutando', 'Está reclutando', 'check'], ['cuerpo', 'Presentación', 'md']],
    evento: [['inicio', 'Fecha y hora (hora de Perú)', 'datetime', true], ['juego', 'Juego', 'text'], ['lugar', 'Dónde', 'text', false, 'Ej.: Discord, reino del servidor'], ['enlace', 'Enlace', 'url', false, 'Opcional: inscripción, Discord o transmisión'], ['cuerpo', 'Detalles', 'md']],
    juego: [['desarrollador', 'Desarrollador', 'text'], ['genero', 'Género', 'text', false, 'Ej.: MOBA, MMORPG'], ['lanzamiento', 'Año de lanzamiento', 'text'], ['plataformas', 'Plataformas', 'text'], ['modelo', 'Precio', 'text', false, 'Ej.: Gratis, De pago'], ['comoJugamos', 'Cómo lo juega la comunidad', 'text', false, 'Ej.: Equipo de la comunidad y torneos internos'], ['color', 'Color de la ficha', 'text', false, 'Código de color, ej.: #38BDF8'], ['icono', 'Ícono', 'text', false, 'Nombre de Font Awesome, ej.: fa-gamepad'], ['orden', 'Orden', 'number', false, 'Los números menores salen primero'], ['enlace', 'Sitio oficial', 'url'], ['cuerpo', 'Más información', 'md']],
    miembro: [['rango', 'Rango o rol', 'text', false, 'Ej.: Líder, Oficial, Tanque principal'], ['clase', 'Clase o especialidad', 'text'], ['puntos', 'Puntos', 'number', false, 'Ordena el Salón de la Fama'], ['logro', 'Logro destacado', 'text']],
    post: [['categoria', 'Categoría', 'text', false, 'Ej.: Anuncios, Eventos, Parches'], ['cuerpo', 'Contenido del artículo', 'md']],
    tail: [['imagen', 'Imagen de portada o avatar', 'image'], ['fecha', 'Fecha', 'date'], ['marca', 'Línea', 'marca'], ['destacado', 'Destacar en la portada', 'check'], ['estado', 'Estado', 'estado']]
  };
  const SITE_FIELDS = [['heroKicker', 'Frase sobre el título', 'text'], ['heroTitulo', 'Título principal', 'text'], ['heroDestacado', 'Palabra destacada en rojo', 'text'], ['heroSub', 'Texto de bienvenida', 'area'], ['aviso', 'Aviso en la parte superior', 'text', 'Déjalo vacío para ocultarlo'], ['juegos', 'Juegos de la franja animada', 'text', 'Separados por comas'], ['serieSub', 'Descripción de La Serie', 'area'], ['pathwatch', 'Texto de Pathwatch', 'area'], ['sobre', 'Texto del pie de página', 'area'], ['youtube', 'Canal de YouTube', 'url'], ['discord', 'Invitación de Discord', 'url'], ['twitch', 'Canal de Twitch', 'url'], ['ticker', 'Cinta de noticias', 'area', 'Una noticia por línea. También se muestran el próximo evento y los últimos artículos.'], ['divWow', 'Texto de la división World of Warcraft', 'area'], ['divEsports', 'Texto de la división Esports', 'area'], ['divPw', 'Texto de la división Pathwatch', 'area'], ['pwPilares', 'Pilares de Pathwatch', 'text', 'Separados por comas. Ej.: Torneos, Contenido, Comunidad'], ['pwEnlace', 'Enlace para unirse a Pathwatch', 'url'], ['discordId', 'ID del servidor de Discord', 'text', 'Para mostrar quién está en línea. Activa el widget en Discord: Ajustes del servidor → Widget.'], ['privacidad', 'Política de privacidad', 'area', 'Texto con formato sencillo (## títulos, - listas). Se muestra en el enlace Privacidad del pie de página.']];

  function fieldHtml(k, label, type, req, hint, v) {
    const id = 'f_' + k; const val = v == null ? '' : v;
    if (type === 'check') return `<label class="check"><input type="checkbox" id="${id}" data-k="${k}" ${val ? 'checked' : ''}>${esc(label)}</label>`;
    let input;
    if (type === 'md') input = `<div class="mdbar">${[['b', '<b>B</b>'], ['i', '<i>I</i>'], ['h', 'H'], ['l', '<i class="fa-solid fa-list-ul"></i>'], ['a', '<i class="fa-solid fa-link"></i>']].map(([c, h]) => `<button type="button" data-md="${c}" aria-label="Formato ${c}">${h}</button>`).join('')}</div><textarea id="${id}" data-k="${k}" rows="8">${esc(val)}</textarea>`;
    else if (type === 'code' || type === 'area') input = `<textarea id="${id}" data-k="${k}" class="${type === 'code' ? 'code' : ''}" rows="${type === 'code' ? 5 : 3}">${esc(val)}</textarea>`;
    else if (type === 'version') input = `<input id="${id}" data-k="${k}" list="verList" value="${esc(val)}"><datalist id="verList"><option value="3.3.5"><option value="Retail"><option value="Classic"><option value="Cataclysm"><option value="Todas"></datalist>`;
    else if (type === 'rostersync') { const n = Array.isArray(v) ? v.length : 0; input = `<div class="upl"><span class="badge ${n ? 'ok' : ''}">${n ? `${n} miembros · ${esc(rel(new Date((S.edit && S.edit.rosterTs) || Date.now()).toISOString().slice(0, 10)))}` : 'Sin sincronizar'}</span><button type="button" class="btn sm pri" data-rosterimp><i class="fa-solid fa-rotate"></i>${n ? 'Actualizar' : 'Importar'} desde el juego</button></div>`; hint = 'Usa el addon WG Roster (/wgroster) y pega el texto.'; }
    else if (type === 'datetime') input = `<input id="${id}" data-k="${k}" type="datetime-local" ${req ? 'required' : ''} value="${esc(val)}">`;
    else if (type === 'estado') input = `<select id="${id}" data-k="${k}"><option value="publicado" ${val === 'publicado' ? 'selected' : ''}>Publicado (visible)</option><option value="borrador" ${val !== 'publicado' ? 'selected' : ''}>Borrador (oculto)</option></select>`;
    else if (type === 'marca') input = `<select id="${id}" data-k="${k}"><option value="wargames">Comunidad Wargames</option><option value="pathwatch" ${val === 'pathwatch' ? 'selected' : ''}>Pathwatch</option></select>`;
    else if (type === 'image') { const img = safeImg(val); input = `<div class="upl">${img ? `<img src="${esc(img)}" alt="">` : ''}<label class="btn sm"><i class="fa-solid fa-upload"></i>Subir imagen<input type="file" accept="image/*" data-upload class="sr"></label><input id="${id}" data-k="${k}" value="${esc(val)}" placeholder="o pega un enlace https" style="flex:1;min-width:180px">${val ? '<button type="button" class="btn sm ghost" data-clearimg>Quitar</button>' : ''}</div>`; hint = hint || 'Si no subes una, se genera una portada automática.'; }
    else input = `<input id="${id}" data-k="${k}" type="${type === 'url' ? 'url' : type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}" ${req ? 'required' : ''} value="${esc(val)}" ${type === 'url' ? 'placeholder="https://"' : ''}>`;
    return `<div class="field"><label for="${id}">${esc(label)}${req ? ' *' : ''}</label>${input}${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
  }

  function adminShell() {
    const me = S.me; const v = $('adminView');
    if (!me || !me.isAdmin) {
      v.innerHTML = `<div class="wrap" style="padding:80px 20px;text-align:center"><h2>Panel de control</h2><p style="color:var(--mute)">${me ? 'Tu cuenta no tiene permisos de administrador.' : 'Solo los administradores pueden entrar aquí.'}</p>${!me && B.canLogin ? '<button class="btn red" data-auth>Ingresar</button>' : ''} <a class="btn" href="#inicio">Volver a la web</a></div>`;
      return;
    }
    const cnt = (t) => S.items.filter((i) => i.tipo === t).length;
    const nav = [['resumen', 'fa-gauge-high', 'Resumen']].concat(Object.entries(TIPOS).map(([k, t]) => [k, t.icon, t.n, cnt(k)]));
    v.innerHTML = `<div class="admin"><aside class="side"><h4>Contenido</h4>${nav.map(([k, ic, n, c]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}"><i class="fa-solid ${ic}"></i>${esc(n)}${c != null ? `<span class="n">${c}</span>` : ''}</button>`).join('')}
      <h4>Sitio</h4><button data-tab="ajustes" class="${S.tab === 'ajustes' ? 'on' : ''}"><i class="fa-solid fa-sliders"></i>Ajustes</button><button data-tab="taberna" class="${S.tab === 'taberna' ? 'on' : ''}"><i class="fa-solid fa-comments"></i>Taberna</button><h4>Comunidad</h4><button data-tab="postulaciones" class="${S.tab === 'postulaciones' ? 'on' : ''}"><i class="fa-solid fa-scroll"></i>Postulaciones<span class="n">${S.postus.filter((x) => x.estado === 'pendiente').length || ''}</span></button><button data-tab="comentarios" class="${S.tab === 'comentarios' ? 'on' : ''}"><i class="fa-solid fa-comment-dots"></i>Comentarios</button><button data-tab="galeria" class="${S.tab === 'galeria' ? 'on' : ''}"><i class="fa-solid fa-images"></i>Galería<span class="n">${S.envios.length || ''}</span></button><button data-tab="integraciones" class="${S.tab === 'integraciones' ? 'on' : ''}"><i class="fa-solid fa-plug"></i>En vivo y Discord</button><h4>Cuentas</h4><button data-tab="usuarios" class="${S.tab === 'usuarios' ? 'on' : ''}"><i class="fa-solid fa-users"></i>Usuarios</button><button data-tab="basedatos" class="${S.tab === 'basedatos' ? 'on' : ''}"><i class="fa-solid fa-database"></i>Base de datos</button><button data-tab="respaldo" class="${S.tab === 'respaldo' ? 'on' : ''}"><i class="fa-solid fa-box-archive"></i>Respaldo</button>
      <button data-go="inicio"><i class="fa-solid fa-arrow-up-right-from-square"></i>Ver la web</button></aside><div class="main" id="amain"></div></div>`;
    renderTab();
  }
  function renderTab() {
    const el = $('amain'); if (!el) return;
    if (S.edit) return renderEditor(el);
    if (S.tab === 'resumen') return renderResumen(el);
    if (S.tab === 'ajustes') return renderAjustes(el);
    if (S.tab === 'taberna') return renderModChat(el);
    if (S.tab === 'respaldo') return renderRespaldo(el);
    if (S.tab === 'usuarios') return renderUsuarios(el);
    if (S.tab === 'postulaciones') return renderPostus(el);
    if (S.tab === 'comentarios') return renderComs(el);
    if (S.tab === 'galeria') return renderGal(el);
    if (S.tab === 'integraciones') return renderIntegr(el);
    if (S.tab === 'basedatos') return renderBaseDatos(el);
    renderList(el, S.tab);
  }
  const where = () => ({ claude: 'la base de datos de esta página de Claude', supabase: 'tu base de datos Supabase', local: 'este navegador (modo demo)' }[B.kind]);
  function renderResumen(el) {
    const drafts = S.items.filter((i) => i.estado !== 'publicado');
    const recent = S.items.filter((i) => !i.deLauncher).sort(byDate).slice(0, 6);
    el.innerHTML = `<div class="ahead"><div><h2>Hola, ${esc(S.me.name)}</h2><p style="color:var(--mute);margin:0">Todo lo que cambies aquí se guarda en ${esc(where())} y aparece en la web al instante.</p></div></div>
      <div class="kpis">${Object.entries(TIPOS).map(([k, t]) => `<button class="kpi" data-tab="${k}" style="text-align:start;cursor:pointer;color:inherit"><i class="fa-solid ${t.icon}"></i><b>${S.items.filter((i) => i.tipo === k && i.estado === 'publicado').length}</b><span>${esc(t.n)} publicados</span></button>`).join('')}<div class="kpi"><i class="fa-regular fa-pen-to-square"></i><b>${drafts.length}</b><span>Borradores</span></div><div class="kpi"><i class="fa-solid fa-eye"></i><b>${fmtK(S.visitas)}</b><span>Visitas</span></div><div class="kpi"><i class="fa-solid fa-signal"></i><b>${S.peers.length || 1}</b><span>Viendo ahora</span></div><button class="kpi" data-tab="postulaciones" style="text-align:start;cursor:pointer;color:inherit"><i class="fa-solid fa-scroll"></i><b>${S.postus.filter((x) => x.estado === 'pendiente').length}</b><span>Postulaciones nuevas</span></button><button class="kpi" data-tab="galeria" style="text-align:start;cursor:pointer;color:inherit"><i class="fa-solid fa-images"></i><b>${S.envios.length}</b><span>Clips por revisar</span></button></div>
      <div class="panel-box"><h3 style="font-size:20px">Crear rápido</h3><div style="display:flex;gap:8px;flex-wrap:wrap">${Object.entries(TIPOS).map(([k, t]) => `<button class="btn sm" data-new="${k}"><i class="fa-solid fa-plus"></i>${esc(t.nuevo)}</button>`).join('')}</div></div>
      <div class="panel-box"><h3 style="font-size:20px">Últimos contenidos</h3>${recent.length ? itemTable(recent, true) : `<p style="color:var(--mute)">Aún no hay contenido.</p><button class="btn pri" data-seed><i class="fa-solid fa-wand-magic-sparkles"></i>Cargar contenido de ejemplo</button>`}</div>`;
  }
  function itemTable(list, showTipo) {
    return `<table class="tbl stack"><thead><tr><th>Título</th>${showTipo ? '<th>Tipo</th>' : ''}<th>Estado</th><th>Fecha</th><th>Acciones</th></tr></thead><tbody>${list.map((i) => `<tr><td class="t" data-l="Título">${i.destacado ? '<i class="fa-solid fa-star" style="color:var(--ember2)" title="Destacado"></i> ' : ''}${esc(i.titulo || '(sin título)')}</td>${showTipo ? `<td data-l="Tipo">${esc((TIPOS[i.tipo] || {}).s || i.tipo)}</td>` : ''}<td data-l="Estado">${i.estado === 'publicado' ? '<span class="badge ok">Publicado</span>' : '<span class="badge">Borrador</span>'}</td><td data-l="Fecha">${fdate(i.fecha)}</td>
      <td data-l="Acciones"><div class="acts" style="display:flex"><button class="btn sm icon ghost" data-edit="${esc(i.id)}" aria-label="Editar"><i class="fa-solid fa-pen"></i></button><button class="btn sm icon ghost" data-pub="${esc(i.id)}" aria-label="${i.estado === 'publicado' ? 'Ocultar' : 'Publicar'}" title="${i.estado === 'publicado' ? 'Ocultar' : 'Publicar'}"><i class="fa-solid ${i.estado === 'publicado' ? 'fa-eye-slash' : 'fa-eye'}"></i></button><button class="btn sm icon ghost" data-star="${esc(i.id)}" aria-label="Destacar" title="Destacar"><i class="fa-${i.destacado ? 'solid' : 'regular'} fa-star"></i></button><button class="btn sm icon ghost" data-rm="${esc(i.id)}" aria-label="Eliminar" title="Eliminar"><i class="fa-solid fa-trash-can" style="color:#ff8a98"></i></button></div></td></tr>`).join('')}</tbody></table>`;
  }
  let listQ = '';
  function renderList(el, tipo) {
    const t = TIPOS[tipo]; const q = listQ.toLowerCase();
    const list = S.items.filter((i) => i.tipo === tipo && !i.deLauncher && (!q || String(i.titulo).toLowerCase().includes(q))).sort(tipo === 'episodio' ? (a, b) => (a.temporada || 1) - (b.temporada || 1) || (a.episodio || 0) - (b.episodio || 0) : byDate);
    el.innerHTML = `<div class="ahead"><h2>${esc(t.n)}</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><input class="search" id="listQ" type="search" placeholder="Buscar" value="${esc(listQ)}" aria-label="Buscar"><button class="btn pri" data-new="${tipo}"><i class="fa-solid fa-plus"></i>${esc(t.nuevo)}</button></div></div>
      ${list.length ? itemTable(list, false) : `<div class="empty">No hay ${esc(t.n.toLowerCase())} todavía. Crea el primero con el botón de arriba.</div>`}`;
    const qi = $('listQ'); qi.oninput = () => { listQ = qi.value; const pos = qi.selectionStart; renderList(el, tipo); const n = $('listQ'); n.focus(); n.setSelectionRange(pos, pos); };
  }
  function renderEditor(el) {
    const it = S.edit; const t = TIPOS[it.tipo];
    const fs = FIELDS.base.concat(FIELDS[it.tipo] || [], FIELDS.tail);
    el.innerHTML = `<div class="ahead"><h2>${it.id ? 'Editar' : esc(t.nuevo)}</h2><div style="display:flex;gap:8px"><button class="btn" data-cancel>Cancelar</button><button class="btn pri" data-save><i class="fa-solid fa-floppy-disk"></i>Guardar</button></div></div>
      <div class="editor"><form id="edF" class="panel-box" novalidate>${fs.map(([k, l, ty, rq, h]) => fieldHtml(k, l, ty, rq, h, it[k])).join('')}${B.canFetch && okHook((S.priv.discord || {}).url) ? `<label class="check"><input type="checkbox" id="annDiscord" ${it.id ? '' : 'checked'}><i class="fa-brands fa-discord"></i> Anunciar en Discord al guardar (solo si queda publicado)</label>` : ''}<p class="err" id="edErr"></p></form>
      <div class="prev"><h3 style="font-size:18px;color:var(--mute)">Vista previa</h3><div id="edPrev"></div></div></div>`;
    const form = $('edF');
    const read = () => { form.querySelectorAll('[data-k]').forEach((x) => { const k = x.dataset.k; it[k] = x.type === 'checkbox' ? x.checked : x.type === 'number' ? (x.value === '' ? '' : +x.value) : x.value; }); };
    const prev = () => { read(); const p = $('edPrev'); p.innerHTML = it.tipo === 'grupo' ? cardGuild(it) : it.tipo === 'weakaura' ? cardWA(it) : it.tipo === 'addon' ? cardAddon(it) : it.tipo === 'evento' ? `<div class="events">${evCard(it)}</div>` : it.tipo === 'miembro' ? `<div class="lb"><div class="lb-row"><span class="n">#</span><span class="av" style="background:${avColor(it.titulo)}">${avatar(it)}</span><span><b>${esc(it.titulo)}</b><small>${esc([it.rango, it.clase].filter(Boolean).join(' · '))}</small></span><span class="lb-pts">${esc(it.puntos || '')}</span></div></div>` : cardVideo(it, it.tipo === 'episodio' ? epLabel(it) : ''); p.querySelectorAll('a').forEach((a) => a.removeAttribute('href')); };
    form.addEventListener('input', prev); form.addEventListener('change', prev); prev();
    form.querySelectorAll('[data-md]').forEach((b) => b.onclick = () => {
      const ta = b.parentElement.nextElementSibling; const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || 'texto';
      const w = { b: `**${sel}**`, i: `*${sel}*`, h: `\n## ${sel}\n`, l: `\n- ${sel}`, a: `[${sel}](https://)` }[b.dataset.md];
      ta.setRangeText(w, s, e, 'end'); ta.focus(); prev();
    });
    const up = form.querySelector('[data-upload]');
    if (up) up.onchange = async () => {
      const file = up.files[0]; if (!file) return; toast('Subiendo imagen…');
      try { const url = await B.upload(file); read(); it.imagen = url; renderEditor(el); toast('Imagen lista'); } catch (x) { toast(x.message || 'No se pudo subir la imagen'); }
    };
    const ci = form.querySelector('[data-clearimg]'); if (ci) ci.onclick = () => { read(); it.imagen = ''; renderEditor(el); };
  }
  async function saveEdit() {
    const form = $('edF'); if (!form) return;
    form.dispatchEvent(new Event('input'));
    const it = S.edit; const err = $('edErr');
    if (!String(it.titulo || '').trim()) { err.textContent = 'Escribe un título.'; $('f_titulo').focus(); return; }
    if (it.tipo === 'evento' && !it.inicio) { err.textContent = 'Elige la fecha y hora del evento.'; $('f_inicio').focus(); return; }
    for (const k of ['enlace', 'imagen']) if (it[k] && !(k === 'imagen' ? safeImg(it[k]) : safeLink(it[k]))) { err.textContent = 'Los enlaces deben empezar con https://'; $('f_' + k).focus(); return; }
    const btn = document.querySelector('[data-save]'); btn.disabled = true;
    const ann = !!($('annDiscord') && $('annDiscord').checked);
    try {
      const nid = await B.saveItem(Object.assign({}, it)); const snap = Object.assign({}, it); S.edit = null; toast(it.estado === 'publicado' ? 'Guardado y publicado' : 'Guardado como borrador'); renderTab();
      if (ann && snap.estado === 'publicado') postDiscord(snap, nid || snap.id).then(() => toast('Anunciado en Discord')).catch((x) => toast('No se pudo avisar en Discord: ' + (x.message || 'error')));
    }
    catch (x) { err.textContent = 'No se pudo guardar: ' + (x.message || 'error'); btn.disabled = false; }
  }
  function renderAjustes(el) {
    const s = site();
    el.innerHTML = `<div class="ahead"><h2>Ajustes del sitio</h2><button class="btn pri" data-savesite><i class="fa-solid fa-floppy-disk"></i>Guardar ajustes</button></div>
      <form id="siteF" class="panel-box" novalidate>${SITE_FIELDS.map(([k, l, ty, h]) => fieldHtml(k, l, ty, false, h, s[k])).join('')}<p class="err" id="siteErr"></p></form>`;
  }
  async function saveSiteForm() {
    const s = Object.assign({}, site()); document.querySelectorAll('#siteF [data-k]').forEach((x) => { s[x.dataset.k] = x.value.trim(); });
    for (const k of ['youtube', 'discord', 'twitch']) if (s[k] && !safeLink(s[k])) { $('siteErr').textContent = 'Los enlaces deben empezar con https://'; return; }
    try { await B.saveSite(s); toast('Ajustes guardados'); } catch (x) { $('siteErr').textContent = 'No se pudo guardar: ' + (x.message || 'error'); }
  }
  function renderModChat(el) {
    el.innerHTML = `<div class="ahead"><h2>Moderar la Taberna</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><select id="modCanal" class="btn">${CANALES.map(([k, n]) => `<option value="${k}" ${k === S.canal ? 'selected' : ''}># ${n}</option>`).join('')}</select><button class="btn" data-openchat><i class="fa-solid fa-comments"></i>Abrir chat</button><button class="btn red" data-clear><i class="fa-solid fa-broom"></i>Vaciar canal</button></div></div>
      <div class="panel-box"><p style="color:var(--mute);margin-top:0">Puedes borrar cualquier mensaje desde el chat con el icono de papelera, o vaciar el canal completo aquí.</p><div id="modList"></div></div>`;
    $('modCanal').onchange = (e) => { S.canal = e.target.value; subscribeChat(); renderChans(); };
    renderModList();
  }
  function renderModList() {
    const l = $('modList'); if (!l) return;
    l.innerHTML = S.msgs.length ? S.msgs.slice(-30).reverse().map((m) => `<div class="msg" style="margin-bottom:10px"><div class="av" style="background:${avColor(m.uid)}">${esc(nameOf(m).slice(0, 1).toUpperCase())}</div><div><div class="nm">${esc(nameOf(m))}<small>${hhmm(m.ts)}</small><button class="del" data-del="${esc(m.id)}" aria-label="Borrar mensaje"><i class="fa-solid fa-trash-can"></i></button></div><div class="tx">${esc(m.texto)}</div></div></div>`).join('') : '<p style="color:var(--dim)">No hay mensajes en este canal.</p>';
  }
  async function renderUsuarios(el) {
    if (B.kind !== 'supabase') {
      const here = S.peers.map((p) => S.names[p.id] || p.name || 'Alguien');
      el.innerHTML = `<div class="ahead"><h2>Usuarios</h2></div><div class="panel-box">${B.kind === 'claude'
        ? '<p>En esta página de Claude, los usuarios son las personas con quienes la compartes desde el botón <b>Compartir</b>. Quien tenga permiso de <b>Editor</b> puede usar este Panel; con permiso de <b>Colaborador</b> puede escribir en La Taberna.</p>'
        : '<p>Estás en <b>modo demo</b>: no hay cuentas reales todavía.</p>'}
        <p style="color:var(--mute)">Cuando conectes Supabase, aquí verás a todos los registrados y podrás nombrar administradores con un clic.</p>
        <h3 style="font-size:18px;margin-top:18px">Conectados ahora</h3><p>${here.length ? here.map((n) => `<span class="badge ice" style="margin:2px">${esc(n)}</span>`).join('') : 'Nadie más por ahora.'}</p></div>`;
      return;
    }
    el.innerHTML = `<div class="ahead"><h2>Usuarios</h2></div><div class="empty"><i class="fa-solid fa-spinner fa-spin"></i> Cargando…</div>`;
    try {
      const list = await B.listUsers();
      if (S.tab !== 'usuarios' || !$('amain')) return;
      el.innerHTML = `<div class="ahead"><div><h2>Usuarios</h2><p style="color:var(--mute);margin:0">${list.length} registrados</p></div></div>
        <table class="tbl stack"><thead><tr><th>Nombre</th><th>Desde</th><th>Rol</th></tr></thead><tbody>${list.map((u) => `<tr><td class="t" data-l="Nombre">${esc(u.nombre)}${u.id === S.me.id ? ' <span class="badge ice">tú</span>' : ''}</td><td data-l="Desde">${fdate(u.creado)}</td><td data-l="Rol"><select class="role-sel" data-role="${esc(u.id)}" ${u.id === S.me.id ? 'disabled' : ''} aria-label="Rol de ${esc(u.nombre)}"><option value="miembro">Miembro</option><option value="admin" ${u.rol === 'admin' ? 'selected' : ''}>Administrador</option></select></td></tr>`).join('')}</tbody></table>`;
      el.querySelectorAll('[data-role]').forEach((sel) => sel.onchange = async () => {
        const prev = sel.value === 'admin' ? 'miembro' : 'admin';
        if (sel.value === 'admin' && !(await confirmBox('Esta persona podrá editar y borrar todo el contenido de la web.', 'Hacer administrador'))) { sel.value = prev; return; }
        try { await B.setRole(sel.dataset.role, sel.value); toast('Rol actualizado'); } catch (x) { sel.value = prev; toast('No se pudo cambiar el rol'); }
      });
    } catch (x) { el.innerHTML = `<div class="ahead"><h2>Usuarios</h2></div><div class="empty">No se pudo leer la lista de usuarios. Vuelve a ejecutar el archivo schema.sql en Supabase.</div>`; }
  }
  function renderBaseDatos(el) {
    const n = S.items.length;
    const info = { claude: ['Base de datos de esta página de Claude', 'ok', 'Tus contenidos, ajustes y mensajes se guardan aquí y se ven al instante.'], supabase: ['Supabase conectado', 'ok', 'Usuarios, contenido, chat e imágenes se guardan en tu proyecto de Supabase.'], local: ['Modo demo', 'warn', 'Todo se guarda solo en este navegador. Conecta Supabase para tener usuarios reales.'] }[B.kind];
    el.innerHTML = `<div class="ahead"><h2>Base de datos</h2></div>
      <div class="panel-box"><div class="dbstat"><span class="dot ${info[1] === 'warn' ? 'warn' : ''}"></span><b>${esc(info[0])}</b></div><p style="color:var(--mute)">${esc(info[2])}</p>
      <div class="kpis" style="margin:0"><div class="kpi"><b>${n}</b><span>Contenidos guardados</span></div><div class="kpi"><b>${S.items.filter((i) => i.estado === 'publicado').length}</b><span>Publicados</span></div><div class="kpi"><b>${S.peers.length}</b><span>Conectados ahora</span></div></div></div>
      ${B.kind === 'supabase' ? '' : `<div class="panel-box"><h3 style="font-size:20px">Pasar a tu propia base de datos (Supabase, gratis)</h3><ol class="steps">
        <li><span>Crea un proyecto en supabase.com (región São Paulo).</span></li>
        <li><span>Abre <b>SQL Editor</b>, pega el archivo <code>supabase/schema.sql</code> y pulsa <b>Run</b>.</span></li>
        <li><span>Copia <b>Project URL</b> y la clave <b>anon public</b> en <code>js/config.js</code>.</span></li>
        <li><span>Sube la carpeta de la web a Netlify (app.netlify.com/drop).</span></li>
        <li><span>Crea tu cuenta en tu web y hazte administrador con el comando del final de <code>schema.sql</code>.</span></li>
        <li><span>Copia tu contenido desde <b>Respaldo</b> aquí y pégalo en <b>Respaldo</b> de tu web nueva.</span></li></ol>
        <p class="note">La guía completa está en el archivo LEEME.md.</p></div>`}`;
  }
  function renderRespaldo(el) {
    const data = JSON.stringify({ site: S.site || {}, items: S.items }, null, 1);
    el.innerHTML = `<div class="ahead"><h2>Respaldo y migración</h2></div>
      <div class="panel-box"><h3 style="font-size:20px">Exportar todo</h3><p style="color:var(--mute)">Copia este texto y guárdalo. Sirve como respaldo y para pasar tu contenido a la web publicada con Supabase.</p><div class="field"><textarea class="code" id="expTxt" rows="8" readonly>${esc(data)}</textarea></div><button class="btn pri" data-exp><i class="fa-regular fa-copy"></i>Copiar respaldo</button></div>
      <div class="panel-box"><h3 style="font-size:20px">Importar</h3><p style="color:var(--mute)">Pega un respaldo. Los contenidos con el mismo identificador se reemplazan; los demás se agregan.</p><div class="field"><textarea class="code" id="impTxt" rows="6" aria-label="Respaldo para importar"></textarea></div><p class="err" id="impErr"></p><button class="btn" data-imp><i class="fa-solid fa-file-import"></i>Importar</button></div>
      <div class="panel-box"><h3 style="font-size:20px">Contenido de ejemplo</h3><p style="color:var(--mute)">Agrega los addons, WeakAuras, videos y artículos de muestra para ver cómo luce la web.</p><button class="btn" data-seed><i class="fa-solid fa-wand-magic-sparkles"></i>Cargar contenido de ejemplo</button></div>`;
  }
  async function importData(obj, label) {
    const items = Array.isArray(obj.items) ? obj.items : [];
    if (!(await confirmBox(`Se guardarán ${items.length} contenidos${obj.site && Object.keys(obj.site).length ? ' y los ajustes del sitio' : ''}.`, label || 'Importar'))) return;
    toast('Guardando…'); let ok = 0;
    for (const it of items) { if (it && TIPOS[it.tipo] && it.titulo) { try { await B.saveItem(Object.assign({}, it, { id: String(it.id || '').replace(/[^a-zA-Z0-9_-]/g, '') || undefined })); ok++; } catch (x) { console.warn(x); } } }
    if (obj.site && Object.keys(obj.site).length) { try { await B.saveSite(obj.site); } catch (x) { console.warn(x); } }
    toast(`Listo: ${ok} contenidos guardados`);
  }

  /* =====================================================================
     v4 · Comunidad: valoraciones, descargas, inscripciones, perfiles, postulaciones,
     comentarios, galería, Discord, en vivo y contadores
     ===================================================================== */
  Object.assign(S, { marks: { votos: [], asistencia: [] }, perfiles: {}, coments: [], galeria: [], envios: [], postus: [], priv: {}, visitas: 0, modalId: null });
  const canAct = () => !!(S.me && S.me.canChat);
  const nm = (uid, fb) => (S.perfiles[uid] && S.perfiles[uid].personaje) || S.names[uid] || fb || 'Alguien';
  const fmtK = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '') + 'k' : String(n));
  const extraName = () => (B.kind !== 'claude' && S.me ? S.me.name : undefined);
  function needLogin() { if (B.canLogin && !S.me) openAuth('in'); else toast(S.me ? 'Tu acceso a esta página es solo de lectura' : 'Abre la página con tu cuenta para participar'); }
  const myMap = (col) => { const r = S.marks[col].find((x) => S.me && x.id === S.me.id); return Object.assign({}, r && r.m); };
  async function setMark(col, key, val) {
    if (!canAct()) { needLogin(); return false; }
    const m = myMap(col); if (val == null) delete m[key]; else m[key] = val;
    try { await B.setDoc(col, S.me.id, { m, ts: Date.now(), nombre: extraName() }); return true; } catch (x) { toast('No se pudo guardar'); return false; }
  }
  function stats(id) { let d = 0, n = 0, sum = 0; for (const r of S.marks.votos) { const v = r.m && r.m[id]; if (!v) continue; if (v.d) d++; if (v.e) { n++; sum += +v.e; } } return { d, n, avg: n ? sum / n : 0 }; }
  const starIcons = (avg) => [1, 2, 3, 4, 5].map((i) => `<i class="${avg >= i - 0.25 ? 'fa-solid fa-star' : avg >= i - 0.75 ? 'fa-solid fa-star-half-stroke' : 'fa-regular fa-star'}"></i>`).join('');
  function statLine(it) { const st = stats(it.id); return `<div class="statl"><span class="rate" title="${st.n ? st.avg.toFixed(1) + ' de 5' : 'Sin valoraciones'}">${starIcons(st.avg)}<b>${st.n ? st.avg.toFixed(1) : '—'}</b><small>(${st.n})</small></span>${it.tipo === 'addon' ? `<span title="Miembros que lo descargaron"><i class="fa-solid fa-download"></i> ${fmtK(st.d)}</span>` : `<span title="Miembros que la copiaron"><i class="fa-regular fa-copy"></i> ${fmtK(st.d)}</span>`}</div>`; }
  const parseLog = (t) => String(t || '').split(/\r?\n/).map((l) => l.split('|').map((x) => x.trim())).filter((r) => r[0]).slice(0, 50);
  const isUpdated = (it) => { const lg = parseLog(it.cambios); if (lg.length < 2) return false; const m = String(lg[0][1] || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return false; return (Date.now() - new Date(+m[1], m[2] - 1, +m[3]).getTime()) < 14 * 864e5; };
  const updBadge = (it) => (isUpdated(it) ? '<span class="badge ok"><i class="fa-solid fa-arrows-rotate"></i>Actualizado</span>' : '');
  const ROLES = [['tanque', 'Tanque', 'fa-shield'], ['sanador', 'Sanador', 'fa-hand-holding-medical'], ['dps', 'DPS', 'fa-khanda'], ['suplente', 'Suplente', 'fa-user-clock']];
  function signups(evId) { const out = { tanque: [], sanador: [], dps: [], suplente: [] }; for (const r of S.marks.asistencia) { const v = r.m && r.m[evId]; if (v && out[v]) out[v].push(r.id); } return out; }
  const signCount = (evId) => Object.values(signups(evId)).reduce((a, l) => a + l.length, 0);
  const avatarOf = (uid, cls) => { const p = S.perfiles[uid] || {}; const img = safeImg(p.avatar); return `<span class="${cls || 'pav'}" style="background:${avColor(uid)}">${img ? `<img src="${esc(img)}" alt="">` : esc(nm(uid).slice(0, 1).toUpperCase())}</span>`; };
  const who = (uid, fb) => `<button class="who-btn" data-prof="${esc(uid)}">${avatarOf(uid)}<span>${esc(nm(uid, fb))}</span></button>`;
  const COMENTABLE = ['addon', 'weakaura', 'guia', 'episodio', 'post'];

  /* --- Partes vivas del detalle --- */
  function rateBox(it) {
    const st = stats(it.id); const mine = (myMap('votos')[it.id] || {}).e || 0;
    return `<div class="rbox"><div><b>Valoración</b> ${statLine(it)}</div><div class="rstars" role="group" aria-label="Tu valoración">${[1, 2, 3, 4, 5].map((i) => `<button data-rate="${i}" aria-label="${i} estrellas" class="${i <= mine ? 'on' : ''}"><i class="fa-${i <= mine ? 'solid' : 'regular'} fa-star"></i></button>`).join('')}<small>${mine ? 'Tu voto: ' + mine : canAct() ? 'Vota con las estrellas' : 'Ingresa para votar'}</small></div></div>`;
  }
  function signBox(it) {
    const su = signups(it.id); const mine = myMap('asistencia')[it.id] || '';
    return `<div class="sbox"><h3 style="font-size:20px">¿Vas? Elige tu rol</h3><div class="sroles">${ROLES.map(([k, n, ic]) => `<button class="btn sm ${mine === k ? 'pri' : ''}" data-sign="${k}"><i class="fa-solid ${ic}"></i>${n}</button>`).join('')}${mine ? '<button class="btn sm ghost" data-sign="">No voy</button>' : ''}</div>
      <div class="sgrid">${ROLES.map(([k, n, ic]) => `<div><h4><i class="fa-solid ${ic}"></i> ${n} <span>${su[k].length}</span></h4>${su[k].length ? su[k].map((u) => who(u)).join('') : '<small>Nadie todavía</small>'}</div>`).join('')}</div></div>`;
  }
  function comBox(it) {
    const list = S.coments.filter((c) => c.item === it.id).sort((a, b) => a.ts - b.ts); const me = S.me;
    return `<div class="cbox"><h3 style="font-size:20px">Comentarios <span class="badge">${list.length}</span></h3>${list.map((c) => `<div class="com">${avatarOf(c.uid)}<div><div class="nm"><button class="who-btn plain" data-prof="${esc(c.uid)}">${esc(nm(c.uid, c.nombre))}</button><small>${hhmm(c.ts)} · ${rel(new Date(c.ts).toISOString().slice(0, 10))}</small>${me && (me.isAdmin || me.id === c.uid) ? `<button class="del" data-comdel="${esc(c.id)}" aria-label="Borrar comentario"><i class="fa-solid fa-trash-can"></i></button>` : ''}</div><div class="tx">${esc(c.texto)}</div></div></div>`).join('') || '<p style="color:var(--dim)">Sé el primero en comentar.</p>'}
      ${canAct() ? `<div class="cform"><textarea id="mComIn" maxlength="600" placeholder="Escribe un comentario" aria-label="Comentario"></textarea><button class="btn pri" data-comsend="${esc(it.id)}"><i class="fa-solid fa-paper-plane"></i>Comentar</button></div>` : `<button class="btn ice" data-auth>Ingresa para comentar</button>`}</div>`;
  }
  function refreshModal() {
    const id = S.modalId; if (!id || !$('mod')) return; const it = S.items.find((i) => i.id === id); if (!it) return;
    const r = $('mRate'); if (r) r.innerHTML = rateBox(it);
    const sg = $('mSign'); if (sg) sg.innerHTML = signBox(it);
    const c = $('mCom'); if (c) { const draft = $('mComIn') ? $('mComIn').value : ''; const had = document.activeElement && document.activeElement.id === 'mComIn'; c.innerHTML = comBox(it); const ni = $('mComIn'); if (ni) { ni.value = draft; if (had) ni.focus(); } }
  }
  function extraDetail(it) {
    let h = '';
    if (it.tipo === 'addon' || it.tipo === 'weakaura') {
      h += `<div id="mRate">${rateBox(it)}</div>`;
      const lg = parseLog(it.cambios);
      if (lg.length) h += `<h3 style="font-size:20px">Historial de versiones</h3><ol class="clog">${lg.map((r, i) => `<li class="${i === 0 ? 'now' : ''}"><b>${esc(r[0])}</b><small>${esc(fdate(r[1]) || r[1] || '')}</small><p>${esc(r[2] || '')}</p></li>`).join('')}</ol>`;
    }
    if (it.tipo === 'evento') h += `<div id="mSign">${signBox(it)}</div>`;
    if (COMENTABLE.includes(it.tipo)) h += `<div id="mCom">${comBox(it)}</div>`;
    return h;
  }

  /* --- Perfiles --- */
  function badgesFor(uid) {
    const v = (S.marks.votos.find((r) => r.id === uid) || {}).m || {}; const a = (S.marks.asistencia.find((r) => r.id === uid) || {}).m || {};
    const d = Object.values(v).filter((x) => x && x.d).length, e = Object.values(v).filter((x) => x && x.e).length, as = Object.keys(a).length;
    const co = S.coments.filter((c) => c.uid === uid).length, cl = S.galeria.filter((g) => g.uid === uid).length; const p = S.perfiles[uid] || {};
    return { nums: { d, e, as, co, cl }, list: [
      ['fa-download', 'Coleccionista', 'Descarga 3 addons o WeakAuras', d >= 3], ['fa-star', 'Crítico', 'Valora 3 contenidos', e >= 3], ['fa-shield-halved', 'Raider', 'Apúntate a 3 eventos', as >= 3],
      ['fa-comments', 'Conversador', 'Escribe 3 comentarios', co >= 3], ['fa-film', 'Artista', 'Ten un clip aprobado en la galería', cl >= 1], ['fa-id-card', 'Perfil completo', 'Llena personaje, clase y biografía', !!(p.personaje && p.clase && p.bio)]] };
  }
  function openProfile(uid) {
    const p = S.perfiles[uid] || {}; const b = badgesFor(uid); const mine = S.me && S.me.id === uid;
    modal(`<div class="mbody prof"><div class="phead">${avatarOf(uid, 'pav big')}<div><h2 style="margin:0">${esc(nm(uid))}</h2><p style="margin:4px 0 0;color:var(--mute)">${esc([p.clase, p.reino].filter(Boolean).join(' · ') || 'Miembro de la comunidad')}</p></div></div>
      ${p.bio ? `<p>${esc(p.bio)}</p>` : ''}
      ${charList(p)}
      <div class="kpis" style="margin:14px 0"><div class="kpi"><b>${b.nums.d}</b><span>Descargas</span></div><div class="kpi"><b>${b.nums.e}</b><span>Valoraciones</span></div><div class="kpi"><b>${b.nums.as}</b><span>Eventos</span></div><div class="kpi"><b>${b.nums.co}</b><span>Comentarios</span></div></div>
      <h3 style="font-size:20px">Insignias</h3><div class="badges">${b.list.map(([ic, t, h, ok]) => `<div class="ins ${ok ? 'ok' : ''}" title="${esc(h)}"><i class="fa-solid ${ic}"></i><b>${esc(t)}</b><small>${ok ? 'Conseguida' : esc(h)}</small></div>`).join('')}</div>
      ${mine ? '<div style="margin-top:16px"><button class="btn pri" data-myprof><i class="fa-solid fa-pen"></i>Editar mi perfil</button></div>' : ''}</div>`);
  }
  const NOM_CLASES = ['Guerrero', 'Paladín', 'Cazador', 'Pícaro', 'Sacerdote', 'Caballero de la Muerte', 'Chamán', 'Mago', 'Brujo', 'Druida'];
  const CLASE_LAUNCHER = { war: 'Guerrero', pala: 'Paladín', caza: 'Cazador', picaro: 'Pícaro', sacer: 'Sacerdote', dk: 'Caballero de la Muerte', chaman: 'Chamán', mago: 'Mago', brujo: 'Brujo', druida: 'Druida' };
  const MAX_PJ = 12;
  /* El primer personaje es el principal. Los perfiles antiguos solo guardaban uno. */
  function charsOf(p) {
    if (Array.isArray(p.personajes) && p.personajes.length) return p.personajes.filter((c) => c && c.n).slice(0, MAX_PJ);
    return p.personaje ? [{ n: p.personaje, c: p.clase || '', r: p.reino || '' }] : [];
  }
  function charList(p) {
    const l = charsOf(p); if (!l.length) return '';
    return `<h3 style="font-size:20px">Personajes</h3><div class="pjs">${l.map((c, i) => `<div class="pj"><b>${esc(c.n)}</b><small>${esc([c.c, c.e, c.gs ? 'GS ' + c.gs : '', c.r].filter(Boolean).join(' · '))}</small>${i === 0 ? '<span class="badge ice">Principal</span>' : ''}</div>`).join('')}</div>`;
  }
  function editProfile() {
    if (!canAct()) return needLogin();
    const p = S.perfiles[S.me.id] || {};
    let pjs = charsOf(p).map((c) => Object.assign({}, c)); if (!pjs.length) pjs = [{ n: '', c: '', r: '' }];
    const m = modal(`<div class="mbody"><h3 style="font-size:24px">Mi perfil</h3><form id="profF" novalidate>
      ${B.setName ? `<div class="field"><label for="pNo">Tu nombre en la web</label><input id="pNo" maxlength="32" value="${esc(S.me.name)}" autocomplete="nickname"></div>` : ''}
      <div class="field"><label>Tus personajes</label><div id="pjL"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm" id="pjAdd"><i class="fa-solid fa-plus"></i>Añadir personaje</button>${B.launcherChars ? '<button type="button" class="btn sm ghost" id="pjLa"><i class="fa-solid fa-download"></i>Traer del launcher</button>' : ''}</div></div>
      <div class="field"><label for="pAv">Avatar</label><div class="upl"><label class="btn sm"><i class="fa-solid fa-upload"></i>Subir imagen<input type="file" accept="image/*" id="pAvF" class="sr"></label><input id="pAv" value="${esc(p.avatar || '')}" placeholder="o pega un enlace https" style="flex:1;min-width:160px"></div></div>
      <div class="field"><label for="pBio">Biografía</label><textarea id="pBio" maxlength="300" rows="3">${esc(p.bio || '')}</textarea></div>
      <p class="err" id="pErr"></p><button class="btn pri" id="pOk">Guardar perfil</button></form></div>`);
    const q = (s) => m.querySelector(s);
    const leer = () => { pjs = [...m.querySelectorAll('.pj-ed')].map((r, i) => { const g = (k) => r.querySelector(`[data-pj="${k}"]`).value.trim(); return Object.assign({}, pjs[i], { n: g('n'), c: g('c'), e: g('e'), gs: +g('gs') || 0, r: g('r') }); }); };
    const pintar = () => {
      q('#pjL').innerHTML = pjs.map((c, i) => `<div class="pj-ed"><div class="pj-top">${i === 0 ? '<span class="badge ice">Principal</span>' : `<button type="button" class="btn sm ghost" data-pjup="${i}"><i class="fa-solid fa-star"></i>Hacer principal</button>`}<button type="button" class="btn sm ghost" data-pjdel="${i}" aria-label="Quitar personaje"><i class="fa-solid fa-trash-can"></i></button></div>
        <div class="row2"><input data-pj="n" maxlength="32" placeholder="Nombre" aria-label="Nombre del personaje" value="${esc(c.n || '')}"><input data-pj="c" maxlength="40" list="pjCl" placeholder="Clase" aria-label="Clase" value="${esc(c.c || '')}"></div>
        <div class="row3"><input data-pj="e" maxlength="30" placeholder="Especialización" aria-label="Especialización" value="${esc(c.e || '')}"><input data-pj="gs" type="number" min="0" max="9999" placeholder="GearScore" aria-label="GearScore" value="${c.gs ? esc(c.gs) : ''}"><input data-pj="r" maxlength="40" placeholder="Reino" aria-label="Reino" value="${esc(c.r || '')}"></div></div>`).join('') + `<datalist id="pjCl">${NOM_CLASES.map((c) => `<option value="${c}">`).join('')}</datalist>`;
      q('#pjAdd').disabled = pjs.length >= MAX_PJ;
    };
    pintar();
    q('#pjAdd').onclick = () => { leer(); if (pjs.length < MAX_PJ) pjs.push({ n: '', c: '', r: (pjs[0] || {}).r || '' }); pintar(); const l = m.querySelectorAll('[data-pj="n"]'); l[l.length - 1].focus(); };
    q('#pjL').onclick = (e) => {
      const up = e.target.closest('[data-pjup]'), del = e.target.closest('[data-pjdel]'); if (!up && !del) return; leer();
      if (up) pjs.unshift(pjs.splice(+up.dataset.pjup, 1)[0]); else pjs.splice(+del.dataset.pjdel, 1);
      if (!pjs.length) pjs = [{ n: '', c: '', r: '' }]; pintar();
    };
    if (q('#pjLa')) q('#pjLa').onclick = async () => {
      leer(); let l = []; try { l = await B.launcherChars(); } catch (x) {}
      const hay = new Set(pjs.map((c) => (c.n || '').toLowerCase())); let n = 0;
      l.forEach((c) => { if (c && c.n && !hay.has(String(c.n).toLowerCase()) && pjs.filter((x) => x.n).length < MAX_PJ) { pjs = pjs.filter((x) => x.n); pjs.push({ n: String(c.n), c: CLASE_LAUNCHER[c.cls] || '', e: c.spec || '', gs: +c.gs || 0, r: '' }); hay.add(String(c.n).toLowerCase()); n++; } });
      pintar(); toast(n ? `Personajes añadidos: ${n}. Pulsa Guardar.` : 'No hay personajes nuevos en el launcher');
    };
    q('#pAvF').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; toast('Subiendo…'); try { q('#pAv').value = await B.upload(f, 'avatares'); toast('Avatar listo'); } catch (x) { toast(x.message || 'No se pudo subir'); } };
    q('#profF').onsubmit = async (e) => {
      e.preventDefault(); leer(); const av = q('#pAv').value.trim(); const err = (t) => { q('#pErr').textContent = t; };
      const nombre = q('#pNo') ? q('#pNo').value.trim() : ''; err('');
      if (q('#pNo') && !nombre) return err('Escribe tu nombre.');
      if (av && !safeImg(av)) return err('El avatar debe ser un enlace https.');
      if (pjs.some((c) => !c.n && (c.c || c.e || c.gs))) return err('A un personaje le falta el nombre.');
      const l = pjs.filter((c) => c.n), pr = l[0] || {}; q('#pOk').disabled = true;
      try {
        if (q('#pNo') && nombre !== S.me.name) await B.setName(nombre);
        await B.setDoc('perfiles', S.me.id, { personaje: pr.n || '', clase: [pr.c, pr.e].filter(Boolean).join(' '), reino: pr.r || '', personajes: l, avatar: av, bio: q('#pBio').value.trim(), ts: Date.now(), nombre: nombre || extraName() });
        closeModal(); toast('Perfil guardado');
      } catch (x) { console.warn(x); err('No se pudo guardar. Inténtalo otra vez.'); q('#pOk').disabled = false; }
    };
  }

  /* --- Postulación a la hermandad --- */
  function openApply(gid) {
    if (!canAct()) return needLogin();
    const mine = S.postus.find((x) => x.id === S.me.id);
    if (mine && mine.estado !== 'rechazada') { modal(`<div class="mbody"><h3 style="font-size:24px">Tu postulación</h3><p>Postulaste con <b>${esc(mine.personaje)}</b> el ${esc(rel(new Date(mine.ts).toISOString().slice(0, 10)))}.</p><p>Estado: ${mine.estado === 'aprobada' ? '<span class="badge ok">Aprobada</span> ¡Bienvenido! Te contactarán por Discord.' : '<span class="badge">En revisión</span>'}</p></div>`, 'sm'); return; }
    const gs = pub('grupo').filter((g) => g.reclutando);
    const m = modal(`<div class="mbody"><h3 style="font-size:24px">Postular a la hermandad</h3><p style="color:var(--mute)">Cuéntanos de ti. Los oficiales revisan cada postulación.</p><form id="apF">
      <div class="field"><label for="aG">Hermandad o equipo</label><select id="aG">${gs.map((g) => `<option value="${esc(g.id)}" ${g.id === gid ? 'selected' : ''}>${esc(g.titulo)}</option>`).join('') || '<option value="">Comunidad Wargames</option>'}</select></div>
      <div class="row2"><div class="field"><label for="aPj">Personaje *</label><input id="aPj" required maxlength="32"></div><div class="field"><label for="aCl">Clase y especialización *</label><input id="aCl" required maxlength="40"></div></div>
      <div class="row2"><div class="field"><label for="aRo">Rol</label><select id="aRo">${ROLES.slice(0, 3).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div><div class="field"><label for="aEq">Equipo (GS o ilvl)</label><input id="aEq" maxlength="20"></div></div>
      <div class="field"><label for="aEx">Experiencia</label><textarea id="aEx" rows="3" maxlength="500" placeholder="Bandas que has hecho, progreso…"></textarea></div>
      <div class="row2"><div class="field"><label for="aDi">Disponibilidad</label><input id="aDi" maxlength="60" placeholder="Ej.: Mié y Vie desde 21:00"></div><div class="field"><label for="aCo">Usuario de Discord</label><input id="aCo" maxlength="40"></div></div>
      <div class="field"><label for="aMs">¿Por qué quieres unirte?</label><textarea id="aMs" rows="3" maxlength="500"></textarea></div>
      <p class="err" id="apErr"></p><button class="btn red" style="width:100%"><i class="fa-solid fa-scroll"></i>Enviar postulación</button></form></div>`);
    m.querySelector('#apF').onsubmit = async (e) => {
      e.preventDefault(); const g = (i) => m.querySelector(i).value.trim();
      if (!g('#aPj') || !g('#aCl')) { m.querySelector('#apErr').textContent = 'Completa personaje y clase.'; return; }
      try { await B.setDoc('postulaciones', S.me.id, { uid: S.me.id, grupo: g('#aG'), personaje: g('#aPj'), clase: g('#aCl'), rol: g('#aRo'), equipo: g('#aEq'), experiencia: g('#aEx'), disponibilidad: g('#aDi'), contacto: g('#aCo'), mensaje: g('#aMs'), estado: 'pendiente', ts: Date.now(), nombre: extraName() }); closeModal(); toast('Postulación enviada. ¡Suerte!'); }
      catch (x) { m.querySelector('#apErr').textContent = 'No se pudo enviar la postulación.'; }
    };
  }

  /* --- Galería --- */
  const isImgUrl = (u) => /^(\/_blob\/|img\/|data:image\/)/.test(u) || /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(u);
  function clipCover(g) {
    const u = String(g.url || ''); const yt = ytId(u);
    if (isImgUrl(u) && safeImg(u) && (B.embeds || !/^https:/i.test(u))) return `<img src="${esc(u)}" alt="" loading="lazy">`;
    if (yt && B.embeds) return `<img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt="" loading="lazy"><div class="play"><i class="fa-solid fa-circle-play"></i></div>`;
    return `<div class="gen" data-runes="${runes(g.id, 120)}" style="background:radial-gradient(circle at 50% 40%,#38BDF855,transparent 60%),linear-gradient(135deg,#0b1d2a,#07080c);color:#38BDF8"><div class="ring"><i class="fa-solid ${isImgUrl(u) ? 'fa-image' : 'fa-film'}"></i></div></div>`;
  }
  function openClip(id) {
    const g = S.galeria.find((x) => x.id === id) || S.envios.find((x) => x.id === id); if (!g) return;
    const u = String(g.url || ''); const yt = ytId(u); const link = safeLink(u);
    const hero = yt && B.embeds ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(g.titulo)}" allowfullscreen></iframe>` : clipCover(g);
    modal(`<div class="mhero">${hero}</div><div class="mbody"><h2>${esc(g.titulo)}</h2><p>Enviado por ${who(g.uid, g.nombre)}</p>${link ? `<a class="btn ice" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>Abrir original</a>` : ''}</div>`);
  }
  function openSubmitClip() {
    if (!canAct()) return needLogin();
    const m = modal(`<div class="mbody"><h3 style="font-size:24px">Enviar clip o captura</h3><p style="color:var(--mute)">Comparte tu mejor jugada. Aparece en la galería cuando un administrador la apruebe.</p><form id="clF">
      <div class="field"><label for="cT">Título *</label><input id="cT" required maxlength="60"></div>
      <div class="field"><label for="cU">Enlace o imagen</label><div class="upl"><label class="btn sm"><i class="fa-solid fa-upload"></i>Subir captura<input type="file" accept="image/*" id="cF" class="sr"></label><input id="cU" placeholder="https:// YouTube, Twitch, Medal o imagen" style="flex:1;min-width:180px"></div></div>
      <p class="err" id="cErr"></p><button class="btn pri" style="width:100%">Enviar a revisión</button></form></div>`, 'sm');
    m.querySelector('#cF').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; toast('Subiendo…'); try { m.querySelector('#cU').value = await B.upload(f, 'galeria'); toast('Captura lista'); } catch (x) { toast(x.message || 'No se pudo subir'); } };
    m.querySelector('#clF').onsubmit = async (e) => {
      e.preventDefault(); const t = m.querySelector('#cT').value.trim(), u = m.querySelector('#cU').value.trim();
      if (!t || !(safeLink(u) || safeImg(u))) { m.querySelector('#cErr').textContent = 'Pon un título y un enlace https o sube una imagen.'; return; }
      try { await B.setDoc('envios', 'g-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), { uid: S.me.id, titulo: t, url: u, ts: Date.now(), nombre: extraName() }); closeModal(); toast('¡Enviado! Aparecerá cuando lo aprueben.'); }
      catch (x) { m.querySelector('#cErr').textContent = 'No se pudo enviar.'; }
    };
  }

  /* --- En vivo --- */
  const liveOn = (s) => !!(s.vivoOn && (Date.now() - (+s.vivoDesde || 0)) < 12 * 36e5);
  function liveEmbed(u) {
    const yt = ytId(u); const tw = String(u || '').match(/twitch\.tv\/([A-Za-z0-9_]{3,25})/);
    if (!B.embeds) return '';
    if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1" title="Transmisión en vivo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    if (tw) return `<iframe src="https://player.twitch.tv/?channel=${tw[1]}&parent=${encodeURIComponent(location.hostname)}&muted=true" title="Transmisión en vivo" allowfullscreen></iframe>`;
    return '';
  }

  function updCounts() { const n = S.peers.length || 1; const lc = `<span class="dot"></span><b>${n}</b> ${n === 1 ? 'persona viendo ahora' : 'personas viendo ahora'} · <b>${fmtK(S.visitas)}</b> visitas`; if ($('liveCount')) $('liveCount').innerHTML = lc; if ($('footCount')) $('footCount').innerHTML = lc; }
  /* --- Render de las partes nuevas --- */
  function renderV4(s) {
    const on = liveOn(s); const lk = safeLink(s.vivoUrl);
    $('livePill').classList.toggle('hide', !on);
    const lv = $('envivo'); lv.classList.toggle('hide', !on);
    if (on) { const emb = liveEmbed(lk); lv.querySelector('.wrap').innerHTML = `<div class="live-box"><div class="live-media">${emb || `<div class="gen" data-runes="${runes('vivo', 120)}" style="background:radial-gradient(circle at 50% 40%,#C81E2B66,transparent 60%),#0b0d12;color:#C81E2B"><div class="ring"><i class="fa-solid fa-tower-broadcast"></i></div></div>`}</div><div><span class="badge red pulse"><i class="fa-solid fa-circle"></i>En vivo ahora</span><h2>${esc(s.vivoTitulo || 'Estamos transmitiendo')}</h2><p style="color:var(--mute)">Únete al directo y comenta en La Taberna.</p>${lk ? `<a class="btn red" href="${esc(lk)}" target="_blank" rel="noopener"><i class="fa-solid fa-play"></i>Ver en vivo</a>` : ''} <button class="btn ice" data-openchat><i class="fa-solid fa-comments"></i>Abrir la Taberna</button></div></div>`; }
    const n = S.peers.length;
    updCounts(); wireDiscordWidget(); renderDW();
    const gal = S.galeria.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    $('galGrid').innerHTML = gal.length ? gal.slice(0, 24).map((g) => `<figure class="clip" data-clip="${esc(g.id)}">${clipCover(g)}<figcaption><b>${esc(g.titulo)}</b><small>${esc(nm(g.uid, g.nombre))}</small></figcaption></figure>`).join('') : empty('La galería está vacía. ¡Envía el primer clip!');
    const ps = Object.entries(S.perfiles).filter(([, p]) => p && p.personaje).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, 12);
    $('players').innerHTML = `<div class="shead" style="margin-top:40px"><div><h3 style="font-size:24px;text-transform:uppercase">Jugadores de la comunidad</h3><p>Perfiles con sus insignias.</p></div><button class="btn ice" data-myprof><i class="fa-solid fa-id-card"></i>Mi perfil</button></div>
      ${ps.length ? `<div class="pgrid">${ps.map(([uid, p]) => `<button class="pcard" data-prof="${esc(uid)}">${avatarOf(uid, 'pav big')}<b>${esc(p.personaje)}</b><small>${esc(p.clase || '')}</small><span class="mini">${badgesFor(uid).list.filter((x) => x[3]).map((x) => `<i class="fa-solid ${x[0]}" title="${esc(x[1])}"></i>`).join('')}</span></button>`).join('')}</div>` : empty('Todavía nadie ha creado su perfil. ¡Crea el tuyo!')}`;
  }

  /* --- Discord (lo configuras tú en el Panel) --- */
  const okHook = (u) => /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(String(u || '').trim());
  async function postDiscord(it, id, test) {
    const url = (S.priv.discord || {}).url; if (!okHook(url)) throw new Error('Configura el webhook primero');
    const body = test ? { username: 'Comunidad Wargames', content: 'Prueba de avisos desde la web de la Comunidad Wargames.' }
      : { username: 'Comunidad Wargames', embeds: [{ title: String(it.titulo).slice(0, 250), description: String(it.resumen || '').slice(0, 1000), url: location.origin + location.pathname + '#ver-' + id, color: 0xC81E2B, footer: { text: 'Nuevo ' + String((TIPOS[it.tipo] || {}).s || 'contenido').toLowerCase() } }] };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('Discord respondió ' + r.status);
  }

  /* --- Pestañas nuevas del Panel --- */
  function renderPostus(el) {
    const list = S.postus.slice().sort((a, b) => (a.estado === 'pendiente' ? -1 : 1) - (b.estado === 'pendiente' ? -1 : 1) || (b.ts || 0) - (a.ts || 0));
    const gname = (id) => (S.items.find((i) => i.id === id) || {}).titulo || 'Comunidad';
    el.innerHTML = `<div class="ahead"><h2>Postulaciones</h2><span class="badge">${list.filter((x) => x.estado === 'pendiente').length} pendientes</span></div>
      ${list.length ? list.map((p) => `<div class="panel-box apcard"><div class="aphead">${avatarOf(p.uid || p.id)}<div><b>${esc(p.personaje)}</b> <small>${esc(p.clase)} · ${esc((ROLES.find((r) => r[0] === p.rol) || [, ''])[1])}</small><br><small>${esc(gname(p.grupo))} · ${esc(rel(new Date(p.ts || Date.now()).toISOString().slice(0, 10)))} · cuenta: ${esc(nm(p.uid || p.id, p.nombre))}</small></div>${p.estado === 'aprobada' ? '<span class="badge ok">Aprobada</span>' : p.estado === 'rechazada' ? '<span class="badge red">Rechazada</span>' : '<span class="badge">Pendiente</span>'}</div>
        <dl class="apdl">${[['Equipo', p.equipo], ['Disponibilidad', p.disponibilidad], ['Discord', p.contacto], ['Experiencia', p.experiencia], ['Mensaje', p.mensaje]].filter((x) => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm pri" data-apset="${esc(p.id)}" data-v="aprobada"><i class="fa-solid fa-check"></i>Aprobar</button><button class="btn sm" data-apset="${esc(p.id)}" data-v="rechazada"><i class="fa-solid fa-xmark"></i>Rechazar</button><button class="btn sm ghost" data-apdel="${esc(p.id)}"><i class="fa-solid fa-trash-can"></i>Borrar</button></div></div>`).join('') : '<div class="empty">No hay postulaciones todavía.</div>'}`;
  }
  function renderComs(el) {
    const list = S.coments.slice().sort((a, b) => b.ts - a.ts).slice(0, 80);
    el.innerHTML = `<div class="ahead"><h2>Comentarios</h2></div>${list.length ? list.map((c) => { const it = S.items.find((i) => i.id === c.item); return `<div class="panel-box com">${avatarOf(c.uid)}<div><div class="nm">${esc(nm(c.uid, c.nombre))}<small>${hhmm(c.ts)} · en ${it ? `<a href="#ver-${esc(it.id)}" data-open="${esc(it.id)}">${esc(it.titulo)}</a>` : 'contenido borrado'}</small><button class="del" data-comdel="${esc(c.id)}" aria-label="Borrar comentario"><i class="fa-solid fa-trash-can"></i></button></div><div class="tx">${esc(c.texto)}</div></div></div>`; }).join('') : '<div class="empty">Aún no hay comentarios.</div>'}`;
  }
  function renderGal(el) {
    el.innerHTML = `<div class="ahead"><h2>Galería</h2><span class="badge">${S.envios.length} por revisar</span></div>
      <h3 style="font-size:20px">Por revisar</h3>${S.envios.length ? `<div class="galgrid">${S.envios.map((g) => `<figure class="clip"><div data-clip="${esc(g.id)}">${clipCover(g)}</div><figcaption><b>${esc(g.titulo)}</b><small>${esc(nm(g.uid, g.nombre))}</small><span style="display:flex;gap:6px;margin-top:6px"><button class="btn sm pri" data-clipok="${esc(g.id)}">Aprobar</button><button class="btn sm" data-clipno="${esc(g.id)}">Rechazar</button></span></figcaption></figure>`).join('')}</div>` : '<p style="color:var(--dim)">Nada por revisar.</p>'}
      <h3 style="font-size:20px;margin-top:24px">Publicados</h3>${S.galeria.length ? `<div class="galgrid">${S.galeria.map((g) => `<figure class="clip"><div data-clip="${esc(g.id)}">${clipCover(g)}</div><figcaption><b>${esc(g.titulo)}</b><button class="btn sm ghost" data-clipdel="${esc(g.id)}"><i class="fa-solid fa-trash-can"></i>Quitar</button></figcaption></figure>`).join('')}</div>` : '<p style="color:var(--dim)">La galería está vacía.</p>'}`;
  }
  function renderIntegr(el) {
    const s = site(); const on = liveOn(s); const hook = (S.priv.discord || {}).url || '';
    el.innerHTML = `<div class="ahead"><h2>Integraciones</h2></div>
      <div class="panel-box"><h3 style="font-size:20px"><i class="fa-solid fa-tower-broadcast" style="color:var(--red)"></i> En vivo</h3><p style="color:var(--mute)">Enciéndelo cuando empieces a transmitir: aparece el aviso EN VIVO arriba y el directo en la portada. Se apaga solo a las 12 horas.</p>
        <div class="row2"><div class="field"><label for="lvU">Enlace de la transmisión</label><input id="lvU" type="url" placeholder="https://www.twitch.tv/tu_canal o enlace de YouTube" value="${esc(s.vivoUrl || '')}"></div><div class="field"><label for="lvT">Título</label><input id="lvT" maxlength="80" value="${esc(s.vivoTitulo || '')}" placeholder="Ej.: Banda ICC 25H en directo"></div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn red" data-live="1"><i class="fa-solid fa-circle"></i>${on ? 'Actualizar directo' : 'Estoy en vivo'}</button>${on ? '<button class="btn" data-live="0">Terminar directo</button><span class="badge red pulse">En vivo</span>' : ''}</div>
        <p class="note">La detección automática de directos necesita claves de las APIs de Twitch o YouTube y un servidor; por eso aquí es un interruptor.</p></div>
      <div class="panel-box"><h3 style="font-size:20px"><i class="fa-brands fa-discord" style="color:#8ea1e1"></i> Avisos en Discord</h3><p style="color:var(--mute)">En tu servidor de Discord: Ajustes del canal → Integraciones → Webhooks → Nuevo webhook → Copiar URL. Pégala aquí. Solo los administradores pueden verla.</p>
        <div class="field"><label for="dhU">URL del webhook</label><input id="dhU" type="url" value="${esc(hook)}" placeholder="https://discord.com/api/webhooks/…"></div><p class="err" id="dhErr"></p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-hooksave><i class="fa-solid fa-floppy-disk"></i>Guardar</button><button class="btn" data-hooktest ${B.canFetch ? '' : 'disabled'}><i class="fa-solid fa-paper-plane"></i>Enviar prueba</button></div>
        <p class="note">${B.canFetch ? 'Al publicar algo nuevo, el editor te ofrece anunciarlo en Discord.' : 'Los avisos se envían desde tu web publicada; dentro de Claude el navegador no permite enviarlos.'}</p>
        <h4 style="margin-top:18px">Enviar a Discord ahora</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="dsG" class="role-sel" style="min-height:44px" aria-label="Hermandad">${pub('grupo').filter((g) => Array.isArray(g.rosterFull) && g.rosterFull.length).map((g) => `<option value="${esc(g.id)}">${esc(g.titulo)}</option>`).join('') || '<option value="">Sin rosters sincronizados</option>'}</select><button class="btn" data-dsend="roster" ${B.canFetch ? '' : 'disabled'}><i class="fa-solid fa-users"></i>Enviar roster</button><button class="btn" data-dsend="eventos" ${B.canFetch ? '' : 'disabled'}><i class="fa-solid fa-calendar-days"></i>Enviar próximos eventos</button></div></div>
      <div class="panel-box"><h3 style="font-size:20px"><i class="fa-solid fa-rotate" style="color:var(--ice)"></i> Sincronización automática del roster</h3>
        <p style="color:var(--mute)">El programa <b>WG Sync</b> (Windows) sube solo el roster cuando haces <code>/wgroster</code> y luego <code>/reload</code> en el juego. Necesita esta clave y el identificador de tu hermandad.</p>
        ${B.kind === 'supabase' ? `${(S.priv.sync || {}).clave ? `<div class="field"><label for="syK">Clave de sincronización</label><div class="upl"><input id="syK" readonly value="${esc(S.priv.sync.clave)}" style="flex:1;font-family:var(--mono)"><button class="btn sm" data-synccopy>Copiar</button></div><small>Si se filtra, genera otra: la anterior deja de funcionar.</small></div>` : ''}<button class="btn pri" data-genkey><i class="fa-solid fa-key"></i>${(S.priv.sync || {}).clave ? 'Generar otra clave' : 'Generar clave'}</button>` : '<p class="note">Funciona con tu web publicada en Supabase.</p>'}
        <h4 style="margin-top:16px">Identificadores para config.json</h4><table class="rtable"><thead><tr><th>Hermandad o equipo</th><th>Identificador</th></tr></thead><tbody>${pub('grupo').map((g) => `<tr><td>${esc(g.titulo)}</td><td><code>${esc(g.id)}</code></td></tr>`).join('')}</tbody></table></div>
      <div class="panel-box"><h3 style="font-size:20px"><i class="fa-solid fa-robot" style="color:#8ea1e1"></i> Bot de Discord</h3><p style="color:var(--mute)">El bot <b>EternalBot</b> responde <code>/roster</code>, <code>/eventos</code>, <code>/addons</code> y <code>/web</code> en tu servidor, y anuncia solo lo que publicas. Lee los datos públicos de tu web; su instalación está en la carpeta <code>herramientas/wg-bot</code>.</p></div>
      <div class="panel-box"><h3 style="font-size:20px"><i class="fa-solid fa-signal" style="color:var(--ok)"></i> Miembros en línea de Discord</h3><p style="color:var(--mute)">En Discord: Ajustes del servidor → Widget → activa <b>Habilitar widget del servidor</b> y copia el <b>ID del servidor</b>. Pégalo en <b>Ajustes → ID del servidor de Discord</b>. La web mostrará cuántos están en línea.</p></div>`;
  }

  /* --- Suscripciones --- */
  function wireCommunity() {
    const rer = () => { renderSite(); refreshModal(); if (location.hash === '#panel' && !S.edit && $('amain')) renderTab(); };
    const needNames = (uids) => { const miss = uniq(uids.filter((u) => u && !S.names[u])); if (miss.length) B.names(miss).then((m) => { Object.assign(S.names, m); rer(); }); };
    B.watchCol('votos', (rows) => { S.marks.votos = rows; rer(); });
    B.watchCol('asistencia', (rows) => { S.marks.asistencia = rows; needNames(rows.map((r) => r.id)); rer(); });
    B.watchCol('perfiles', (rows) => { S.perfiles = {}; rows.forEach((r) => { S.perfiles[r.id] = r; }); rer(); });
    B.watchCol('comentarios', (rows) => { S.coments = rows; needNames(rows.map((r) => r.uid)); rer(); }, { limit: 500 });
    B.watchCol('galeria', (rows) => { S.galeria = rows; needNames(rows.map((r) => r.uid)); rer(); });
    B.watchCol('postulaciones', (rows) => { S.postus = rows; needNames(rows.map((r) => r.uid || r.id)); rer(); });
    let adminWired = false;
    const wireAdmin = () => { if (adminWired || !(S.me && S.me.isAdmin)) return; adminWired = true; B.watchCol('envios', (rows) => { S.envios = rows; needNames(rows.map((r) => r.uid)); rer(); }); B.watchCol('privado', (rows) => { S.priv = {}; rows.forEach((r) => { S.priv[r.id] = r; }); rer(); }); };
    B.onAuth(() => wireAdmin()); wireAdmin();
    B.watchVisits((n) => { S.visitas = n; renderSite(); });
    let counted = false; try { counted = sessionStorage.getItem('wg-visita') === '1'; } catch (e) {}
    if (!counted) { const go = () => B.countVisit().then(() => { try { sessionStorage.setItem('wg-visita', '1'); } catch (e) {} }).catch(() => {}); if (B.kind === 'claude') setTimeout(go, 1500); else go(); }
  }

  /* --- v5: roster sincronizado desde el juego (addon WG Roster) --- */
  const CLASES = [['DEATHKNIGHT', /caballero|death/i, '#C41F3B'], ['WARRIOR', /guerr|warrior/i, '#C79C6E'], ['PALADIN', /palad/i, '#F58CBA'], ['HUNTER', /cazad|hunter/i, '#ABD473'], ['ROGUE', /p[ií]car|rogue/i, '#FFF569'], ['PRIEST', /sacerd|priest/i, '#FFFFFF'], ['SHAMAN', /cham[aá]n|shaman/i, '#0070DE'], ['MAGE', /^mag|mage/i, '#69CCF0'], ['WARLOCK', /bruj|warlock/i, '#9482C9'], ['DRUID', /druid/i, '#FF7D0A']];
  const claseOf = (m) => CLASES.find((c) => c[0] === m.cf) || CLASES.find((c) => c[1].test(m.c || '')) || ['', null, '#BFC7D2'];
  function parseWGR(txt) {
    const ls = String(txt || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
    if (!ls.length || !/^WGR1;/.test(ls[0])) return null;
    const h = ls[0].split(';');
    const list = ls.slice(1).map((l) => l.split(';')).filter((r) => r[0]).slice(0, 1000).map((r) => ({ n: r[0].slice(0, 24), l: +r[1] || 0, c: (r[2] || '').slice(0, 30), r: (r[3] || '').slice(0, 30), ri: +r[4] || 0, o: r[5] === '1' ? 1 : 0, cf: (r[6] || '').toUpperCase().slice(0, 12), rf: /^[A-Za-z]{2,16}$/.test(r[7] || '') ? r[7] : '', gs: /^\d{1,5}$/.test(r[8] || '') ? +r[8] : 0 }));
    return { guild: (h[1] || '').slice(0, 40), realm: (h[2] || '').slice(0, 40), fecha: (h[3] || '').slice(0, 20), list };
  }
  function openRosterImport() {
    const f = $('edF'); if (f) f.dispatchEvent(new Event('input'));
    const m = modal(`<div class="mbody"><h3 style="font-size:24px">Importar roster desde el juego</h3>
      <ol class="steps" style="margin-bottom:14px"><li><span>Instala el addon <b>WG Roster</b> en <code>Interface/AddOns</code>.</span></li><li><span>En el juego escribe <code>/wgroster</code>, pulsa <b>Ctrl + C</b>.</span></li><li><span>Pega el texto aquí abajo.</span></li></ol>
      <div class="field"><textarea id="rosTxt" class="code" rows="7" placeholder="WGR1;Arequipa;…" aria-label="Texto exportado por WG Roster"></textarea></div><div id="rosPrev"></div><p class="err" id="rosErr"></p></div>`);
    const ta = m.querySelector('#rosTxt'); let data = null;
    const draw = () => {
      data = parseWGR(ta.value); const pv = m.querySelector('#rosPrev'); m.querySelector('#rosErr').textContent = ta.value.trim() && !data ? 'El texto no viene de WG Roster. Debe empezar con WGR1;' : '';
      if (!data) { pv.innerHTML = ''; return; }
      const ranks = uniq(data.list.slice().sort((a, b) => a.ri - b.ri).map((x) => x.ri + '|' + x.r));
      pv.innerHTML = `<p><b>${esc(data.guild)}</b> · ${esc(data.realm)} · ${data.list.length} miembros · ${data.list.filter((x) => x.o).length} en línea al exportar</p>
        <p style="color:var(--mute);margin-bottom:6px">¿Qué rangos salen en el roster destacado de la tarjeta?</p><div class="tools" style="margin-bottom:14px">${ranks.map((rk, i) => { const [ri, r] = rk.split('|'); return `<label class="chip"><input type="checkbox" data-rk="${esc(ri)}" ${i < 2 ? 'checked' : ''}> ${esc(r)}</label>`; }).join('')}</div>
        <button class="btn pri" id="rosUse"><i class="fa-solid fa-check"></i>Usar este roster</button>`;
      m.querySelector('#rosUse').onclick = () => {
        const keep = [...m.querySelectorAll('[data-rk]:checked')].map((x) => +x.dataset.rk);
        const it = S.edit; if (!it) return;
        it.rosterFull = data.list; it.miembros = data.list.length; it.rosterTs = Date.now(); it.rosterGuild = data.guild; if (data.realm && !it.servidor) it.servidor = data.realm;
        it.roster = data.list.filter((x) => keep.includes(x.ri)).sort((a, b) => a.ri - b.ri || b.l - a.l).slice(0, 40).map((x) => `${x.n} | ${x.c} | ${x.r}`).join('\n');
        closeModal(); renderEditor($('amain')); toast(`Roster cargado: ${data.list.length} miembros. Pulsa Guardar.`);
      };
    };
    ta.addEventListener('input', draw);
  }
  function rosterSection(it) {
    const L = Array.isArray(it.rosterFull) ? it.rosterFull : []; if (!L.length) return '';
    const comp = {}; L.forEach((x) => { const c = claseOf(x); const k = c[0] || x.c; comp[k] = comp[k] || { n: 0, col: c[2], name: x.c }; comp[k].n++; });
    const arr = Object.values(comp).sort((a, b) => b.n - a.n); const max = arr[0].n;
    return `<h3 style="font-size:20px">Roster completo <span class="badge">${L.length}</span> <small style="color:var(--dim);font-family:var(--body);font-size:13px">sincronizado ${esc(rel(new Date(it.rosterTs || Date.now()).toISOString().slice(0, 10)).toLowerCase())}</small></h3>
      <div class="comp">${arr.map((c) => `<div><span>${esc(c.name)}</span><i style="width:${Math.max(4, c.n / max * 100)}%;background:${c.col}"></i><b>${c.n}</b></div>`).join('')}</div>
      <input class="search" id="rosQ" type="search" placeholder="Buscar en el roster" aria-label="Buscar en el roster" style="width:100%;margin:10px 0">
      <div class="scroll" style="max-height:360px;overflow:auto"><table class="rtable"><thead><tr><th>Nombre</th><th>Nivel</th><th>Clase</th><th>Rango</th></tr></thead><tbody id="rosBody"></tbody></table></div>`;
  }
  function rosterRows(it, q) {
    const L = (it.rosterFull || []).slice().sort((a, b) => a.ri - b.ri || b.l - a.l || a.n.localeCompare(b.n)); const nq = norm(q || '');
    const f = nq ? L.filter((x) => norm(`${x.n} ${x.c} ${x.r}`).includes(nq)) : L;
    return f.slice(0, 300).map((x) => `<tr><td><span class="odot ${x.o ? 'on' : ''}"></span><b style="color:${claseOf(x)[2]}">${esc(x.n)}</b></td><td>${x.l}</td><td>${esc(x.c)}</td><td>${esc(x.r)}</td></tr>`).join('') + (f.length > 300 ? `<tr><td colspan="4" style="color:var(--dim)">Y ${f.length - 300} más. Usa el buscador.</td></tr>` : '');
  }

  /* --- v7: Nuestros juegos --- */
  const gCol = (it) => (/^#[0-9a-f]{3,8}$/i.test(it.color || '') ? it.color : '#38BDF8');
  const gIco = (it) => (/^fa-[a-z0-9-]+$/.test(it.icono || '') ? it.icono : 'fa-gamepad');
  function gamesOf(name) { const n = norm(name); return pub('grupo').filter((g) => { const j = norm(g.juego || ''); return j && (j.includes(n) || n.includes(j) || (n.includes('warcraft') && /wow|warcraft/.test(j)) || (n.includes('counter') && /cs2|counter/.test(j))); }); }
  function renderGames() {
    const el = $('gameGrid'); if (!el) return;
    const L = pub('juego').sort((a, b) => (+a.orden || 99) - (+b.orden || 99) || a.titulo.localeCompare(b.titulo));
    el.innerHTML = L.length ? L.map((it) => { const img = safeImg(it.imagen); const gs = gamesOf(it.titulo);
      return `<article class="gcard" style="--gc:${gCol(it)}" data-open="${esc(it.id)}" tabindex="0" role="button" aria-label="${esc(it.titulo)}">
        <div class="gart">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<div class="gglyph"><i class="fa-solid ${gIco(it)}"></i></div>`}<span class="gprice">${esc(it.modelo || '')}</span></div>
        <div class="gbody"><span class="ggen">${esc(it.genero || '')}</span><h3>${esc(it.titulo)}</h3><p>${esc(it.resumen || '')}</p>
        <div class="gmeta"><span><i class="fa-solid fa-code"></i>${esc(it.desarrollador || '')}</span>${it.lanzamiento ? `<span><i class="fa-regular fa-calendar"></i>${esc(it.lanzamiento)}</span>` : ''}</div>
        ${it.comoJugamos ? `<div class="gwe"><i class="fa-solid fa-users"></i>${esc(it.comoJugamos)}</div>` : ''}${gs.length ? `<div class="gwe"><i class="fa-solid fa-shield-halved"></i>${gs.length === 1 ? esc(gs[0].titulo) : gs.length + ' grupos de la comunidad'}</div>` : ''}</div></article>`; }).join('') : empty('Todavía no hay juegos publicados.');
  }
  function openGame(it) {
    const img = safeImg(it.imagen); const link = safeLink(it.enlace); const gs = gamesOf(it.titulo);
    const ev = upcoming().filter((e) => e.juego && (norm(e.juego).includes(norm(it.titulo)) || norm(it.titulo).includes(norm(e.juego)))).slice(0, 3);
    const facts = [['Desarrollador', it.desarrollador], ['Género', it.genero], ['Lanzamiento', it.lanzamiento], ['Plataformas', it.plataformas], ['Precio', it.modelo]].filter((x) => x[1]);
    modal(`<div class="gwin" style="--gc:${gCol(it)}">
      <div class="ghead"><div class="gcrest">${img ? `<img src="${esc(img)}" alt="">` : `<i class="fa-solid ${gIco(it)}"></i>`}</div>
      <div class="gtitle"><span class="badge">${esc(it.genero || 'Juego')}</span><h2>${esc(it.titulo)}</h2><p>${esc(it.resumen || '')}</p></div>
      <div class="gacts">${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>Sitio oficial</a>` : ''}</div></div>
      <div class="gpane"><div class="ggrid"><div>
        ${it.comoJugamos ? `<div class="gbox"><h4>Cómo lo jugamos</h4><p style="margin:0">${esc(it.comoJugamos)}</p></div>` : ''}
        ${it.cuerpo ? `<div class="prose">${md(it.cuerpo)}</div>` : ''}
        ${gs.length ? `<div class="gbox"><h4>Grupos de la comunidad</h4>${gs.map((g) => `<button class="glink" data-open="${esc(g.id)}"><i class="fa-solid fa-shield-halved"></i><span><b>${esc(g.titulo)}</b><small>${esc([g.servidor, g.reclutando ? 'Reclutando' : ''].filter(Boolean).join(' · '))}</small></span><i class="fa-solid fa-arrow-right"></i></button>`).join('')}</div>` : ''}
        ${ev.length ? `<div class="gbox"><h4>Próximos eventos</h4>${ev.map((e) => evCard(e)).join('')}</div>` : ''}
      </div><aside><div class="gbox"><h4>Ficha</h4><dl class="apdl">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></aside></div></div></div>`, 'wide');
    S.modalId = it.id;
    onModalClose = () => { S.modalId = null; if (location.hash === '#ver-' + it.id) history.replaceState(null, '', '#juegos'); };
  }

  /* --- v7: ventana de hermandad --- */
  function openGuild(it) {
    const img = safeImg(it.imagen); const link = safeLink(it.enlace); const L = Array.isArray(it.rosterFull) ? it.rosterFull : [];
    const col = it.marca === 'pathwatch' ? '#F59E0B' : /hots|heroes/i.test(it.juego) ? '#38BDF8' : /cs|counter/i.test(it.juego) ? '#FFB95F' : '#C81E2B';
    const icon = /hots|heroes/i.test(it.juego) ? 'fa-bolt' : /cs|counter/i.test(it.juego) ? 'fa-crosshairs' : it.marca === 'pathwatch' ? 'fa-fire' : 'fa-shield-halved';
    const pc = progPct(it.progreso);
    const lead = L.length ? WGRosterUI.leaders(L, 12) : [];
    const ros = parseRoster(it.roster);
    const facts = [['Juego', it.juego], ['Reino o servidor', it.servidor], ['Horario', it.horario], ['Miembros', it.miembros || (L.length || '')], ['Buscamos', it.roles]].filter((x) => x[1]);
    modal(`<div class="gwin" style="--gc:${col}">
      <div class="ghead"><div class="gcrest">${img ? `<img src="${esc(img)}" alt="Escudo de ${esc(it.titulo)}">` : `<i class="fa-solid ${icon}"></i>`}</div>
        <div class="gtitle"><span class="badge">${esc(it.juego || 'Hermandad')}</span>${it.reclutando ? ' <span class="badge ok"><i class="fa-solid fa-user-plus"></i>Reclutando</span>' : ''}<h2>${esc(it.titulo)}</h2><p>${esc([it.servidor, L.length ? L.length + ' miembros' : (it.miembros ? it.miembros + ' miembros' : ''), it.horario].filter(Boolean).join(' · '))}</p></div>
        <div class="gacts">${it.reclutando ? `<button class="btn red" data-apply="${esc(it.id)}"><i class="fa-solid fa-scroll"></i>Postular</button>` : ''}${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener"><i class="fa-solid fa-door-open"></i>Unirme</a>` : ''}</div></div>
      <div class="gtabs" role="tablist"><button role="tab" aria-selected="true" data-gt="res">Resumen</button>${L.length ? `<button role="tab" aria-selected="false" data-gt="ros">Roster <span class="badge">${L.length}</span></button>` : ''}</div>
      <div class="gpane" data-gp="res"><div class="ggrid"><div>
        ${it.resumen ? `<p class="glead">${esc(it.resumen)}</p>` : ''}
        ${it.progreso ? `<div class="gbox"><h4>Progreso</h4><div class="prog"><span><b>${esc(it.progreso)}</b>${pc != null ? `<span>${pc}%</span>` : ''}</span>${pc != null ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}</div></div>` : ''}
        ${it.cuerpo ? `<div class="prose">${md(it.cuerpo)}</div>` : ''}
        ${L.length ? `<div class="gbox"><h4>Composición</h4><div id="gMini"></div><button class="btn sm ghost" data-gt="ros" style="margin-top:8px">Ver el roster completo <i class="fa-solid fa-arrow-right"></i></button></div>` : ''}
      </div><aside>
        <div class="gbox"><h4>Datos</h4><dl class="apdl">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
        ${lead.length ? `<div class="gbox"><h4>Liderazgo</h4><div class="glead-list">${lead.map((x) => { const c = WGRosterUI.claseOf(x); return `<div style="--cc:${c.col}">${WGRosterUI.classIcon(c, true)}<b>${WGRosterUI.raceIcon(WGRosterUI.raceOf(x))}${esc(x.n)}</b><small>${esc(x.r)}</small></div>`; }).join('')}</div></div>`
          : ros.length ? `<div class="gbox"><h4>Roster destacado</h4><div class="roster">${ros.slice(0, 10).map((r) => `<div><span class="av" style="background:${avColor(r[0])}">${esc(r[0].slice(0, 1).toUpperCase())}</span><span>${esc(r[0])} <small>${esc(r[1] || '')}</small></span><small>${esc(r[2] || '')}</small></div>`).join('')}</div></div>` : ''}
      </aside></div></div>
      ${L.length ? '<div class="gpane hide" data-gp="ros"><div id="gRoster"></div></div>' : ''}
    </div>`, 'wide');
    S.modalId = it.id;
    onModalClose = () => { S.modalId = null; if (location.hash === '#ver-' + it.id) history.replaceState(null, '', '#hermandades'); };
    const mini = $('gMini');
    if (mini) { const comp = {}; L.forEach((x) => { const c = WGRosterUI.claseOf(x); comp[c.k] = comp[c.k] || Object.assign({ cnt: 0 }, c); comp[c.k].cnt++; }); const arr = Object.values(comp).sort((a, b) => b.cnt - a.cnt); mini.innerHTML = `<div class="gmini">${arr.map((c) => `<span style="--cc:${c.col};flex:${c.cnt}" title="${esc(c.n)}: ${c.cnt}"></span>`).join('')}</div><div class="gmini-leg">${arr.map((c) => `<span style="--cc:${c.col}"><i></i>${esc(c.n)} <b>${c.cnt}</b></span>`).join('')}</div>`; }
    let drawn = false;
    document.querySelectorAll('#mod [data-gt]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.gt;
      document.querySelectorAll('#mod .gtabs [data-gt]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.gt === k)));
      document.querySelectorAll('#mod [data-gp]').forEach((p) => p.classList.toggle('hide', p.dataset.gp !== k));
      if (k === 'ros' && !drawn) { drawn = true; WGRosterUI.render($('gRoster'), L, { ts: it.rosterTs }); }
    }));
  }

  /* --- v5: widget de Discord (miembros en línea) --- */
  S.dw = null; let dwTimer = null, dwId = '';
  function wireDiscordWidget() {
    const id = String(site().discordId || '').trim(); if (!B.canFetch || !/^\d{15,22}$/.test(id) || id === dwId) return;
    dwId = id; clearInterval(dwTimer);
    const load = () => fetch(`https://discord.com/api/guilds/${id}/widget.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { S.dw = d; renderDW(); }).catch(() => {});
    load(); dwTimer = setInterval(load, 120000);
  }
  function renderDW() {
    const box = $('dwBox'); if (!box) return; const d = S.dw;
    if (!d) { box.innerHTML = ''; return; }
    const mem = (d.members || []).slice(0, 14);
    const inv = safeLink(d.instant_invite);
    box.innerHTML = `<div class="dw"><div class="dwh"><i class="fa-brands fa-discord"></i><b>${esc(d.name || 'Discord')}</b><span class="badge ok"><span class="odot on"></span>${+d.presence_count || 0} en línea</span></div>
      <div class="dwm">${mem.map((x) => `<span title="${esc(x.username || '')}">${safeLink(x.avatar_url) ? `<img src="${esc(x.avatar_url)}" alt="">` : esc(String(x.username || '?').slice(0, 1))}</span>`).join('')}</div>${inv && !safeLink(site().discord) ? `<a class="btn sm" href="${esc(inv)}" target="_blank" rel="noopener">Entrar</a>` : ''}</div>`;
  }

  /* --- v5: enviar roster y eventos a Discord (lo pulsa el admin) --- */
  async function postDiscordBody(body) {
    const url = (S.priv.discord || {}).url; if (!okHook(url)) throw new Error('Configura el webhook primero');
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ username: 'Comunidad Wargames' }, body)) });
    if (!r.ok) throw new Error('Discord respondió ' + r.status);
  }
  function rosterEmbed(g) {
    const L = g.rosterFull || []; const comp = {}; L.forEach((x) => { const k = x.c || '?'; comp[k] = (comp[k] || 0) + 1; });
    const lines = Object.entries(comp).sort((a, b) => b[1] - a[1]).map(([c, n]) => `**${c}:** ${n}`).join('\n');
    return { embeds: [{ title: `Roster de ${g.titulo}`.slice(0, 250), description: `${L.length} miembros${g.progreso ? ' · Progreso: ' + g.progreso : ''}\n\n${lines}`.slice(0, 3900), color: 0xC81E2B, url: location.origin + location.pathname + '#ver-' + g.id, footer: { text: 'Sincronizado ' + new Date(g.rosterTs || Date.now()).toLocaleDateString('es-PE') } }] };
  }
  function eventsEmbed() {
    const ev = upcoming().slice(0, 6);
    return { embeds: [{ title: 'Próximos eventos de la Comunidad Wargames', color: 0x38BDF8, description: ev.map((e) => { const p = evParts(e); const su = signups(e.id); return `**${e.titulo}**\n${p ? `${p.dia} ${p.d} ${p.mes}, ${p.hora} (Perú)` : ''}${e.juego ? ' · ' + e.juego : ''}\nApuntados: ${su.tanque.length} tanques, ${su.sanador.length} sanadores, ${su.dps.length} DPS`; }).join('\n\n').slice(0, 3900) || 'No hay eventos programados.', url: location.origin + location.pathname + '#eventos' }] };
  }

  /* --- Clics de las funciones nuevas --- */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-dl],[data-rate],[data-sign],[data-comsend],[data-comdel],[data-prof],[data-myprof],[data-apply],[data-apset],[data-apdel],[data-clip],[data-clipsend],[data-clipok],[data-clipno],[data-clipdel],[data-live],[data-hooksave],[data-hooktest],[data-dsend],[data-rosterimp],[data-genkey],[data-synccopy]');
    if (!t) return; const d = t.dataset;
    if (d.dl) { const v = myMap('votos')[d.dl] || {}; if (canAct() && !v.d) setMark('votos', d.dl, Object.assign({}, v, { d: 1 })); return; }
    if (d.rate) { const id = S.modalId; const v = myMap('votos')[id] || {}; if (await setMark('votos', id, Object.assign({}, v, { e: +d.rate }))) toast('¡Gracias por tu voto!'); return; }
    if ('sign' in d) { const ok = await setMark('asistencia', S.modalId, d.sign || null); if (ok) toast(d.sign ? '¡Te apuntaste!' : 'Quitaste tu inscripción'); return; }
    if (d.comsend) { const tx = ($('mComIn') || {}).value || ''; if (!tx.trim()) return; if (!canAct()) return needLogin(); try { await B.setDoc('comentarios', 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), { item: d.comsend, uid: S.me.id, texto: tx.trim().slice(0, 600), ts: Date.now(), nombre: extraName() }); $('mComIn').value = ''; } catch (x) { toast('No se pudo comentar'); } return; }
    if (d.comdel) { if (await confirmBox('El comentario se borrará para todos.', 'Borrar')) { try { await B.delDoc('comentarios', d.comdel); toast('Comentario borrado'); } catch (x) { toast('No se pudo borrar'); } } return; }
    if (d.prof) { e.preventDefault(); openProfile(d.prof); return; }
    if ('myprof' in d) { if (!S.me) return needLogin(); editProfile(); return; }
    if ('apply' in d) { openApply(d.apply); return; }
    if (d.apset) { const p = S.postus.find((x) => x.id === d.apset); if (!p) return; try { await B.setDoc('postulaciones', p.id, Object.assign({}, p, { id: undefined, _owner: undefined, estado: d.v })); toast(d.v === 'aprobada' ? 'Postulación aprobada' : 'Postulación rechazada'); } catch (x) { toast('No se pudo actualizar'); } return; }
    if (d.apdel) { if (await confirmBox('La postulación se borrará.', 'Borrar')) { try { await B.delDoc('postulaciones', d.apdel); } catch (x) { toast('No se pudo borrar'); } } return; }
    if (d.clip) { openClip(d.clip); return; }
    if ('clipsend' in d) { openSubmitClip(); return; }
    if (d.clipok) { const g = S.envios.find((x) => x.id === d.clipok); if (!g) return; try { await B.setDoc('galeria', g.id, { uid: g.uid, titulo: g.titulo, url: g.url, ts: g.ts, nombre: g.nombre, aprobado: Date.now() }); await B.delDoc('envios', g.id); toast('Publicado en la galería'); } catch (x) { toast('No se pudo aprobar'); } return; }
    if (d.clipno) { if (await confirmBox('El envío se descartará.', 'Rechazar')) { try { await B.delDoc('envios', d.clipno); } catch (x) { toast('No se pudo rechazar'); } } return; }
    if (d.clipdel) { if (await confirmBox('Se quitará de la galería.', 'Quitar')) { try { await B.delDoc('galeria', d.clipdel); } catch (x) { toast('No se pudo quitar'); } } return; }
    if (d.live) { const s = Object.assign({}, site()); const u = ($('lvU') || {}).value || ''; if (d.live === '1' && u && !safeLink(u)) return toast('El enlace debe empezar con https://'); if (d.live === '1') Object.assign(s, { vivoOn: true, vivoUrl: u.trim(), vivoTitulo: (($('lvT') || {}).value || '').trim(), vivoDesde: Date.now() }); else s.vivoOn = false; try { await B.saveSite(s); toast(d.live === '1' ? '¡Estás en vivo!' : 'Directo terminado'); } catch (x) { toast('No se pudo guardar'); } return; }
    if ('hooksave' in d) { const u = $('dhU').value.trim(); if (u && !okHook(u)) { $('dhErr').textContent = 'La URL debe ser un webhook de Discord (https://discord.com/api/webhooks/…).'; return; } try { if (u) await B.setDoc('privado', 'discord', { url: u, ts: Date.now() }); else await B.delDoc('privado', 'discord'); toast('Webhook guardado'); } catch (x) { $('dhErr').textContent = 'No se pudo guardar.'; } return; }
    if (d.dsend) { try { if (d.dsend === 'eventos') await postDiscordBody(eventsEmbed()); else { const g = S.items.find((i) => i.id === ($('dsG') || {}).value); if (!g) return toast('Elige una hermandad con roster sincronizado'); await postDiscordBody(rosterEmbed(g)); } toast('Enviado a Discord'); } catch (x) { toast(x.message || 'No se pudo enviar a Discord'); } return; }
    if ('rosterimp' in d) { openRosterImport(); return; }
    if ('genkey' in d) { if ((S.priv.sync || {}).clave && !(await confirmBox('La clave anterior dejará de funcionar en WG Sync.', 'Generar otra'))) return; const a = new Uint8Array(24); crypto.getRandomValues(a); const k = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); try { await B.setDoc('privado', 'sync', { clave: k, ts: Date.now() }); toast('Clave generada'); } catch (x) { toast('No se pudo guardar la clave'); } return; }
    if ('synccopy' in d) { copy(S.priv.sync.clave, 'Clave copiada'); return; }
    if ('hooktest' in d) { try { await postDiscord(null, null, true); toast('Mensaje de prueba enviado a Discord'); } catch (x) { toast(x.message || 'No se pudo enviar a Discord'); } return; }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'mComIn') { e.preventDefault(); const b = document.querySelector('[data-comsend]'); b && b.click(); } });


  /* ---------- Buscador con sugerencias ---------- */
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function openSearch() {
    const m = modal(`<div class="mbody"><h3 style="font-size:22px">Buscar en la comunidad</h3><div class="gsearch" style="max-width:none"><i class="fa-solid fa-magnifying-glass"></i><input id="gsIn" type="search" autocomplete="off" placeholder="Addons, WeakAuras, guías, eventos, artículos…" aria-label="Buscar" aria-controls="gsList"><kbd>Esc</kbd></div><div class="sugg" id="gsList" role="listbox" style="position:static;margin-top:8px;min-width:0"></div></div>`, 'sm');
    const inp = m.querySelector('#gsIn'), list = m.querySelector('#gsList'); let sel = 0, hits = [];
    const draw = () => {
      const q = norm(inp.value.trim());
      const pool = S.items.filter((i) => i.estado === 'publicado');
      hits = (q ? pool.filter((i) => norm(`${i.titulo} ${i.resumen} ${i.categoria || ''} ${i.juego || ''} ${i.version || ''} ${(TIPOS[i.tipo] || {}).n || ''} ${(TIPOS[i.tipo] || {}).s || ''}`).includes(q)) : pool.slice().sort(order)).slice(0, 8);
      sel = Math.min(sel, Math.max(0, hits.length - 1));
      list.innerHTML = hits.length ? hits.map((i, k) => `<button role="option" class="${k === sel ? 'sel' : ''}" data-gs="${esc(i.id)}"><i class="fa-solid ${(TIPOS[i.tipo] || TIPOS.post).icon}"></i><span>${esc(i.titulo)}<br><small>${esc(i.resumen || '')}</small></span><small>${esc((TIPOS[i.tipo] || {}).s || '')}</small></button>`).join('') : '<div class="none">Sin resultados. Prueba con otra palabra.</div>';
    };
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, hits.length - 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); }
      else if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); const id = hits[sel].id; closeModal(); history.replaceState(null, '', '#ver-' + id); openItem(id); }
    });
    list.addEventListener('click', (e) => { const b = e.target.closest('[data-gs]'); if (!b) return; const id = b.dataset.gs; closeModal(); history.replaceState(null, '', '#ver-' + id); openItem(id); });
    draw(); setTimeout(() => inp.focus(), 40);
  }
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('mod')) openSearch(); } else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && !$('mod')) { e.preventDefault(); openSearch(); } });

  /* ---------- Enrutador ---------- */
  function route() {
    const h = location.hash.slice(1);
    const isAdmin = h === 'panel';
    $('site').classList.toggle('hide', isAdmin); $('adminView').classList.toggle('hide', !isAdmin);
    document.querySelector('footer').classList.toggle('hide', isAdmin); $('fab').classList.toggle('hide', isAdmin);
    $('nav').classList.remove('open');
    document.querySelectorAll('.nav a, .bottombar a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + h));
    if (isAdmin) { adminShell(); window.scrollTo(0, 0); return; }
    if (h === 'chat') { openChat(); return; }
    if (h === 'privacidad') { modal(`<div class="mbody prose"><h2>Política de privacidad</h2>${md(site().privacidad || '')}</div>`); onModalClose = () => { if (location.hash === '#privacidad') history.replaceState(null, '', '#inicio'); }; return; }
    if (h.startsWith('ver-')) { if (S.items.some((i) => i.id === h.slice(4))) openItem(h.slice(4)); return; }
    if (SECS.includes(h)) { const s = $(h); s && s.scrollIntoView(); }
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', async (e) => {
    const p2 = e.target.closest('[data-p2pnew],[data-p2pjoin],[data-p2pleave],[data-p2pcopy]');
    if (p2) { const d2 = p2.dataset; if ('p2pnew' in d2) p2pStart(); else if ('p2pjoin' in d2) p2pStart($('p2pCode').value); else if ('p2pleave' in d2) { p2pLeave(); P2P.status = ''; renderMsgs(); } else copy(P2P.code, 'Código copiado'); return; }
    const t = e.target.closest('[data-open],[data-copy],[data-f],[data-canal],[data-del],[data-auth],[data-tab],[data-new],[data-edit],[data-pub],[data-star],[data-rm],[data-cancel],[data-save],[data-savesite],[data-seed],[data-exp],[data-imp],[data-clear],[data-openchat],[data-go]');
    if (!t) return;
    const d = t.dataset;
    if (d.open) { e.preventDefault(); history.replaceState(null, '', '#ver-' + d.open); openItem(d.open); }
    else if (d.copy) { const it = S.items.find((i) => i.id === d.copy); if (it) copy(it.wa, 'WeakAura copiada. En el juego: /wa → Importar → pegar'); }
    else if (d.f) { S.f[d.f] = d.v; renderSite(); }
    else if (d.canal) { S.canal = d.canal; renderChans(); if (d.canal === 'p2p') renderMsgs(); else subscribeChat(); renderGate(); }
    else if (d.del) { if (await confirmBox('Este mensaje se borrará para todos.', 'Borrar')) { try { await B.deleteMsg(d.del); } catch (x) { toast('No se pudo borrar'); } } }
    else if ('auth' in d) openAuth('in');
    else if (d.tab) { S.tab = d.tab; S.edit = null; listQ = ''; adminShell(); }
    else if (d.new) { S.tab = d.new; S.edit = { tipo: d.new, estado: 'publicado', fecha: today(), marca: 'wargames', temporada: d.new === 'episodio' ? 1 : undefined }; adminShell(); }
    else if (d.edit) { const it = S.items.find((i) => i.id === d.edit); if (it) { S.edit = Object.assign({}, it); renderTab(); window.scrollTo(0, 0); } }
    else if (d.pub || d.star) { const it = S.items.find((i) => i.id === (d.pub || d.star)); if (!it) return; const n = Object.assign({}, it); if (d.pub) n.estado = it.estado === 'publicado' ? 'borrador' : 'publicado'; else n.destacado = !it.destacado; try { await B.saveItem(n); toast(d.pub ? (n.estado === 'publicado' ? 'Publicado' : 'Oculto como borrador') : (n.destacado ? 'Destacado' : 'Ya no está destacado')); } catch (x) { toast('No se pudo guardar'); } }
    else if (d.rm) { const it = S.items.find((i) => i.id === d.rm); if (it && await confirmBox(`"${it.titulo}" se eliminará para siempre.`, 'Eliminar')) { try { await B.deleteItem(it.id); toast('Eliminado'); } catch (x) { toast('No se pudo eliminar'); } } }
    else if ('cancel' in d) { S.edit = null; renderTab(); }
    else if ('save' in d) saveEdit();
    else if ('savesite' in d) saveSiteForm();
    else if ('seed' in d) importData({ items: SEED.items }, 'Cargar ejemplos');
    else if ('exp' in d) copy($('expTxt').value, 'Respaldo copiado');
    else if ('imp' in d) { try { await importData(JSON.parse($('impTxt').value)); } catch (x) { $('impErr').textContent = 'El texto no es un respaldo válido.'; } }
    else if ('clear' in d) { const n = (CANALES.find((c) => c[0] === S.canal) || [])[1]; if (await confirmBox(`Se borrarán todos los mensajes de # ${n}.`, 'Vaciar canal')) { try { await B.clearChat(S.canal); toast('Canal vaciado'); } catch (x) { toast('No se pudo vaciar'); } } }
    else if ('openchat' in d) openChat();
    else if (d.go) location.hash = d.go;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('mod')) closeModal(); else if (S.chatOpen) closeChat(); } });
  $('addonQ').addEventListener('input', (e) => { S.q.addon = e.target.value; renderSite(); $('addonQ').focus(); });
  $('waQ').addEventListener('input', (e) => { S.q.weakaura = e.target.value; renderSite(); $('waQ').focus(); });
  $('burger').onclick = () => $('nav').classList.toggle('open');
  $('searchBtn').onclick = openSearch; $('bbSearch').onclick = openSearch; $('bbChat').onclick = openChat;
  $('bbMenu').onclick = () => { $('nav').classList.toggle('open'); window.scrollTo({ top: 0 }); };
  $('authBtn').onclick = () => openAuth('in');
  $('chatBtn').onclick = openChat; $('fab').onclick = openChat; $('chatX').onclick = closeChat;
  const rail = $('rail'); const step = () => Math.max(260, rail.clientWidth * 0.8);
  $('railPrev').onclick = () => rail.scrollBy({ left: -step(), behavior: 'smooth' });
  $('railNext').onclick = () => rail.scrollBy({ left: step(), behavior: 'smooth' });
  rail.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') $('railNext').click(); if (e.key === 'ArrowLeft') $('railPrev').click(); });
  window.addEventListener('hashchange', route);

  /* ---------- Brasas del hero ---------- */
  (function embers() {
    const c = $('embers'); const ctx = c.getContext('2d'); if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let W, H, ps = [], vis = true;
    const size = () => { W = c.width = c.clientWidth * devicePixelRatio; H = c.height = c.clientHeight * devicePixelRatio; };
    const ro = new ResizeObserver(size); ro.observe(c);
    const io = new IntersectionObserver((en) => { vis = en[0].isIntersecting; }); io.observe(c);
    const mk = () => ({ x: Math.random() * W, y: H + 10, r: (Math.random() * 2 + .6) * devicePixelRatio, vy: -(Math.random() * .7 + .25) * devicePixelRatio, vx: (Math.random() - .5) * .4, l: 0, m: 300 + Math.random() * 400, h: Math.random() < .8 ? 8 + Math.random() * 25 : 200 });
    const tick = () => {
      requestAnimationFrame(tick); if (!vis || !W) return;
      if (ps.length < 70) ps.push(mk());
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.x += p.vx + Math.sin(p.l / 30) * .3; p.y += p.vy; p.l++;
        const a = Math.max(0, 1 - p.l / p.m);
        ctx.fillStyle = `hsla(${p.h},95%,60%,${a * .8})`; ctx.shadowColor = `hsla(${p.h},95%,55%,${a})`; ctx.shadowBlur = 8 * devicePixelRatio;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      }
      ps = ps.filter((p) => p.l < p.m && p.y > -10);
    };
    tick();
  })();

  /* ---------- Efectos ---------- */
  setInterval(() => { document.querySelectorAll('[data-cd]').forEach((x) => { const v = countdown(+x.dataset.cd); if (x.textContent !== v) x.textContent = v; }); }, 1000);
  let counted = false;
  function countUp() {
    if (counted || !S.loaded) return; counted = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('#stats b').forEach((b) => { const end = +b.textContent || 0; const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / 1200); b.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
  }
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('js-reveal');
    const rio = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); rio.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('section.band .wrap, .pw .wrap').forEach((w) => { w.classList.add('reveal'); rio.observe(w); });
  }
  (function tilt() {
    const sg = $('sigil'); if (!sg || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sg.parentElement.addEventListener('pointermove', (e) => { const r = sg.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; sg.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`; });
    sg.parentElement.addEventListener('pointerleave', () => { sg.style.transform = ''; });
  })();

  /* ---------- Arranque ---------- */
  renderSite(); renderChans(); renderPeers(); renderAuth(); route();
  const hot = window.claude && window.claude.hot;
  if (hot) {
    hot.snapshot(() => ({ chat: S.chatDraft, edit: S.edit, tab: S.tab }));
    hot.ready((d) => { if (!d) return; if (d.chat) { $('chatIn').value = d.chat; S.chatDraft = d.chat; } if (d.tab) S.tab = d.tab; if (d.edit && location.hash === '#panel') { S.edit = d.edit; } });
  }
  const loadTimer = setTimeout(() => { if (!S.loaded) { S.loaded = true; S.offline = true; S.items = SEED.items.slice(); renderSite(); toast('No se pudo conectar con la base de datos. Mostrando contenido de ejemplo.'); } }, 12000);
  B.init().then((ok) => {
    B.onAuth((me) => { S.me = me; renderAuth(); if (location.hash === '#panel') adminShell(); renderMsgs(); refreshModal(); });
    wireCommunity();
    B.onPeers((list) => { S.peers = list || []; const ids = uniq(S.peers.filter((p) => !p.name && !S.names[p.id]).map((p) => p.id)); if (ids.length && B.kind === 'claude') B.names(ids).then((m) => { Object.assign(S.names, m); renderPeers(); }); renderPeers(); });
    if (B.kind === 'claude' && !ok) { clearTimeout(loadTimer); S.loaded = true; S.offline = true; S.items = SEED.items.slice(); renderSite(); renderGate(); return; }
    B.watchItems((items, meta) => {
      if (items === null) return;
      if (meta && meta.fromCache && !items.length) return;
      clearTimeout(loadTimer); S.loaded = true; S.offline = false; S.items = items;
      renderSite(); countUp(); if (location.hash === '#panel') { if (!S.edit) adminShell(); } else if (location.hash.startsWith('#ver-') && !$('mod')) route();
    }, () => { clearTimeout(loadTimer); S.loaded = true; renderSite(); });
    B.watchSite((s) => { if (s === null) return; S.site = s || {}; renderSite(); });
  }).catch((x) => { console.error(x); clearTimeout(loadTimer); S.loaded = true; S.offline = true; S.items = SEED.items.slice(); renderSite(); toast('No se pudo conectar con la base de datos. Revisa js/config.js.'); });
}
