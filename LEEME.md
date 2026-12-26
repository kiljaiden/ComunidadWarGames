# Web de la Comunidad Wargames

Sitio con addons, WeakAuras, videoguías, La Serie, hermandades y equipos, Pathwatch, blog, un panel de control (`#panel`) y el chat en vivo **La Taberna**.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La página |
| `css/style.css` | El diseño |
| `js/app.js` | La web, el panel y el chat |
| `js/backend.js` | Dónde se guardan los datos (Claude, Supabase o modo demo) |
| `js/config.js` | **Aquí pegas tus claves de Supabase** |
| `js/seed.js` | Contenido de ejemplo |
| `img/` | Tus logos (versiones con fondo transparente del emblema y de Pathwatch) |
| `supabase/schema.sql` | La base de datos completa para Supabase |

Sin claves en `config.js` la web funciona en **modo demo**: todo se guarda solo en tu navegador. Sirve para probar, no para tu comunidad.

## Paso a paso: base de datos en línea con Supabase

Supabase te da en un solo lugar: registro de usuarios (correo y contraseña), base de datos, chat en tiempo real y almacenamiento de imágenes.

**Costo (según supabase.com/pricing, diciembre 2026):** el plan gratuito incluye 500 MB de base de datos, 50 000 usuarios activos al mes, 1 GB para imágenes, 5 GB de transferencia, 200 conexiones de chat simultáneas y 2 millones de mensajes en tiempo real al mes. Un proyecto gratuito se **pausa tras 1 semana sin actividad** (se reactiva desde el panel de Supabase). El plan Pro cuesta 25 USD al mes y no se pausa.

1. **Crea tu cuenta** en supabase.com y pulsa *New project*. Ponle un nombre (por ejemplo `wargames`), elige una contraseña para la base de datos (guárdala) y la región más cercana (São Paulo para Perú).
2. **Crea las tablas:** en el menú izquierdo abre *SQL Editor* → *New query*, pega todo el contenido de `supabase/schema.sql` y pulsa *Run*. Debe decir *Success*.
3. **Copia tus claves:** *Project Settings* → *API*. Copia *Project URL* y la clave *anon public* y pégalas en `js/config.js`. Nunca uses la clave *service_role* en la web.
4. **Publica la web** (gratis): entra a app.netlify.com/drop y arrastra la carpeta `wargames-web` completa. Te dará una dirección tipo `algo.netlify.app`, y luego puedes poner tu propio dominio. GitHub Pages o Cloudflare Pages también sirven.
5. **Avisa a Supabase de tu dirección:** *Authentication* → *URL Configuration* → en *Site URL* pon la dirección de tu web. Así los correos de confirmación llevan al lugar correcto.
6. **Crea tu cuenta en tu web** (botón *Ingresar* → *Crea tu cuenta*) y confirma el correo.
7. **Hazte administrador:** vuelve al *SQL Editor* y ejecuta (con tu correo):
   ```sql
   update public.perfiles set rol = 'admin'
   where id = (select id from auth.users where email = 'TU_CORREO_AQUI');
   ```
   Recarga la web: aparecerá el botón **Panel**.
8. **Pasa tu contenido:** en la página de Claude abre *Panel* → *Respaldo* → *Copiar respaldo*. En tu web publicada abre *Panel* → *Respaldo*, pega y pulsa *Importar*.

## Sobre el chat

La Taberna tiene dos modos:

- **Canales** (General, WoW, HotS, CS2, Pathwatch): usan el tiempo real de Supabase. Los mensajes llegan al instante, se ve quién está en línea y quién escribe, y el historial queda guardado.
- **Sala P2P**: conexión directa de navegador a navegador (WebRTC con PeerJS). Uno crea la sala, comparte el código de 6 letras y los demás se unen. Los mensajes no pasan por tu base de datos ni se guardan. Para encontrarse, los navegadores usan el servidor público gratuito de PeerJS. Dentro de Claude esta sala no funciona porque el navegador no permite conexiones directas; en tu web publicada sí.

## Lo que ya hace el panel

- Crear, editar, publicar u ocultar (borrador), destacar y borrar addons, WeakAuras, videoguías, episodios, grupos y artículos.
- Subir imágenes de portada (o se genera una automática).
- Editar textos de portada, aviso superior, redes (YouTube, Discord, Twitch).
- Moderar y vaciar canales de La Taberna.
- Calendario de eventos con cuenta regresiva (hora de Perú) y Salón de la Fama con podio.
- Hermandades con progreso (barra), miembros, puestos que buscan y roster (`Nombre | Clase | Rol`, uno por línea).
- Cinta de noticias, textos de las tres divisiones y pilares de Pathwatch desde Ajustes.
- Pestaña Usuarios: con Supabase ves a todos los registrados y nombras administradores con un clic.
- Pestaña Base de datos: dónde se guarda todo y los pasos para pasar a Supabase.
- Exportar e importar todo el contenido.

## Funciones de comunidad

- **Descargas y valoraciones:** cada miembro con cuenta suma una descarga (una vez por persona) y vota de 1 a 5 estrellas.
- **Inscripción a eventos:** en cada evento, los miembros eligen Tanque, Sanador, DPS o Suplente y se arma el roster.
- **Postulaciones:** botón *Postular* en las hermandades que reclutan; las revisas en *Panel → Postulaciones*.
- **Perfiles e insignias:** cada usuario edita su personaje, clase, avatar y biografía; las insignias se ganan participando.
- **Historial de versiones:** campo *Historial de versiones* en addons y WeakAuras (`v1.1 | 2026-12-20 | cambios`, la más nueva arriba). Sale *Actualizado* por 14 días.
- **Comentarios:** en addons, WeakAuras, guías, episodios y artículos; se moderan en *Panel → Comentarios*.
- **Discord:** pega la URL de un webhook en *Panel → En vivo y Discord*. Al publicar, el editor te ofrece anunciarlo. Solo funciona en la web publicada.
- **Galería:** los miembros envían clips o capturas; tú apruebas en *Panel → Galería*.
- **En vivo:** interruptor en *Panel → En vivo y Discord* con tu enlace de Twitch o YouTube. Se apaga solo a las 12 horas.
- **Contadores:** personas viendo ahora y visitas totales (una por sesión).
- **Privacidad:** enlace en el pie de página; el texto se edita en *Panel → Ajustes*. Es una plantilla: completa tu correo de contacto y conviene que la revise un abogado.

## Sincronizar el roster de tu hermandad

1. Copia la carpeta `addon/WGRoster` (o descomprime `addon/WGRoster.zip`) dentro de `Interface/AddOns` de tu WoW 3.3.5.
2. En el juego escribe `/wgroster`. Se abre una ventana con tu hermandad ya seleccionada: pulsa **Ctrl + C**.
3. En la web: *Panel → Hermandades y equipos → editar tu hermandad → Importar desde el juego*, pega y elige qué rangos salen en el roster destacado. Pulsa **Guardar**.

La web muestra el roster completo con buscador, colores de clase y composición por clase. El addon no exporta notas de oficial ni notas públicas. Repítelo cuando quieras actualizar.

## Más Discord

- **Enviar roster y eventos:** *Panel → En vivo y Discord → Enviar a Discord ahora*. Usa tu webhook.
- **Miembros en línea:** en Discord activa *Ajustes del servidor → Widget* y pega el *ID del servidor* en *Panel → Ajustes*. La web muestra cuántos están conectados.
- **Sincronización automática (WG Sync):** programa para Windows en `herramientas/wg-sync`. Genera la clave en *Panel → En vivo y Discord*, completa `config.json` y abre `Iniciar WG Sync.bat`. Tras `/wgroster` y `/reload` en el juego, sube el roster solo.
- **Bot de Discord (EternalBot):** en `herramientas/wg-bot`. Comandos `/roster`, `/eventos`, `/addons`, `/web` y anuncios automáticos de lo que publicas. Guía en su `LEEME.md`. Necesita estar encendido (tu PC o un servidor).

Si ya ejecutaste `schema.sql` antes, vuelve a ejecutarlo completo: agrega las tablas nuevas sin borrar nada.
