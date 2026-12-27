// EternalBot para oficiales de Eternal Reapers: instalador y programa en un solo archivo.
// Lee el registro de chat del juego y envía SOLO el chat de Hermandad, los conectados, el botín y los fallos de banda.
// No lleva el token del bot: envía a la base de datos con una clave que solo sirve para eso, y EternalBot lo publica.
// Creado por Don Arequipa - Líder de la Comunidad Wargames.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("EternalBot Oficiales")]
[assembly: AssemblyProduct("EternalBot Oficiales")]
[assembly: AssemblyCompany("Comunidad Wargames")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Comun {
  public const string NOMBRE = "EternalBot Oficiales", GREMIO = "Eternal Reapers", RUN = @"Software\Microsoft\Windows\CurrentVersion\Run", QUITAR = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\EternalBotOficiales";
  public static readonly string Casa = Environment.GetEnvironmentVariable("ETB_CASA") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), NOMBRE);
  public static readonly bool Prueba = Environment.GetEnvironmentVariable("ETB_CASA") != null;
  public static string Exe { get { return Path.Combine(Casa, NOMBRE + ".exe"); } }
  public static string Config { get { return Path.Combine(Casa, "config.txt"); } }
  public static readonly string[] ADDON = { "WGRoster.toc", "Canal.lua", "Auto.lua", "WGRoster.lua", "Banda.lua" };
  public static readonly Color FONDO = Color.FromArgb(18, 16, 20), TEXTO = Color.FromArgb(235, 230, 225), SUAVE = Color.FromArgb(170, 160, 155), VERDE = Color.FromArgb(64, 208, 110), AMBAR = Color.FromArgb(230, 165, 50), ROJO = Color.FromArgb(222, 70, 70);
  public static Stream Recurso(string n) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(n); }
  public static string TextoRecurso(string n) { using (var r = new StreamReader(Recurso(n), Encoding.UTF8)) return r.ReadToEnd().Trim(); }
  public static string Leer(string k) { try { foreach (var l in File.ReadAllLines(Config, Encoding.UTF8)) if (l.StartsWith(k + "=")) return l.Substring(k.Length + 1); } catch { } return ""; }
  public static void Anotar(string t) { try { string f = Path.Combine(Casa, "registro.txt"); if (File.Exists(f) && new FileInfo(f).Length > 500000) File.Delete(f); File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss  ") + t + "\r\n", Encoding.UTF8); } catch { } }
  public static Label Poner(Control c, string t, int x, int y, int w, int h, Font f, Color k) { var l = new Label(); l.Text = t; l.SetBounds(x, y, w, h); l.Font = f; l.ForeColor = k; l.AutoEllipsis = true; c.Controls.Add(l); return l; }
  public static Button Boton(Control c, string t, int x, int y, int w, EventHandler h) { var b = new Button(); b.Text = t; b.SetBounds(x, y, w, 32); b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderColor = Color.FromArgb(120, 30, 40); b.BackColor = Color.FromArgb(44, 24, 30); b.Click += h; c.Controls.Add(b); return b; }
  public static void Vestir(Form f, int w, int h, string sub) {
    f.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); f.BackColor = FONDO; f.ForeColor = TEXTO; f.Font = new Font("Segoe UI", 10f); f.AutoScaleMode = AutoScaleMode.Dpi; f.ClientSize = new Size(w, h);
    f.FormBorderStyle = FormBorderStyle.FixedSingle; f.MaximizeBox = false; f.StartPosition = FormStartPosition.CenterScreen;
    var p = new PictureBox(); p.SetBounds(20, 16, 64, 64); p.SizeMode = PictureBoxSizeMode.Zoom; p.Image = Image.FromStream(Recurso("logo")); f.Controls.Add(p);
    Poner(f, "EternalBot", 98, 20, w - 110, 32, new Font("Segoe UI Semibold", 17f), TEXTO); Poner(f, sub, 100, 54, w - 110, 22, f.Font, SUAVE);
  }
  // Evento con nombre para enseñar la ventana del que ya está abierto, o cerrarlo al actualizar
  public static EventWaitHandle Aviso(string que, out bool nuevo) { return new EventWaitHandle(false, EventResetMode.AutoReset, "EternalBotOficiales-" + que + "-" + Casa.ToLowerInvariant().GetHashCode(), out nuevo); }
}

// ---------------------------------------------------------------- instalador

class Instalador : Form {
  readonly ComboBox carpeta = new ComboBox(); readonly CheckBox inicio = new CheckBox(); readonly Label aviso; readonly Button boton;
  public Instalador() {
    Text = "Instalar EternalBot para oficiales"; Comun.Vestir(this, 520, 330, "Eternal Reapers · versión para oficiales");
    Comun.Poner(this, "Envía al Discord de la hermandad el chat de Hermandad, quién está conectado y, en banda, el botín y los fallos. No envía susurros, ni el chat de oficiales, ni nada más.", 22, 94, 476, 58, Font, Comun.SUAVE).AutoEllipsis = false;
    Comun.Poner(this, "¿Dónde tienes el WoW 3.3.5?", 22, 158, 400, 22, new Font("Segoe UI Semibold", 10f), Comun.TEXTO);
    carpeta.SetBounds(24, 184, 370, 28); carpeta.DropDownStyle = ComboBoxStyle.DropDown; Controls.Add(carpeta);
    Comun.Boton(this, "Buscar…", 402, 181, 96, delegate { using (var d = new FolderBrowserDialog()) { d.Description = "Elige la carpeta donde está Wow.exe"; d.ShowNewFolderButton = false; if (d.ShowDialog(this) == DialogResult.OK) carpeta.Text = d.SelectedPath; } });
    inicio.Text = "Abrir al iniciar Windows"; inicio.Checked = true; inicio.SetBounds(24, 222, 300, 24); Controls.Add(inicio);
    aviso = Comun.Poner(this, "Buscando el juego…", 24, 250, 476, 22, new Font("Segoe UI", 9f), Comun.SUAVE);
    boton = Comun.Boton(this, "Instalar", 24, 280, 474, delegate { Instalar(); });
    carpeta.Text = Comun.Leer("wow");
    Shown += delegate { var h = new Thread(Buscar); h.IsBackground = true; h.Start(); };
  }
  public static bool EsWow(string d) { try { return Directory.Exists(Path.Combine(d, "Interface")) && File.Exists(Path.Combine(d, "Wow.exe")); } catch { return false; } }
  void Buscar() {
    var L = new List<string>(); var fin = DateTime.Now.AddSeconds(8);
    Action<string> suma = delegate(string d) { if (d != null && EsWow(d) && !L.Exists(delegate(string x) { return x.Equals(d, StringComparison.OrdinalIgnoreCase); })) L.Add(d); };
    if (!Comun.Prueba) {
      foreach (var p in Process.GetProcessesByName("WoW")) { try { suma(Path.GetDirectoryName(p.MainModule.FileName)); } catch { } }
      foreach (var d in DriveInfo.GetDrives()) { try { if (d.DriveType == DriveType.Fixed && d.IsReady) Bajar(d.RootDirectory.FullName, 0, suma, fin); } catch { } }
    }
    try { BeginInvoke((Action)delegate {
      foreach (var x in L) carpeta.Items.Add(x); if (carpeta.Text == "" && L.Count > 0) carpeta.Text = L[0];
      aviso.Text = L.Count == 0 ? "No lo encontré solo: pulsa «Buscar…» y elige la carpeta." : L.Count == 1 ? "Encontrado. Comprueba que es tu carpeta." : "Encontré " + L.Count + " juegos: elige en la lista el que usas.";
    }); } catch { }
  }
  static void Bajar(string d, int n, Action<string> suma, DateTime fin) {
    if (DateTime.Now > fin) return; suma(d); if (n >= 4) return;
    string[] H; try { H = Directory.GetDirectories(d); } catch { return; }
    foreach (var h in H) { string b = Path.GetFileName(h).ToLowerInvariant(); if (b.StartsWith("$") || b == "windows" || b == "programdata" || b == "appdata" || b == "node_modules" || b == "interface" || b == "system volume information") continue; Bajar(h, n + 1, suma, fin); }
  }
  void Instalar() {
    string w = carpeta.Text.Trim().TrimEnd('\\');
    if (!EsWow(w)) { aviso.ForeColor = Comun.ROJO; aviso.Text = "Ahí no está el juego: tiene que ser la carpeta donde está Wow.exe."; return; }
    boton.Enabled = false; string error = Hacer(w, inicio.Checked);
    if (error != null) { boton.Enabled = true; aviso.ForeColor = Comun.ROJO; aviso.Text = error; return; }
    if (!Comun.Prueba) {
      MessageBox.Show(this, "Instalado.\n\n1. Si tienes el juego abierto, ciérralo del todo y vuelve a entrar.\n2. Entra con un personaje de Eternal Reapers: los puntitos se pondrán en verde en un minuto.\n\nEl programa se queda junto al reloj.", "EternalBot", MessageBoxButtons.OK, MessageBoxIcon.Information);
      Process.Start(Comun.Exe);
    }
    Close();
  }
  public static string Hacer(string w, bool alInicio) {
    try {
      bool nuevo; using (var c = Comun.Aviso("cerrar", out nuevo)) if (!nuevo) { c.Set(); Thread.Sleep(2500); }
      string a = Path.Combine(w, @"Interface\AddOns\WGRoster"); Directory.CreateDirectory(a);
      foreach (var f in Comun.ADDON) using (var s = Comun.Recurso("addon." + f)) using (var o = File.Create(Path.Combine(a, f))) s.CopyTo(o);
      Directory.CreateDirectory(Comun.Casa);
      if (!Application.ExecutablePath.Equals(Comun.Exe, StringComparison.OrdinalIgnoreCase)) File.Copy(Application.ExecutablePath, Comun.Exe, true);
      string id = Comun.Leer("id"); if (id == "") id = Guid.NewGuid().ToString("N").Substring(0, 12);
      File.WriteAllText(Comun.Config, "wow=" + w + "\r\nid=" + id + "\r\n", Encoding.UTF8);
      if (Comun.Prueba) return null;
      using (var k = Registry.CurrentUser.CreateSubKey(Comun.RUN)) if (alInicio) k.SetValue(Comun.NOMBRE, "\"" + Comun.Exe + "\" /oculto"); else k.DeleteValue(Comun.NOMBRE, false);
      using (var k = Registry.CurrentUser.CreateSubKey(Comun.QUITAR)) { k.SetValue("DisplayName", "EternalBot (oficiales de Eternal Reapers)"); k.SetValue("Publisher", "Comunidad Wargames"); k.SetValue("DisplayVersion", "1.0"); k.SetValue("DisplayIcon", Comun.Exe); k.SetValue("UninstallString", "\"" + Comun.Exe + "\" /desinstalar"); k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1); }
      foreach (var d in new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs }) Acceso(Path.Combine(Environment.GetFolderPath(d), Comun.NOMBRE + ".lnk"));
      return null;
    } catch (UnauthorizedAccessException) { return "Windows no deja escribir ahí. Abre el instalador con clic derecho, «Ejecutar como administrador»."; } catch (Exception x) { return x.Message; }
  }
  static void Acceso(string lnk) {
    try { var t = Type.GetTypeFromProgID("WScript.Shell"); object s = Activator.CreateInstance(t); object l = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, s, new object[] { lnk }); var y = l.GetType();
      y.InvokeMember("TargetPath", BindingFlags.SetProperty, null, l, new object[] { Comun.Exe }); y.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, l, new object[] { Comun.Casa }); y.InvokeMember("Save", BindingFlags.InvokeMethod, null, l, null); } catch { }
  }
  public static void Quitar() {
    if (MessageBox.Show("¿Quitar EternalBot de este PC?\nTambién se quita el addon WG Roster del juego.", "EternalBot", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
    bool nuevo; using (var c = Comun.Aviso("cerrar", out nuevo)) if (!nuevo) { c.Set(); Thread.Sleep(2500); }
    string a = Path.Combine(Comun.Leer("wow"), @"Interface\AddOns\WGRoster");
    try { foreach (var f in Comun.ADDON) File.Delete(Path.Combine(a, f)); Directory.Delete(a); } catch { }
    using (var k = Registry.CurrentUser.CreateSubKey(Comun.RUN)) k.DeleteValue(Comun.NOMBRE, false);
    Registry.CurrentUser.DeleteSubKey(Comun.QUITAR, false);
    foreach (var d in new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs }) try { File.Delete(Path.Combine(Environment.GetFolderPath(d), Comun.NOMBRE + ".lnk")); } catch { }
    foreach (var f in new[] { "config.txt", "registro.txt" }) try { File.Delete(Path.Combine(Comun.Casa, f)); } catch { }
    // Un programa no puede borrarse a sí mismo mientras está abierto: se deja encargado
    Process.Start(new ProcessStartInfo("cmd.exe", "/c ping -n 3 127.0.0.1 >nul & del \"" + Comun.Exe + "\" & rmdir \"" + Comun.Casa + "\"") { CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
  }
}

// ---------------------------------------------------------------- lector y envío

class Lector {
  const string API = "https://tbzqmxvfdgwgjlglkifk.supabase.co/rest/v1/";
  static readonly Regex HERMANDAD = new Regex(@"^\d+/\d+ (\d+):(\d+):(\d+)\.\d+  (?:\|Hchannel:GUILD\|h\[[^\]]+\]\|h|\[(?:Hermandad|Guild)\]) (.+?): ", RegexOptions.IgnoreCase);
  static readonly Regex DATOS = new Regex(@"^\d+/\d+ [\d:.]+  \[\d+\. Wargames\] ([^:]+): (WGC2~\d+~\d+~\d+~|WGB1~[A-Z]~)Eternal Reapers~", RegexOptions.IgnoreCase);
  static readonly Regex ADORNO = new Regex(@"\|c[0-9a-fA-F]{8}|\|r|\|H[^|]*\|h|\|h|<[^>]*>|[\[\]]");
  class Archivo { public long Pos; public byte[] Resto = new byte[0]; public string Id; }
  class Envio { public string Origen, Linea; public DateTime Hora; }
  readonly Dictionary<string, Archivo> A = new Dictionary<string, Archivo>(); readonly List<Envio> cola = new List<Envio>();
  HashSet<string> miembros = new HashSet<string>(); readonly string logs, id, anon, clave, api; bool primera = true;
  readonly Dictionary<string, HashSet<string>> partes = new Dictionary<string, HashSet<string>>();
  DateTime pideMiembros = DateTime.MinValue, latido = DateTime.MinValue, reintento = DateTime.MinValue;
  // Lo que enseña la ventana
  public volatile bool Internet = true, ClaveMala; public volatile int Conectados, Bot = -1; public DateTime Lista, Chat; public readonly object Cerrojo = new object(); public volatile bool Parar;

  public Lector() {
    logs = Path.Combine(Comun.Leer("wow"), "Logs"); id = Comun.Leer("id"); anon = Comun.TextoRecurso("anon"); clave = Comun.TextoRecurso("clave"); api = (Comun.Prueba ? Environment.GetEnvironmentVariable("ETB_API") : null) ?? API;
    ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;
    var h = new Thread(Vuelta); h.IsBackground = true; h.Start();
  }
  string Pedir(string ruta, string cuerpo) {
    var q = (HttpWebRequest)WebRequest.Create(api + ruta); q.Timeout = 12000; q.Headers["apikey"] = anon; q.Headers["Authorization"] = "Bearer " + anon; q.UserAgent = "EternalBot";
    if (cuerpo != null) { q.Method = "POST"; q.ContentType = "application/json"; var b = Encoding.UTF8.GetBytes(cuerpo); using (var s = q.GetRequestStream()) s.Write(b, 0, b.Length); }
    using (var r = q.GetResponse()) using (var s = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) return s.ReadToEnd();
  }
  void Vuelta() {
    while (!Parar) {
      try {
        if (DateTime.Now > pideMiembros) CargarMiembros();
        if (miembros.Count > 0) Mirar();
        if (DateTime.Now > reintento) Mandar();
      } catch (Exception x) { Comun.Anotar(x.Message); Thread.Sleep(3000); }
      Thread.Sleep(400);
    }
  }
  // Solo sale de este PC lo que escriben miembros de Eternal Reapers: con un personaje de otra hermandad no se envía nada
  void CargarMiembros() {
    try {
      var j = new JavaScriptSerializer(); j.MaxJsonLength = 20000000;
      var L = (object[])j.DeserializeObject(Pedir("registros?select=datos&sitio=eq.er&col=eq.datos&id=eq.roster", null)); var M = new HashSet<string>();
      if (L.Length > 0) { var d = (Dictionary<string, object>)((Dictionary<string, object>)L[0])["datos"]; if ((string)d["gremio"] == Comun.GREMIO) foreach (Dictionary<string, object> m in (object[])d["lista"]) M.Add((string)m["n"]); }
      if (M.Count > 0) { miembros = M; Comun.Anotar(M.Count + " miembros de la hermandad cargados."); }
      Internet = true; pideMiembros = DateTime.Now.AddMinutes(M.Count > 0 ? 20 : 1);
    } catch (Exception x) { Internet = false; pideMiembros = DateTime.Now.AddSeconds(30); Comun.Anotar("Sin conexión: " + x.Message); }
  }
  void Mirar() {
    if (!Directory.Exists(logs)) { primera = false; return; }
    foreach (var f in Directory.GetFiles(logs, "*WoWChatLog.txt")) {
      Archivo a; long largo = new FileInfo(f).Length;
      using (var s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
        largo = s.Length;
        if (!A.TryGetValue(f, out a)) {
          a = new Archivo(); a.Pos = primera ? largo : 0; A[f] = a;
          uint h = 2166136261; foreach (char c in Path.GetFileName(f)) h = (h ^ c) * 16777619; a.Id = id + "-" + h.ToString("x8");
        }
        if (largo < a.Pos) { a.Pos = 0; a.Resto = new byte[0]; }
        if (largo == a.Pos) continue;
        int n = (int)Math.Min(largo - a.Pos, 1 << 20); var b = new byte[a.Resto.Length + n]; Buffer.BlockCopy(a.Resto, 0, b, 0, a.Resto.Length);
        s.Position = a.Pos; int k = s.Read(b, a.Resto.Length, n); a.Pos += k; int total = a.Resto.Length + k, ini = 0;
        for (int i = 0; i < total; i++) if (b[i] == 10) { Linea(Encoding.UTF8.GetString(b, ini, i - ini).TrimEnd('\r'), a.Id); ini = i + 1; }
        a.Resto = new byte[total - ini]; Buffer.BlockCopy(b, ini, a.Resto, 0, total - ini);
      }
    }
    primera = false;
  }
  void Linea(string t, string origen) {
    if (t.Length > 1100) return;
    var m = HERMANDAD.Match(t); bool chat = m.Success;
    if (chat) {
      if (!miembros.Contains(ADORNO.Replace(m.Groups[4].Value, "").Trim())) return;
      double s = DateTime.Now.TimeOfDay.TotalSeconds - (int.Parse(m.Groups[1].Value) * 3600 + int.Parse(m.Groups[2].Value) * 60 + int.Parse(m.Groups[3].Value)); if (s < -43200) s += 86400;
      if (s > 90) return; // demasiado viejo: ya lo habrá enviado otro
    } else {
      m = DATOS.Match(t); if (!m.Success || !miembros.Contains(m.Groups[1].Value.Trim())) return;
    }
    lock (Cerrojo) { if (chat) Chat = DateTime.Now; else if (t.IndexOf("WGC2~", StringComparison.Ordinal) > 0) { Lista = DateTime.Now; Contar(t); } }
    if (cola.Count < 400) cola.Add(new Envio { Origen = origen, Linea = t, Hora = DateTime.Now });
  }
  void Contar(string t) {
    var c = t.Substring(t.IndexOf("WGC2~", StringComparison.Ordinal)).Split('~'); string k = c[1] + "/" + c[3]; HashSet<string> p;
    if (!partes.TryGetValue(k, out p)) { partes.Clear(); partes[k] = p = new HashSet<string>(); }
    for (int i = 5; i < c.Length; i++) { int j = c[i].IndexOf('>'); if (j < 0) continue; foreach (var x in c[i].Substring(j + 1).Split(',')) p.Add(x.Split(':')[0]); }
    if (c[2] == c[3]) Conectados = p.Count;
  }
  void Mandar() {
    cola.RemoveAll(delegate(Envio e) { return (DateTime.Now - e.Hora).TotalSeconds > 110; });
    if (cola.Count == 0 && DateTime.Now < latido) return;
    string origen = cola.Count > 0 ? cola[0].Origen : id + "-latido"; var L = new List<Envio>(); int letras = 0;
    foreach (var e in cola) { if (e.Origen != origen) continue; if (L.Count >= 80 || letras + e.Linea.Length > 25000) break; L.Add(e); letras += e.Linea.Length; }
    var lineas = new List<string>(); foreach (var e in L) lineas.Add(e.Linea);
    try {
      var j = new JavaScriptSerializer(); int hace;
      int.TryParse(Pedir("rpc/puente_enviar", j.Serialize(new { p_clave = clave, p_origen = origen, p_lineas = lineas })), out hace);
      Bot = hace; ClaveMala = false; Internet = true; foreach (var e in L) cola.Remove(e); latido = DateTime.Now.AddSeconds(30);
    } catch (WebException x) {
      var r = x.Response as HttpWebResponse; int n = r == null ? 0 : (int)r.StatusCode;
      if (n == 403) ClaveMala = true; else if (n == 0) Internet = false; else if (n == 400) foreach (var e in L) cola.Remove(e);
      reintento = DateTime.Now.AddSeconds(n == 403 ? 60 : 5); latido = reintento; Comun.Anotar("Envío: " + x.Message);
    }
  }
}

// ---------------------------------------------------------------- ventana

class Ventana : Form {
  readonly Lector L = new Lector(); readonly NotifyIcon icono = new NotifyIcon(); readonly Label luzChat, luzCon, chat, con, aviso; readonly CheckBox inicio = new CheckBox();
  readonly System.Windows.Forms.Timer reloj = new System.Windows.Forms.Timer(); readonly EventWaitHandle abrir, cerrar; readonly bool oculto; bool salir, avisado, mostrada; string ultimo;
  public Ventana(bool oculto, EventWaitHandle abrir, EventWaitHandle cerrar) {
    this.oculto = oculto; this.abrir = abrir; this.cerrar = cerrar; Text = "EternalBot · Oficiales"; Comun.Vestir(this, 400, 262, "Eternal Reapers · oficiales");
    var g = new Font("Segoe UI Semibold", 11f); var punto = new Font("Segoe UI", 14f); var c = Color.FromArgb(200, 192, 186);
    luzChat = Comun.Poner(this, "●", 22, 98, 26, 28, punto, Color.Gray); Comun.Poner(this, "Chat de hermandad", 50, 101, 156, 24, g, Comun.TEXTO); chat = Comun.Poner(this, "", 208, 102, 180, 24, Font, c);
    luzCon = Comun.Poner(this, "●", 22, 130, 26, 28, punto, Color.Gray); Comun.Poner(this, "Conectados", 50, 133, 156, 24, g, Comun.TEXTO); con = Comun.Poner(this, "", 208, 134, 180, 24, Font, c);
    aviso = Comun.Poner(this, "", 24, 166, 364, 20, new Font("Segoe UI", 8.5f), Comun.SUAVE);
    inicio.Text = "Abrir al iniciar Windows"; inicio.SetBounds(24, 190, 300, 24); using (var k = Registry.CurrentUser.OpenSubKey(Comun.RUN)) inicio.Checked = Comun.Prueba || k != null && k.GetValue(Comun.NOMBRE) != null;
    inicio.CheckedChanged += delegate { if (Comun.Prueba) return; using (var k = Registry.CurrentUser.CreateSubKey(Comun.RUN)) if (inicio.Checked) k.SetValue(Comun.NOMBRE, "\"" + Comun.Exe + "\" /oculto"); else k.DeleteValue(Comun.NOMBRE, false); }; Controls.Add(inicio);
    Comun.Boton(this, "Cambiar carpeta", 24, 218, 168, delegate { Process.Start(Application.ExecutablePath, "/instalar"); }); Comun.Boton(this, "Ocultar", 208, 218, 168, delegate { Esconder(); });
    icono.Icon = new Icon(Icon, SystemInformation.SmallIconSize); icono.Visible = true; var m = new ContextMenuStrip();
    m.Items.Add("Abrir", null, delegate { Mostrar(); }); m.Items.Add("Ver registro", null, delegate { try { Process.Start(Path.Combine(Comun.Casa, "registro.txt")); } catch { } }); m.Items.Add("Salir", null, delegate { salir = true; Close(); });
    icono.ContextMenuStrip = m; icono.MouseClick += delegate(object o, MouseEventArgs e) { if (e.Button == MouseButtons.Left) Mostrar(); };
    FormClosing += delegate(object o, FormClosingEventArgs e) { if (!salir && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Esconder(); return; } L.Parar = true; icono.Visible = false; };
    reloj.Interval = 700; reloj.Tick += delegate { Repasar(); }; IntPtr hecho = Handle; Repasar(); reloj.Start();
  }
  protected override void SetVisibleCore(bool v) { base.SetVisibleCore(oculto && !mostrada ? false : v); }
  void Mostrar() { mostrada = true; Show(); WindowState = FormWindowState.Normal; Activate(); }
  void Esconder() { mostrada = true; Hide(); if (!avisado) { avisado = true; icono.ShowBalloonTip(5000, "EternalBot sigue en marcha", "Está aquí, junto al reloj. Para cerrarlo del todo: clic derecho y Salir.", ToolTipIcon.Info); } }
  void Repasar() {
    if (cerrar.WaitOne(0)) { salir = true; Close(); return; }
    if (abrir.WaitOne(0)) Mostrar();
    DateTime l, h; lock (L.Cerrojo) { l = L.Lista; h = L.Chat; }
    bool hay = (DateTime.Now - l).TotalMinutes < 8; Color k = hay ? Comun.VERDE : Comun.AMBAR; string a = "", t1, t2;
    if (L.ClaveMala) { k = Comun.ROJO; t1 = t2 = "Clave anulada"; a = "Pide a Don Arequipa el instalador nuevo."; }
    else if (!L.Internet) { k = Comun.ROJO; t1 = t2 = "Sin conexión"; a = "Revisa tu internet; lo reintento solo."; }
    else if (!hay) { t1 = t2 = "Esperando al juego"; a = "Entra al juego con un personaje de Eternal Reapers."; }
    else { t1 = h > DateTime.MinValue ? "Último a las " + h.ToString("HH:mm") : "Escuchando"; t2 = L.Conectados + " en línea"; if (L.Bot > 90) { k = Comun.AMBAR; a = "El bot está apagado ahora mismo: no se publica en Discord."; } }
    luzChat.ForeColor = luzCon.ForeColor = k; if (chat.Text != t1) chat.Text = t1; if (con.Text != t2) con.Text = t2; if (aviso.Text != a) aviso.Text = a;
    string d = "EternalBot · " + t2; if (d != ultimo) icono.Text = ultimo = d;
  }
}

static class Programa {
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [STAThread] static int Main(string[] a) {
    SetProcessDPIAware(); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
    if (Array.IndexOf(a, "/desinstalar") >= 0) { Instalador.Quitar(); return 0; }
    if (Comun.Prueba && a.Length > 1 && a[0] == "/hacer") { string e = Instalador.Hacer(a[1], false); if (e != null) Comun.Anotar(e); return e == null ? 0 : 1; }
    bool dentro = Application.ExecutablePath.Equals(Comun.Exe, StringComparison.OrdinalIgnoreCase);
    if (!dentro || Array.IndexOf(a, "/instalar") >= 0 || !Instalador.EsWow(Comun.Leer("wow"))) { Application.Run(new Instalador()); return 0; }
    bool nuevo, x; using (var abrir = Comun.Aviso("abrir", out nuevo)) { if (!nuevo) { abrir.Set(); return 0; } using (var cerrar = Comun.Aviso("cerrar", out x)) Application.Run(new Ventana(Array.IndexOf(a, "/oculto") >= 0, abrir, cerrar)); }
    return 0;
  }
}
