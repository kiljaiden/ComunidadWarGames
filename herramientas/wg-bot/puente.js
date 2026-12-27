/*
  Puente juego -> Discord. Lee Logs\WoWChatLog.txt, que escribe el juego con el addon WG Roster (/wgpuente).
  Solo Eternal Reapers (HERMANDAD en el .env): se ignora cualquier lista firmada por otra hermandad, y del chat solo se
  publica a quien está en la lista reciente de conectados, porque el juego no dice de qué hermandad es cada línea.
  - CANAL_CONECTADOS: un solo mensaje que se va actualizando con quién está conectado y dónde.
  - CANAL_CHAT_HERMANDAD: lo que se habla en el canal de Hermandad. Oficiales, susurros, banda y lo demás NO se publican.
*/
const fs = require('fs');
const path = require('path');
const { StringDecoder } = require('string_decoder');

const CLASE = { W: 'guerrero', P: 'paladin', K: 'dk', H: 'cazador', S: 'chaman', R: 'picaro', D: 'druida', M: 'mago', I: 'sacerdote', L: 'brujo' };
const CADUCA = 8 * 60e3; // el addon escribe como mucho cada cinco minutos

const quitarCodigos = (t) => t.replace(/\|c[0-9a-fA-F]{8}|\|r/g, '').replace(/\|H[^|]*\|h(.*?)\|h/g, '$1').replace(/\|T[^|]*\|t/g, '').replace(/\|\|/g, '|');
const sinFormato = (t) => t.replace(/([\\*_~`|>#[\]()<])/g, '\\$1');

// Devuelve {tipo:'chat',autor,texto} | {tipo:'lista',autor,serie,parte,total,cuerpo} | null
function leerLinea(linea) {
  const m = linea.replace(/\r$/, '').match(/^\d{1,2}\/\d{1,2} \d{2}:\d{2}:\d{2}\.\d{3}\s{2}(.*)$/);
  if (!m) return null;
  const x = m[1].match(/^(?:\|Hchannel:[^|]*\|h)?\[([^\]]+)\](?:\|h)? (.+?): (.*)$/);
  if (!x) return null;
  const canal = x[1], autor = quitarCodigos(x[2]).replace(/^(<[^>]*>|\[|\])+|\]$/g, '').trim(), texto = x[3];
  if (/^(Hermandad|Guild)$/i.test(canal)) return { tipo: 'chat', autor, texto: quitarCodigos(texto) };
  if (/^\d+\. WGP[0-9A-F]{8}$/i.test(canal)) {
    const w = texto.match(/^WGC2~(\d+)~(\d+)~(\d+)~([^~]*)(~.*)?$/);
    if (w) return { tipo: 'lista', autor, serie: +w[1], parte: +w[2], total: +w[3], gremio: w[4], cuerpo: w[5] || '' };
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

function tarjeta(Z, hora, icono) {
  const zonas = [...Z.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const total = zonas.reduce((s, z) => s + z[1].length, 0);
  const viejo = Date.now() - hora > CADUCA;
  let d = '', faltan = 0;
  for (const [z, L] of zonas) {
    const t = `**${sinFormato(z)}** (${L.length})\n` + L.map((p) => `${icono('clase_' + CLASE[p.c]) || '•'} ${sinFormato(p.n)}${p.l && p.l < 80 ? ` (${p.l})` : ''}`).join('  ') + '\n\n';
    if (d.length + t.length > 3800) faltan += L.length; else d += t;
  }
  if (faltan) d += `…y ${faltan} más.`;
  return {
    color: viejo ? 0x6b7280 : 0x22c55e,
    title: viejo ? 'Conectados: sin datos ahora mismo' : `Conectados: ${total}`,
    description: (viejo ? `El juego dejó de enviar datos <t:${Math.floor(hora / 1000)}:R>. Esto es lo último que se vio.\n\n` : '') + (d || 'Nadie conectado.'),
    footer: { text: 'Eternal Reapers · se actualiza solo' }, timestamp: new Date(hora).toISOString()
  };
}

// Sigue el archivo desde el final: lo antiguo nunca se publica
function seguir(archivo, alLeer) {
  let pos = null, resto = '', dec = new StringDecoder('utf8'), ocupado = false;
  return setInterval(async () => {
    if (ocupado) return; ocupado = true;
    try {
      const s = await fs.promises.stat(archivo).catch(() => null);
      if (!s) { if (pos === null) pos = 0; return; }
      if (pos === null) { pos = s.size; return; }
      if (s.size < pos) { pos = 0; resto = ''; dec = new StringDecoder('utf8'); }
      if (s.size === pos) return;
      const f = await fs.promises.open(archivo, 'r');
      try {
        const b = Buffer.alloc(Math.min(s.size - pos, 1 << 20)); const { bytesRead } = await f.read(b, 0, b.length, pos);
        pos += bytesRead; const L = (resto + dec.write(b.subarray(0, bytesRead))).split('\n'); resto = L.pop(); L.forEach(alLeer);
      } finally { await f.close(); }
    } catch (x) { console.error('Puente:', x.message); } finally { ocupado = false; }
  }, 2000);
}

async function iniciarPuente(client, E, icono) {
  const canal = async (id, n) => { if (!id) return null; const c = await client.channels.fetch(id).catch((x) => { console.error(`${n}: ${x.message}. ¿EternalBot está en ese Discord y puede ver el canal?`); return null; }); return c && c.isTextBased() ? c : null; };
  const [cCon, cChat] = await Promise.all([canal(E.CANAL_CONECTADOS, 'CANAL_CONECTADOS'), canal(E.CANAL_CHAT_HERMANDAD, 'CANAL_CHAT_HERMANDAD')]);
  if (!cCon && !cChat) return;
  const memoria = path.join(__dirname, 'puente-estado.json');
  let est = {}; try { est = JSON.parse(fs.readFileSync(memoria, 'utf8')); } catch (x) { /* primera vez */ }
  const HERMANDAD = E.HERMANDAD || 'Eternal Reapers';
  let dentro = new Map(), espera = [];
  // Conectados de la hermandad vistos hace poco. Lo que no se puede confirmar en 90 s se descarta.
  const esDeCasa = (n) => Date.now() - (dentro.get(n) || 0) < CADUCA;
  const repasar = () => { espera = espera.filter((m) => { if (esDeCasa(m.autor)) { cola.push(m.t); return false; } return Date.now() - m.h < 90e3; }); };
  let Z = null, hora = 0, partes = {}, sucio = false, eraViejo = false, cola = [];

  const pintar = async () => {
    if (!cCon || !Z) return;
    const viejo = Date.now() - hora > CADUCA; if (!sucio && viejo === eraViejo) return;
    sucio = false; eraViejo = viejo;
    const cuerpo = { embeds: [tarjeta(Z, hora, icono)], allowedMentions: { parse: [] } };
    try {
      const m = est.mensaje && est.canal === cCon.id ? await cCon.messages.fetch(est.mensaje).catch((x) => { if (x.code === 10008) return null; throw x; }) : null;
      if (m) await m.edit(cuerpo);
      else { const n = await cCon.send(cuerpo); est = { canal: cCon.id, mensaje: n.id }; fs.writeFileSync(memoria, JSON.stringify(est)); }
    } catch (x) { sucio = true; console.error('Conectados:', x.message); }
  };
  const hablar = async () => {
    repasar();
    if (!cChat || !cola.length) return;
    let t = ''; while (cola.length && t.length + cola[0].length < 1900) t += cola.shift() + '\n';
    await cChat.send({ content: t, allowedMentions: { parse: [] }, flags: 4 }).catch((x) => console.error('Chat de hermandad:', x.message));
  };

  const L = String(E.CHAT_LOG || '').split(';').map((x) => x.trim()).filter(Boolean);
  if (!L.length) return console.error('Puente: falta CHAT_LOG en el .env');
  L.forEach((a) => seguir(a, (linea) => {
    const r = leerLinea(linea); if (!r) return;
    if (r.tipo === 'chat') { if (cChat) espera.push({ autor: r.autor, h: Date.now(), t: `**\\[Chat de Hermandad en el Juego\\] ${sinFormato(r.autor)}:** ${sinFormato(r.texto).slice(0, 600)}` }); return; }
    if (r.gremio !== HERMANDAD) return;
    const k = r.autor + '~' + r.serie; if (!partes[k]) partes = { [k]: [] };
    partes[k][r.parte - 1] = r.cuerpo;
    if (partes[k].filter((x) => x !== undefined).length === r.total) { Z = leerZonas(partes[k]); hora = Date.now(); Z.forEach((P) => P.forEach((p) => dentro.set(p.n, hora))); sucio = true; partes = {}; }
  }));
  setInterval(hablar, 3000); setInterval(pintar, 15000);
  console.log(`Puente con el juego activo:${cCon ? ' conectados en #' + cCon.name : ''}${cChat ? ' chat en #' + cChat.name : ''}`);
}

module.exports = { iniciarPuente, leerLinea, leerZonas, tarjeta };
