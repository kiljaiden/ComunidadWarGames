/*
  Configuración de la web.
  Para conectar tu base de datos en línea (Supabase), pega aquí los dos datos
  que encontrarás en Supabase > Project Settings > API:
    - Project URL      -> SUPABASE_URL
    - anon public key  -> SUPABASE_ANON_KEY
  La clave "anon" es pública por diseño: la seguridad la ponen las reglas (RLS)
  del archivo supabase/schema.sql. NUNCA pegues aquí la clave "service_role".
  Si los dejas vacíos, la web funciona en "modo demo" y guarda todo solo en tu navegador.
*/
window.WG_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: ""
};
