/*
  EternalBot 1.9 · exclusivo de la hermandad Eternal Reapers
  Comandos: /roster, /eventos, /addons, /fallos, /web
  Anuncia en un canal lo que se publica en la web (si configuras CANAL_ANUNCIOS).
  Los iconos subidos a la aplicación del bot se usan escribiendo :nombre: en cualquier texto de la web (:tank:, :clase_mago:…).
  Solo lee datos públicos de la web con la clave anon de Supabase.
*/
require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { createClient } = require('@supabase/supabase-js');
const { iniciarPuente } = require('./puente');
const { resumen } = require('./banda');

const E = process.env;
for (const k of ['DISCORD_TOKEN', 'DISCORD_APP_ID', 'DISCORD_GUILD_ID', 'SUPABASE_URL', 'SUPABASE_ANON_KEY']) {
  if (!E[k] || /pega_aqui|TU-PROYECTO/.test(E[k])) { console.error(`Falta ${k} en el archivo .env`); process.exit(1); }
}
// Un solo EternalBot por PC: dos a la vez repetirían cada mensaje
const cerrojo = require('net').createServer();
cerrojo.once('error', () => { console.error('Ya hay otro EternalBot abierto en este PC.'); process.exit(3); });
cerrojo.listen(47831, '127.0.0.1');

const WEB = (E.WEB_URL || '').replace(/\/$/, '');
const sb = createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY);
const ROJO = 0xC81E2B, HIELO = 0x38BDF8, AMBAR = 0xF59E0B;
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const TIPO = { addon: 'Addon', weakaura: 'WeakAura', guia: 'Videoguía', episodio: 'Episodio', grupo: 'Hermandad', post: 'Artículo', evento: 'Evento', miembro: 'Miembro' };
const corto = (t, n) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));
const link = (id) => (WEB ? `${WEB}/#ver-${id}` : undefined);
const CASA = 'https://eternalguild.netlify.app';
const DE_OTRA = /t[aá]rtaro|arequipa/i; // addons hechos para otras hermandades: no se muestran aquí

// Iconos propios del bot: cambia :nombre: por el emoji subido a la aplicación. Si no existe, deja el texto igual.
const EMO = new Map();
const icono = (n) => EMO.get(String(n).toLowerCase()) || '';
const emo = (t, max = 4000) => { const s = String(t || ''); const r = s.replace(/(<a?)?:([A-Za-z0-9_]{2,32}):/g, (m, ya, n) => (ya ? m : icono(n) || m)); return r.length > max ? corto(s, max) : r; };
const CLASE = { WARRIOR: 'guerrero', PALADIN: 'paladin', DEATHKNIGHT: 'dk', HUNTER: 'cazador', SHAMAN: 'chaman', ROGUE: 'picaro', DRUID: 'druida', MAGE: 'mago', PRIEST: 'sacerdote', WARLOCK: 'brujo' };
async function cargarIconos() { const L = await client.application.emojis.fetch(); L.forEach((e) => EMO.set(e.name.toLowerCase(), e.toString())); console.log(`${EMO.size} iconos listos.`); }

// Las horas de eventos se guardan en hora de Perú (UTC-5)
function evTs(inicio) { const m = String(inicio || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4] + 5, +m[5]) : NaN; }
function evTexto(inicio) { const m = String(inicio || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if (!m) return 'Fecha por definir'; const wd = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).getUTCDay(); return `${DIAS[wd]} ${+m[3]} ${MES[+m[2] - 1]}, ${m[4]}:${m[5]} (Perú)`; }

async function contenido(tipo, sitio = 'wg') {
  const { data, error } = await sb.from('contenido').select('id, tipo, estado, datos').eq('sitio', sitio).eq('tipo', tipo).eq('estado', 'publicado');
  if (error) throw error;
  return (data || []).map((r) => Object.assign({ id: r.id, tipo: r.tipo }, r.datos));
}

const comandos = [
  new SlashCommandBuilder().setName('roster').setDescription('Muestra el roster de Eternal Reapers'),
  new SlashCommandBuilder().setName('eventos').setDescription('Próximas fechas de Eternal Reapers'),
  new SlashCommandBuilder().setName('addons').setDescription('Últimos addons y WeakAuras de la comunidad'),
  new SlashCommandBuilder().setName('fallos').setDescription('Fallos de banda: quién falla más y en qué').addIntegerOption((o) => o.setName('dias').setDescription('Cuántos días atrás (30 si no dices nada)').setMinValue(1).setMaxValue(365)).addStringOption((o) => o.setName('jugador').setDescription('Ver solo los de un personaje')),
  new SlashCommandBuilder().setName('web').setDescription('Enlace a la web de Eternal Reapers')
].map((c) => c.toJSON());

async function cmdRoster(it) {
  const { data: reg, error } = await sb.from('registros').select('datos').eq('sitio', 'er').eq('col', 'datos').eq('id', 'roster').maybeSingle();
  if (error) throw error;
  const R = reg && reg.datos;
  if (!R || !Array.isArray(R.lista) || !R.lista.length || R.gremio !== 'Eternal Reapers') return it.editReply('Todavía no hay roster sincronizado en la web.');
  const g = { titulo: 'Eternal Reapers', rosterFull: R.lista, rosterTs: R.ts };
  const L = g.rosterFull; const comp = {}, cf = {};
  L.forEach((x) => { comp[x.c || '?'] = (comp[x.c || '?'] || 0) + 1; cf[x.c || '?'] = x.cf; });
  const ci = (c) => { const i = icono('clase_' + CLASE[c]); return i ? i + ' ' : ''; };
  const top = L.slice().sort((a, b) => a.ri - b.ri || b.l - a.l).slice(0, 10).map((x) => `${ci(x.cf)}**${corto(x.n, 20)}** · ${x.r}${x.gs > 0 ? ' · GS ' + x.gs : ''}`).join('\n');
  const e = new EmbedBuilder().setColor(ROJO).setTitle(corto(`Roster de ${g.titulo}`, 250)).setURL(CASA + '/#roster')
    .setDescription(`${L.length} miembros${g.progreso ? ` · Progreso: ${g.progreso}` : ''}${g.reclutando ? ' · **Reclutando**' : ''}`)
    .addFields(
      { name: 'Composición', value: corto(Object.entries(comp).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${ci(cf[c])}${c}: ${n}`).join('\n'), 1024) || '—', inline: true },
      { name: 'Rangos altos', value: corto(top, 1024) || '—', inline: true })
    .setFooter({ text: 'Sincronizado ' + new Date(g.rosterTs || Date.now()).toLocaleDateString('es-PE') });
  return it.editReply({ embeds: [e] });
}

async function cmdEventos(it) {
  const evs = (await contenido('evento', 'er')).filter((e) => evTs(e.inicio) > Date.now() - 3 * 36e5).sort((a, b) => evTs(a.inicio) - evTs(b.inicio)).slice(0, 6);
  if (!evs.length) return it.editReply('No hay eventos programados por ahora.');
  const e = new EmbedBuilder().setColor(HIELO).setTitle('Próximos eventos').setURL(CASA + '/#bandas');
  evs.forEach((ev) => { e.addFields({ name: emo(ev.titulo, 250), value: corto(`${evTexto(ev.inicio)}${ev.juego ? ' · ' + ev.juego : ''}${ev.lugar ? '\n' + ev.lugar : ''}${ev.resumen ? '\n' + emo(ev.resumen, 400) : ''}`, 1024) }); });
  return it.editReply({ embeds: [e] });
}

async function cmdAddons(it) {
  const items = (await contenido('addon')).concat(await contenido('weakaura')).filter((x) => !DE_OTRA.test(x.titulo)).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 8);
  if (!items.length) return it.editReply('Todavía no hay addons publicados.');
  const e = new EmbedBuilder().setColor(AMBAR).setTitle('Addons y WeakAuras').setURL(WEB ? `${WEB}/#addons` : null)
    .setDescription(items.map((x) => `**${corto(x.titulo, 60)}** · ${TIPO[x.tipo]}${x.version ? ' · ' + x.version : ''}${x.vers ? ' · ' + x.vers : ''}${link(x.id) ? ` · [ver](${link(x.id)})` : ''}`).join('\n').slice(0, 4000));
  return it.editReply({ embeds: [e] });
}

// Programa de oficiales: envían lo de su juego a la base de datos y aquí se recoge (y se borra de allí)
const recoger = E.CLAVE_PUENTE ? async () => { const { data, error } = await sb.rpc('puente_leer', { p_clave: E.CLAVE_PUENTE }); if (error) throw error; return data || []; } : null;

// Roster de Eternal Reapers que sube WG Sync: sirve para saber quién es de la hermandad
let MIEMBROS = new Set();
async function cargarMiembros() {
  try {
    const { data, error } = await sb.from('registros').select('datos').eq('sitio', 'er').eq('col', 'datos').eq('id', 'roster').maybeSingle();
    if (error) throw error;
    if (data && data.datos && data.datos.gremio === 'Eternal Reapers') MIEMBROS = new Set((data.datos.lista || []).map((x) => x.n));
    console.log(`${MIEMBROS.size} miembros de Eternal Reapers cargados.`);
  } catch (x) { console.error('Miembros:', x.message); }
  setTimeout(cargarMiembros, MIEMBROS.size ? 15 * 60e3 : 30e3);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  console.log(`EternalBot conectado como ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(E.DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(E.DISCORD_APP_ID, E.DISCORD_GUILD_ID), { body: comandos });
  console.log('Comandos /roster, /eventos, /addons, /fallos y /web listos.');
  await cargarIconos().catch((x) => console.error('Iconos:', x.message));
  if (E.CANAL_CONECTADOS || E.CANAL_CHAT_HERMANDAD || E.CANAL_BOTIN || E.CANAL_FALLOS) cargarMiembros().then(() => iniciarPuente(client, E, icono, (n) => MIEMBROS.has(n), recoger)).catch((x) => console.error('Puente:', x.message));
  if (E.CANAL_ANUNCIOS) iniciarAnuncios().catch((x) => console.error('Anuncios:', x.message));
});

client.on('interactionCreate', async (it) => {
  if (!it.isChatInputCommand()) return;
  try {
    if (it.commandName === 'web') return it.reply({ content: `La web de Eternal Reapers: ${CASA}`, ephemeral: false });
    if (it.commandName === 'fallos') {
      const R = resumen(it.options.getInteger('dias') || 30, it.options.getString('jugador') || '');
      return it.reply(R ? { embeds: [new EmbedBuilder().setColor(ROJO).setTitle(corto(R.titulo, 250)).setDescription(R.texto).setFooter({ text: `${R.total} fallos apuntados por Raid Roll Remix` })], ephemeral: true } : { content: 'No hay fallos apuntados en ese tiempo.', ephemeral: true });
    }
    await it.deferReply();
    if (it.commandName === 'roster') return await cmdRoster(it);
    if (it.commandName === 'eventos') return await cmdEventos(it);
    if (it.commandName === 'addons') return await cmdAddons(it);
  } catch (x) {
    console.error(x);
    const msg = 'No pude leer la web en este momento. Inténtalo en un rato.';
    if (it.deferred || it.replied) it.editReply(msg).catch(() => {}); else it.reply(msg).catch(() => {});
  }
});

// Anuncia en CANAL_ANUNCIOS lo que pasa a publicado en la web
async function iniciarAnuncios() {
  const canal = await client.channels.fetch(E.CANAL_ANUNCIOS);
  if (!canal || !canal.isTextBased()) throw new Error('CANAL_ANUNCIOS no es un canal de texto');
  const { data } = await sb.from('contenido').select('sitio, id').eq('sitio', 'er').eq('estado', 'publicado');
  const vistos = new Set((data || []).map((r) => r.sitio + r.id));
  sb.channel('wg-bot-contenido').on('postgres_changes', { event: '*', schema: 'public', table: 'contenido' }, async (p) => {
    const r = p.new; if (!r || r.sitio !== 'er' || r.estado !== 'publicado' || vistos.has(r.sitio + r.id)) return;
    vistos.add(r.sitio + r.id); if (r.tipo === 'miembro') return;
    const d = r.datos || {};
    const e = new EmbedBuilder().setColor(ROJO).setTitle(emo(d.titulo || 'Nuevo en la web', 250)).setURL(r.sitio === 'er' ? 'https://eternalguild.netlify.app/#' + (r.tipo === 'evento' ? 'bandas' : 'noticias') : link(r.id) || null)
      .setDescription(emo((r.tipo === 'evento' ? evTexto(d.inicio) + '\n' : '') + (d.resumen || '')) || null).setFooter({ text: 'Nuevo ' + (TIPO[r.tipo] || 'contenido').toLowerCase() + (r.sitio === 'er' ? ' · Eternal Reapers' : '') });
    canal.send({ embeds: [e] }).catch((x) => console.error('No pude anunciar:', x.message));
  }).subscribe();
  console.log('Anuncios automáticos activos.');
}

client.login(E.DISCORD_TOKEN);
