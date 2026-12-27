# EternalBot · Bot de Discord de la Comunidad Wargames

Comandos en tu servidor: `/roster [hermandad]`, `/eventos`, `/addons`, `/web`.
Si configuras `CANAL_ANUNCIOS`, también anuncia solo lo que publicas en la web.
El bot solo lee datos públicos de la web (clave anon de Supabase). No puede cambiar nada.

## 1. Crear el bot en Discord
1. Entra a discord.com/developers/applications → **New Application** → ponle "EternalBot".
2. Copia el **Application ID** (General Information).
3. En **Bot** → **Reset Token** → copia el token. Es como una contraseña: no lo compartas.
4. En **OAuth2 → URL Generator** marca `bot` y `applications.commands`, y en permisos `Send Messages` y `Embed Links`. Abre la URL que aparece y añade el bot a tu servidor.
5. En Discord activa **Ajustes → Avanzado → Modo desarrollador**. Clic derecho en tu servidor → **Copiar ID del servidor**. Si quieres anuncios, clic derecho en el canal → **Copiar ID del canal**.

## 2. Instalar y encender
1. Instala Node.js 18 o más nuevo (nodejs.org).
2. Copia `.env.ejemplo` como `.env` y completa los datos.
3. Abre una terminal en esta carpeta y ejecuta:
   ```
   npm install
   npm start
   ```
4. Debe decir "EternalBot conectado". Escribe `/roster` en tu servidor.

## 3. Dejarlo encendido
El bot solo responde mientras el programa esté corriendo. Puedes dejarlo en tu PC o subirlo a un servidor que funcione las 24 horas (un VPS o un servicio de alojamiento para bots de Node.js). Usa siempre las mismas variables del `.env`.

## Programa para Windows (sin ventana negra)

`programa/Crear programa.bat` crea `EternalBot.exe` en esta carpeta con el compilador que ya trae Windows. Lleva el bot en segundo plano, con un icono junto al reloj, y dos puntitos: **Chat de hermandad** y **Conectados** (verde = llegan datos del juego). Si al lado existe la carpeta `WGSync`, también la pone en marcha. La X solo lo esconde; para cerrarlo, clic derecho en el icono y «Salir».
