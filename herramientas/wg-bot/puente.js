/*
  Puente juego -> Discord. Lee Logs\WoWChatLog.txt, que escribe el juego con el addon WG Roster (/wgpuente).
  Solo Eternal Reapers (HERMANDAD en el .env): se ignora cualquier lista firmada por otra hermandad, y del chat solo se
  publica a quien está en la lista reciente de conectados, porque el juego no dice de qué hermandad es cada línea.
  - CANAL_CONECTADOS: un solo mensaje que se va actualizando con quién está conectado y dónde.
  - CANAL_BOTIN y CANAL_FALLOS: botín y fallos de las bandas de la hermandad (ver banda.js).
  - CANAL_CHAT_HERMANDAD: lo que se habla en el canal de Hermandad. Oficiales, susurros, banda y lo demás NO se publican.
*/
const fs = require('fs');
const path = require('path');
const { StringDecoder } = require('string_decoder');
const Banda = require('./banda');

const CLASE = { W: 'guerrero', P: 'paladin', K: 'dk', H: 'cazador', S: 'chaman', R: 'picaro', D: 'druida', M: 'mago', I: 'sacerdote', L: 'brujo' };
const CADUCA = 8 * 60e3; // el addon escribe como mucho cada cinco minutos

const quitarCodigos = (t) => t.replace(/\|c[0-9a-fA-F]{8}|\|r/g, '').replace(/\|H[^|]*\|h(.*?)\|h/g, '$1').replace(/\|T[^|]*\|t/g, '').replace(/\|\|/g, '|');
const sinFormato = (t) => t.replace(/([\\*_~`|>#[\]()<])/g, '\\$1');

// Devuelve {tipo:'chat',autor,texto} | {tipo:'lista',autor,serie,parte,total,cuerpo} | null
function leerLinea(linea) {
  const m = linea.replace(/\r$/, '').match(/^\d{1,2}\/\d{1,2} \d{2}:\d{2}:\d{2}\.\d{3}\s{2}(.*)$/);
  if (!m) return null;
  const x = m[1].match(/^(?:\|Hchannel:([^|]*)\|h)?\[([^\]]+)\](?:\|h)? (.+?): (.*)$/);
  if (!x) return null;
  const tipo = (x[1] || '').toUpperCase(), canal = x[2], autor = quitarCodigos(x[3]).replace(/^(<[^>]*>|\[|\])+|\]$/g, '').trim(), texto = x[4];
  // La marca interna GUILD no cambia aunque un addon abrevie el nombre del canal a [H]
  if (tipo === 'GUILD' || (!tipo && /^(Hermandad|Guild)$/i.test(canal))) return { tipo: 'chat', autor, texto: quitarCodigos(texto) };
  if (!tipo.startsWith('GUILD') && /^\d+\. Wargames$/i.test(canal)) {
    const w = texto.match(/^WGC2~(\d+)~(\d+)~(\d+)~([^~]*)(~.*)?$/);
    if (w) return { tipo: 'lista', autor, serie: +w[1], parte: +w[2], total: +w[3], gremio: w[4], cuerpo: w[5] || '' };
    const b = Banda.leerBanda(texto); if (b) return { tipo: 'banda', autor, ...b };
  }
  return null;
}

function leerZonas(cuerpos) {
  const Z = new Map();
  cuerpos.join('').split('~').filter(Boolean).forEach((t) => {
    const i = t.indexOf('>'); if (i < 0) return;
    const z = t.slice(0, i), L = Z.get(z) || [];
    t.slice(i + 1).split(',').forEach((p) => { const [n, l, c] = p.split(':'); if (n) L.push({ n, l: +l || 0, c }); });
    Z.set(z, L);
  });
  return Z;
}

function tarjeta(Z, hora, icono, movs = []) {
  const zonas = [...Z.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const total = zonas.reduce((s, z) => s + z[1].length, 0);
  const viejo = Date.now() - hora > CADUCA;
  let d = '', faltan = 0;
  for (const [z, L] of zonas) {
    const t = `**${sinFormato(z)}** (${L.length})\n` + L.map((p) => `${icono('clase_' + CLASE[p.c]) || '•'} ${sinFormato(p.n)}${p.l && p.l < 80 ? ` (${p.l})` : ''}`).join('  ') + '\n\n';
    if (d.length + t.length > 3800) faltan += L.length; else d += t;
  }
  if (faltan) d += `…y ${faltan} más.`;
  const M = movs.slice(-10).reverse().map((m) => `${m.entra ? '🟢' : '🔴'} ${sinFormato(m.n)} ${m.entra ? 'se conectó' : 'se desconectó'} <t:${Math.floor(m.h / 1000)}:R>`).join('\n');
  return {
    fields: M ? [{ name: 'Últimas entradas y salidas', value: M }] : [],
    color: viejo ? 0x6b7280 : 0x22c55e,
    title: viejo ? 'Conectados: sin datos ahora mismo' : `Conectados: ${total}`,
    description: (viejo ? `El juego dejó de enviar datos <t:${Math.floor(hora / 1000)}:R>. Esto es lo último que se vio.\n\n` : '') + (d || 'Nadie conectado.'),
    footer: { text: 'Eternal Reapers · se actualiza solo' }, timestamp: new Date(hora).toISOString()
  };
}

// El juego crea un registro por sesión («2026-12-26-19.28.20 WoWChatLog.txt») o usa siempre WoWChatLog.txt.
// Se siguen todos los de la carpeta; de los que ya existían solo se lee lo nuevo, y el chat antiguo nunca se publica.
function seguirCarpeta(ruta, alLeer, alEmpezar) {
  const dir = /\.txt$/i.test(ruta) ? path.dirname(ruta) : ruta; const A = new Map(); let ocupado = false, primera = true;
  const leer = async (f, desde, max) => { const h = await fs.promises.open(f, 'r'); try { const b = Buffer.alloc(max); const { bytesRead } = await h.read(b, 0, max, desde); return b.subarray(0, bytesRead); } finally { await h.close(); } };
  const mirar = async () => {
    if (ocupado) return; ocupado = true;
    try {
      const N = (await fs.promises.readdir(dir)).filter((n) => /WoWChatLog\.txt$/i.test(n));
      for (const n of N) {
        const f = path.join(dir, n); const s = await fs.promises.stat(f).catch(() => null); if (!s) continue;
        let a = A.get(n);
        if (!a) {
          a = { pos: primera ? s.size : 0, resto: '', dec: new StringDecoder('utf8') }; A.set(n, a);
          if (primera && Date.now() - s.mtimeMs < CADUCA) { const m = Math.min(s.size, 2097152); (await leer(f, s.size - m, m)).toString('utf8').split('\n').slice(1).forEach((l) => alEmpezar(l, n, s.mtimeMs)); }
        }
        if (s.size < a.pos) { a.pos = 0; a.resto = ''; a.dec = new StringDecoder('utf8'); }
        if (s.size === a.pos) continue;
        const b = await leer(f, a.pos, Math.min(s.size - a.pos, 1 << 20)); a.pos += b.length;
        const L = (a.resto + a.dec.write(b)).split('\n'); a.resto = L.pop(); L.forEach((l) => alLeer(l, n));
      }
      primera = false;
    } catch (x) { if (x.code !== 'ENOENT') console.error('Puente:', x.message); } finally { ocupado = false; }
  };
  mirar(); return setInterval(mirar, 300);
}

// EternalBot.exe lee estas señales para sus puntitos; en una ventana normal no se escriben
const senal = (t) => { if (process.env.ETERNALBOT_APP) console.log(t); };

async function iniciarPuente(client, E, icono, esMiembro = (n, seguro) => !seguro, recoger = null) {
  const canal = async (id, n) => { if (!id) return null; const c = await client.channels.fetch(id).catch((x) => { console.error(`${n}: ${x.message}. ¿EternalBot está en ese Discord y puede ver el canal?`); return null; }); return c && c.isTextBased() ? c : null; };
  const [cBot, cFal, cCon, cChat] = await Promise.all([canal(E.CANAL_BOTIN, 'CANAL_BOTIN'), canal(E.CANAL_FALLOS, 'CANAL_FALLOS'), canal(E.CANAL_CONECTADOS, 'CANAL_CONECTADOS'), canal(E.CANAL_CHAT_HERMANDAD, 'CANAL_CHAT_HERMANDAD')]);
  if (!cCon && !cChat && !cBot && !cFal) return;
  const banda = Banda.crear({ canalBotin: cBot, canalFallos: cFal, icono });
  const memoria = path.join(__dirname, 'puente-estado.json');
  let est = {}; try { est = JSON.parse(fs.readFileSync(memoria, 'utf8')); } catch (x) { /* primera vez */ }
  const HERMANDAD = E.HERMANDAD || 'Eternal Reapers';
  const sesiones = new Map(); let espera = [], movs = [], antes = null;
  // Conectados de la hermandad vistos hace poco. Lo que no se puede confirmar en 90 s se descarta.
  // Cada archivo es una sesión de juego: vale solo si ESA sesión envió hace poco la lista de la hermandad.
  const esDeCasa = (n, ses) => Date.now() - ((sesiones.get(ses) || new Map()).get(n) || 0) < CADUCA;
  const sesionDeCasa = (ses) => Date.now() - Math.max(0, ...(sesiones.get(ses) || new Map()).values()) < CADUCA;
  const repasar = () => { espera = espera.filter((m) => { if (esDeCasa(m.autor, m.ses) || (sesionDeCasa(m.ses) && esMiembro(m.autor, true))) { cola.push(m.t); return false; } return Date.now() - m.h < 90e3; }); };
  // Con dos cuentas de la hermandad abiertas a la vez, cada mensaje está en los dos registros: solo vale el primero
  // Lo mismo con el botín y los fallos, que además llegan por el canal compartido desde cada personaje que los envía.
  let vistos = [];
  const repetido = (clave, origen) => {
    const h = Date.now(); vistos = vistos.filter((v) => h - v.h < 120e3);
    const v = vistos.find((x) => x.clave === clave && !x.de.has(origen));
    if (v) { v.de.add(origen); return true; }
    vistos.push({ clave, h, de: new Set([origen]) }); return false;
  };
  const partes = {};
  let Z = null, hora = 0, sucio = false, eraViejo = false, cola = [];

  const pintar = async () => {
    if (!cCon || !Z) return;
    const viejo = Date.now() - hora > CADUCA; if (!sucio && viejo === eraViejo) return;
    sucio = false; eraViejo = viejo;
    const cuerpo = { embeds: [tarjeta(Z, hora, icono, movs)], allowedMentions: { parse: [] } };
    try {
      const m = est.mensaje && est.canal === cCon.id ? await cCon.messages.fetch(est.mensaje).catch((x) => { if (x.code === 10008) return null; throw x; }) : null;
      if (m) await m.edit(cuerpo);
      else { const n = await cCon.send(cuerpo); est = { canal: cCon.id, mensaje: n.id }; fs.writeFileSync(memoria, JSON.stringify(est)); }
      senal('@lista');
    } catch (x) { sucio = true; console.error('Conectados:', x.message); }
  };
  const hablar = async () => {
    repasar();
    if (!cChat || !cola.length) return;
    let t = ''; while (cola.length && t.length + cola[0].length < 1900) t += cola.shift() + '\n';
    await cChat.send({ content: t, allowedMentions: { parse: [] }, flags: 4 }).then(() => senal('@chat')).catch((x) => console.error('Chat de hermandad:', x.message));
  };

  const L = String(E.CHAT_LOG || '').split(';').map((x) => x.trim()).filter(Boolean);
  if (!L.length && !recoger) return console.error('Puente: falta CHAT_LOG en el .env');
  const lista = (r, ses, cuando) => {
    if (r.gremio !== HERMANDAD || !esMiembro(r.autor)) return; // el canal es compartido: solo vale la lista de un miembro
    const k = ses + '~' + r.autor + '~' + r.serie; if (!partes[k]) { Object.keys(partes).forEach((x) => { if (x.startsWith(ses + '~')) delete partes[x]; }); partes[k] = []; }
    partes[k][r.parte - 1] = r.cuerpo;
    if (partes[k].filter((x) => x !== undefined).length !== r.total) return;
    Z = leerZonas(partes[k]); hora = cuando; sucio = true; delete partes[k]; senal(`@conectados ${[...Z.values()].reduce((a, x) => a + x.length, 0)}`);
    const ahora = new Set(); const d = sesiones.get(ses) || new Map(); Z.forEach((P) => P.forEach((p) => { ahora.add(p.n); d.set(p.n, cuando); })); sesiones.set(ses, d);
    if (antes) { ahora.forEach((n) => { if (!antes.has(n)) movs.push({ n, entra: true, h: cuando }); }); antes.forEach((n) => { if (!ahora.has(n)) movs.push({ n, entra: false, h: cuando }); }); movs = movs.slice(-30); }
    antes = ahora;
  };
  const alLeer = (linea, ses) => {
    const r = leerLinea(linea); if (!r) return;
    if (r.tipo === 'lista') return lista(r, ses, Date.now());
    if (r.tipo === 'banda') {
      if (r.gremio === HERMANDAD && esMiembro(r.autor) && !repetido(r.clave, ses + '~' + r.autor)) banda.recibir(r);
      return;
    }
    if (repetido(r.autor + '~' + r.texto, ses)) return;
    if (cChat) espera.push({ ses, autor: r.autor, h: Date.now(), t: `**\\[Chat de Hermandad en el Juego\\] ${sinFormato(r.autor)}:** ${sinFormato(r.texto).slice(0, 600)}` });
  };
  L.forEach((a) => seguirCarpeta(a, alLeer, (linea, ses, cuando) => { const r = leerLinea(linea); if (r && r.tipo === 'lista') lista(r, ses, cuando); }));
  // Lo que envían los programas de los oficiales pasa por las mismas comprobaciones que el registro de este PC
  if (recoger) {
    let ultimo = 0, falla = 0;
    const mirar = async () => {
      try {
        const N = await recoger(); falla = 0;
        for (const x of N) { ultimo = Date.now(); for (const l of x.l) if (typeof l === 'string' && l.length < 1200) alLeer(l, 'oficial-' + x.o); }
      } catch (x) { if (falla++ % 20 === 0) console.error('Oficiales:', x.message); }
      setTimeout(mirar, falla ? 15000 : Date.now() - ultimo < 15 * 60e3 ? 1200 : 5000);
    };
    mirar(); console.log('Escuchando también los programas de los oficiales.');
  }
  setInterval(hablar, 700); setInterval(pintar, 5000); setInterval(banda.publicar, 2500);
  console.log(`Puente con el juego activo:${cCon ? ' conectados en #' + cCon.name : ''}${cChat ? ' chat en #' + cChat.name : ''}${cBot ? ' botín en #' + cBot.name : ''}${cFal ? ' fallos en #' + cFal.name : ''}`);
}

module.exports = { iniciarPuente, leerLinea, leerZonas, tarjeta };
