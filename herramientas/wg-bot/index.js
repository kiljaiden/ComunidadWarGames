/*
  EternalBot 1.0 · Comunidad Wargames
  Comandos: /roster, /eventos, /addons, /web
  Anuncia en un canal lo que se publica en la web (si configuras CANAL_ANUNCIOS).
  Solo lee datos públicos de la web con la clave anon de Supabase.
*/
require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { createClient } = require('@supabase/supabase-js');

const E = process.env;
for (const k of ['DISCORD_TOKEN', 'DISCORD_APP_ID', 'DISCORD_GUILD_ID', 'SUPABASE_URL', 'SUPABASE_ANON_KEY']) {
  if (!E[k] || /pega_aqui|TU-PROYECTO/.test(E[k])) { console.error(`Falta ${k} en el archivo .env`); process.exit(1); }
}
const WEB = (E.WEB_URL || '').replace(/\/$/, '');
const sb = createClient(E.SUPABASE_URL, E.SUPABASE_ANON_KEY);
const ROJO = 0xC81E2B, HIELO = 0x38BDF8, AMBAR = 0xF59E0B;
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const TIPO = { addon: 'Addon', weakaura: 'WeakAura', guia: 'Videoguía', episodio: 'Episodio', grupo: 'Hermandad', post: 'Artículo', evento: 'Evento', miembro: 'Miembro' };
const corto = (t, n) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));
const link = (id) => (WEB ? `${WEB}/#ver-${id}` : undefined);

// Las horas de eventos se guardan en hora de Perú (UTC-5)
function evTs(inicio) { const m = String(inicio || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4] + 5, +m[5]) : NaN; }
function evTexto(inicio) { const m = String(inicio || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if (!m) return 'Fecha por definir'; const wd = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).getUTCDay(); return `${DIAS[wd]} ${+m[3]} ${MES[+m[2] - 1]}, ${m[4]}:${m[5]} (Perú)`; }

async function contenido(tipo) {
  const { data, error } = await sb.from('contenido').select('id, tipo, estado, datos').eq('sitio', 'wg').eq('tipo', tipo).eq('estado', 'publicado');
  if (error) throw error;
  return (data || []).map((r) => Object.assign({ id: r.id, tipo: r.tipo }, r.datos));
}

const comandos = [
  new SlashCommandBuilder().setName('roster').setDescription('Muestra el roster de una hermandad')
    .addStringOption((o) => o.setName('hermandad').setDescription('Nombre de la hermandad (opcional)').setRequired(false)),
  new SlashCommandBuilder().setName('eventos').setDescription('Próximos eventos y cuántos están apuntados'),
  new SlashCommandBuilder().setName('addons').setDescription('Últimos addons y WeakAuras de la comunidad'),
  new SlashCommandBuilder().setName('web').setDescription('Enlace a la web de la comunidad')
].map((c) => c.toJSON());

async function cmdRoster(it) {
  const q = (it.options.getString('hermandad') || '').toLowerCase();
  const grupos = (await contenido('grupo')).filter((g) => Array.isArray(g.rosterFull) && g.rosterFull.length);
  const g = grupos.find((x) => String(x.titulo).toLowerCase().includes(q)) || grupos[0];
  if (!g) return it.editReply('Todavía no hay rosters sincronizados en la web.');
  const L = g.rosterFull; const comp = {};
  L.forEach((x) => { comp[x.c || '?'] = (comp[x.c || '?'] || 0) + 1; });
  const top = L.slice().sort((a, b) => a.ri - b.ri || b.l - a.l).slice(0, 10).map((x) => `**${corto(x.n, 20)}** · ${x.c} · ${x.r}`).join('\n');
  const e = new EmbedBuilder().setColor(ROJO).setTitle(corto(`Roster de ${g.titulo}`, 250)).setURL(link(g.id) || null)
    .setDescription(`${L.length} miembros${g.progreso ? ` · Progreso: ${g.progreso}` : ''}${g.reclutando ? ' · **Reclutando**' : ''}`)
    .addFields(
      { name: 'Composición', value: corto(Object.entries(comp).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}: ${n}`).join('\n'), 1024) || '—', inline: true },
      { name: 'Rangos altos', value: corto(top, 1024) || '—', inline: true })
    .setFooter({ text: 'Sincronizado ' + new Date(g.rosterTs || Date.now()).toLocaleDateString('es-PE') });
  return it.editReply({ embeds: [e] });
}

async function cmdEventos(it) {
  const evs = (await contenido('evento')).filter((e) => evTs(e.inicio) > Date.now() - 3 * 36e5).sort((a, b) => evTs(a.inicio) - evTs(b.inicio)).slice(0, 6);
  if (!evs.length) return it.editReply('No hay eventos programados por ahora.');
  const { data: asis } = await sb.from('registros').select('datos').eq('sitio', 'wg').eq('col', 'asistencia');
  const cuenta = (id) => { const c = { tanque: 0, sanador: 0, dps: 0, suplente: 0 }; (asis || []).forEach((r) => { const v = r.datos && r.datos.m && r.datos.m[id]; if (c[v] !== undefined) c[v]++; }); return c; };
  const e = new EmbedBuilder().setColor(HIELO).setTitle('Próximos eventos').setURL(WEB ? `${WEB}/#eventos` : null);
  evs.forEach((ev) => { const c = cuenta(ev.id); e.addFields({ name: corto(ev.titulo, 250), value: corto(`${evTexto(ev.inicio)}${ev.juego ? ' · ' + ev.juego : ''}\nApuntados: ${c.tanque} tanques, ${c.sanador} sanadores, ${c.dps} DPS, ${c.suplente} suplentes${link(ev.id) ? `\n[Apúntate en la web](${link(ev.id)})` : ''}`, 1024) }); });
  return it.editReply({ embeds: [e] });
}

async function cmdAddons(it) {
  const items = (await contenido('addon')).concat(await contenido('weakaura')).sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 8);
  if (!items.length) return it.editReply('Todavía no hay addons publicados.');
  const e = new EmbedBuilder().setColor(AMBAR).setTitle('Addons y WeakAuras').setURL(WEB ? `${WEB}/#addons` : null)
    .setDescription(items.map((x) => `**${corto(x.titulo, 60)}** · ${TIPO[x.tipo]}${x.version ? ' · ' + x.version : ''}${x.vers ? ' · ' + x.vers : ''}${link(x.id) ? ` · [ver](${link(x.id)})` : ''}`).join('\n').slice(0, 4000));
  return it.editReply({ embeds: [e] });
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  console.log(`EternalBot conectado como ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(E.DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(E.DISCORD_APP_ID, E.DISCORD_GUILD_ID), { body: comandos });
  console.log('Comandos /roster, /eventos, /addons y /web listos.');
  if (E.CANAL_ANUNCIOS) iniciarAnuncios().catch((x) => console.error('Anuncios:', x.message));
});

client.on('interactionCreate', async (it) => {
  if (!it.isChatInputCommand()) return;
  try {
    if (it.commandName === 'web') return it.reply({ content: WEB ? `La web de la Comunidad Wargames: ${WEB}` : 'Configura WEB_URL en el .env del bot.', ephemeral: false });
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
  const { data } = await sb.from('contenido').select('id').eq('sitio', 'wg').eq('estado', 'publicado');
  const vistos = new Set((data || []).map((r) => r.id));
  sb.channel('wg-bot-contenido').on('postgres_changes', { event: '*', schema: 'public', table: 'contenido' }, async (p) => {
    const r = p.new; if (!r || (r.sitio && r.sitio !== 'wg') || r.estado !== 'publicado' || vistos.has(r.id)) return;
    vistos.add(r.id); if (r.tipo === 'miembro') return;
    const d = r.datos || {};
    const e = new EmbedBuilder().setColor(ROJO).setTitle(corto(d.titulo || 'Nuevo en la web', 250)).setURL(link(r.id) || null)
      .setDescription(corto(d.resumen || '', 1000) || null).setFooter({ text: 'Nuevo ' + (TIPO[r.tipo] || 'contenido').toLowerCase() });
    canal.send({ embeds: [e] }).catch((x) => console.error('No pude anunciar:', x.message));
  }).subscribe();
  console.log('Anuncios automáticos activos.');
}

client.login(E.DISCORD_TOKEN);
