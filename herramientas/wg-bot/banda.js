// Botín y fallos de las bandas de Eternal Reapers. Un mensaje por jefe, que se va completando.
// Los datos los envía el addon WG Roster (Banda.lua); aquí solo se ordenan y se publican.
const fs = require('fs');
const path = require('path');
const ARCHIVO = path.join(__dirname, 'banda-estado.json'), HISTORIAL = path.join(__dirname, 'fallos.json');
const VIVE = 3 * 36e5; // un jefe se sigue completando durante tres horas
const CLASE = { WARRIOR: 'guerrero', PALADIN: 'paladin', DEATHKNIGHT: 'dk', HUNTER: 'cazador', SHAMAN: 'chaman', ROGUE: 'picaro', DRUID: 'druida', MAGE: 'mago', PRIEST: 'sacerdote', WARLOCK: 'brujo' };
const limpio = (t) => String(t || '').replace(/\uFFFD/g, '').replace(/([\\*_~`|>#[\]()<])/g, '\\$1').replace(/@/g, '@\u200b');
const leer = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (x) { return d; } };

// WGB1~tipo~hermandad~n~campos -> {tipo:'banda',que,gremio,campos,clave}
function leerBanda(texto) {
  const c = texto.split('~'); if (c[0] !== 'WGB1' || !/^[ORGEFX]$/.test(c[1] || '') || c.length < 5) return null;
  return { que: c[1], gremio: c[2], campos: c.slice(4), clave: c[1] + '~' + c.slice(4).join('~') };
}

function crear({ canalBotin, canalFallos, icono, alEnviar = () => {} }) {
  const est = Object.assign({ botin: [], fallos: [] }, leer(ARCHIVO, {})); let guardar = false, ocupado = false;
  let historial = leer(HISTORIAL, []);
  const grupo = (L, jefe, sitio, crea = true) => {
    const h = Date.now(); let g = L.filter((x) => x.jefe === jefe && x.sitio === sitio && h - x.h < VIVE).pop();
    if (!g && crea) { g = { jefe, sitio, h, inicio: h, L: [] }; L.push(g); while (L.length > 40) L.shift(); }
    return g;
  };
  const toca = (g) => { g.h = Date.now(); g.sucio = true; guardar = true; };
  const buscar = (id, vale) => { const h = Date.now(); for (const g of est.botin.slice().reverse()) { if (h - g.h > VIVE) continue; const o = g.L.find((x) => x.id === id && vale(x)); if (o) return [g, o]; } return []; };

  function recibir(r) {
    const c = r.campos;
    if (r.que === 'O') {
      const [jefe, sitio, id, n, q, nombre] = c; const g = grupo(est.botin, jefe, sitio); let o = g.L.find((x) => x.id === id);
      if (!o) { o = { id, q: +q, nombre, n: 0, a: [] }; g.L.push(o); } o.n = Math.max(o.n, +n || 1); toca(g);
    } else if (r.que === 'R') {
      const [quien, sitio, jefe, id, n, q, nombre] = c;
      let [g, o] = buscar(id, (x) => x.a.some((y) => y.quien === quien && !y.dado)); // ya se sabía que lo ganó
      if (o) { o.a.find((y) => y.quien === quien && !y.dado).dado = true; return toca(g); }
      [g, o] = buscar(id, (x) => x.a.reduce((s, y) => s + (y.n || 1), 0) < x.n);
      // Todo adjudicado y sin entregar: quien reparte lo ha cogido para dárselo luego al ganador
      if (!o && buscar(id, (x) => x.a.some((y) => y.via && !y.dado))[1]) return;
      if (!o) { g = grupo(est.botin, jefe, sitio); o = { id, q: +q, nombre, n: 0, a: [] }; g.L.push(o); o.n = +n || 1; }
      o.a.push({ quien, n: +n || 1, dado: true }); toca(g);
    } else if (r.que === 'G') {
      const [quien, id, tirada, cat] = c; const gana = { quien, n: 1, via: [cat, tirada].filter(Boolean).join(' ') || 'ganó' };
      let [g, o] = buscar(id, (x) => x.a.some((y) => y.quien === quien && !y.via));
      if (o) { o.a.find((y) => y.quien === quien && !y.via).via = gana.via; return toca(g); }
      [g, o] = buscar(id, (x) => x.a.reduce((s, y) => s + (y.n || 1), 0) < x.n);
      if (o) { o.a.push(gana); return toca(g); }
      [g, o] = buscar(id, (x) => x.a.some((y) => !y.via)); // lo tenía guardado quien reparte
      if (o) { o.a[o.a.findIndex((y) => !y.via)] = gana; toca(g); }
    } else if (r.que === 'E') { // entregado, también por comercio
      const [quien, id] = c; const [g, o] = buscar(id, (x) => x.a.some((y) => y.quien === quien && !y.dado));
      if (o) { o.a.find((y) => y.quien === quien && !y.dado).dado = true; toca(g); }
    } else if (r.que === 'F') {
      const [eid, quien, clase, jefe, sitio, pts, regla, nota] = c;
      const g = grupo(est.fallos, jefe, sitio); const ya = est.fallos.flatMap((x) => x.L.map((f) => [x, f])).find(([, f]) => f.eid === eid);
      if (ya) { ya[1].pts = +pts || 0; toca(ya[0]); } else { g.L.push({ eid, quien, clase, pts: +pts || 0, regla, nota }); toca(g); }
      const h = historial.find((x) => x.eid === eid); if (h) h.pts = +pts || 0; else historial.push({ eid, quien, clase, jefe, sitio, pts: +pts || 0, regla, t: Date.now() });
      historial = historial.slice(-5000); fs.writeFileSync(HISTORIAL, JSON.stringify(historial));
    } else if (r.que === 'X') { // fallo anulado en el juego
      est.fallos.forEach((g) => { const n = g.L.length; g.L = g.L.filter((f) => f.eid !== c[0]); if (g.L.length !== n) toca(g); });
      historial = historial.filter((x) => x.eid !== c[0]); fs.writeFileSync(HISTORIAL, JSON.stringify(historial));
    }
  }

  const cortar = (L) => { let d = '', k = 0; for (const l of L) { if (d.length + l.length > 3900) break; d += l + '\n'; k++; } return d + (k < L.length ? `…y ${L.length - k} más.` : ''); };
  const pie = (g) => ({ footer: { text: 'Eternal Reapers · se actualiza solo' }, timestamp: new Date(g.inicio).toISOString() });
  const tarjetaBotin = (g) => ({ color: g.L.some((o) => o.q === 5) ? 0xff8000 : 0xa335ee, title: `📦 ${g.jefe} · ${g.sitio}`, ...pie(g),
    description: cortar(g.L.map((o) => {
      const A = o.a.map((y) => `**${limpio(y.quien)}**${y.n > 1 ? ' x' + y.n : ''}${y.via ? ` (${limpio(y.via)})` : ''}${y.dado ? ' ✅' : ''}`); const faltan = o.n - o.a.reduce((s, y) => s + (y.n || 1), 0);
      return `${o.q === 5 ? '🟠' : '🟣'} [${limpio(o.nombre)}](https://www.wowhead.com/wotlk/es/item=${encodeURIComponent(o.id)})${o.n > 1 ? ' x' + o.n : ''} → ${A.join(', ')}${A.length && faltan > 0 ? ', ' : ''}${faltan > 0 ? '*por repartir*' : ''}`;
    })) });
  const tarjetaFallos = (g) => {
    const P = new Map(); g.L.forEach((f) => { if (!P.has(f.quien)) P.set(f.quien, []); P.get(f.quien).push(f); });
    const S = [...P.entries()].map(([q, L]) => ({ q, L, pts: L.reduce((s, f) => s + f.pts, 0) })).sort((a, b) => b.pts - a.pts || a.q.localeCompare(b.q));
    return { color: 0xe11d48, title: `⚠️ Fallos en ${g.jefe} · ${g.sitio}`, ...pie(g),
      description: S.length ? cortar(S.map((x) => `${icono('clase_' + CLASE[x.L[0].clase]) || '•'} **${limpio(x.q)}** (−${x.pts})\n${x.L.map((f) => `　${limpio(f.regla)}${f.nota ? ` · ${limpio(f.nota)}` : ''}`).join('\n')}`)) : 'Sin fallos: los que había se anularon.' };
  };

  async function publicar() {
    if (ocupado) return; ocupado = true;
    try {
      for (const [canal, L, pinta, n] of [[canalBotin, est.botin, tarjetaBotin, 'Botín'], [canalFallos, est.fallos, tarjetaFallos, 'Fallos']]) {
        if (!canal) continue;
        for (const g of L.filter((x) => x.sucio)) {
          g.sucio = false; const cuerpo = { embeds: [pinta(g)], allowedMentions: { parse: [] } };
          try {
            const m = g.msg ? await canal.messages.fetch(g.msg).catch((x) => { if (x.code === 10008) return null; throw x; }) : null;
            if (m) await m.edit(cuerpo); else if (g.L.length) { const nuevo = await canal.send(cuerpo); g.msg = nuevo.id; guardar = true; }
            alEnviar(n);
          } catch (x) { g.sucio = true; console.error(`${n}:`, x.message); }
        }
      }
      if (guardar) { guardar = false; fs.writeFileSync(ARCHIVO, JSON.stringify(est)); }
    } finally { ocupado = false; }
  }
  return { recibir, publicar, est };
}

// Resumen para /fallos
function resumen(dias = 30, jugador = '') {
  const desde = Date.now() - dias * 864e5; const q = jugador.trim().toLowerCase();
  const L = leer(HISTORIAL, []).filter((x) => x.t > desde && (!q || x.quien.toLowerCase() === q));
  if (!L.length) return null;
  if (q) return { titulo: `Fallos de ${L[0].quien} · ${dias} días`, texto: L.slice(-25).reverse().map((f) => `<t:${Math.floor(f.t / 1000)}:d> ${limpio(f.jefe)}: ${limpio(f.regla)} (−${f.pts})`).join('\n').slice(0, 4000), total: L.length };
  const P = new Map(); L.forEach((f) => { const p = P.get(f.quien) || { n: 0, pts: 0, R: {} }; p.n++; p.pts += f.pts; p.R[f.regla] = (p.R[f.regla] || 0) + 1; P.set(f.quien, p); });
  const S = [...P.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 20);
  return { titulo: `Fallos de banda · ${dias} días`, total: L.length, texto: S.map(([n, p], i) => `**${i + 1}. ${limpio(n)}** · ${p.n} ${p.n === 1 ? 'fallo' : 'fallos'} (−${p.pts}) · sobre todo: ${limpio(Object.entries(p.R).sort((a, b) => b[1] - a[1])[0][0])}`).join('\n').slice(0, 4000) };
}
module.exports = { crear, leerBanda, resumen };
