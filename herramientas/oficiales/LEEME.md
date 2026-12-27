# EternalBot para oficiales

Instalador y programa en un solo archivo, para oficiales de Eternal Reapers. Lee el registro de chat del juego y envía **solo** el chat de Hermandad, los conectados, el botín y los fallos de banda. No lleva el token del bot: usa una clave que únicamente sirve para enviar, y EternalBot publica en Discord una sola vez aunque haya varios oficiales.

Se crea con `py crear.py <clave.txt> <Auto.lua> <salida.exe>`. La clave y el `.exe` no se suben aquí. La base de datos guarda solo el sha256 de cada clave en `puente_claves` (ver `supabase/schema.sql`, apartado 12).
