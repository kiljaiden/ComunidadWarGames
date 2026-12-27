// EternalBot para Windows: lleva el bot de Discord y WG Sync en segundo plano, con un icono junto al reloj.
// Creado por Don Arequipa - Líder de la Comunidad Wargames.
// Se compila con el compilador que ya trae Windows (ver "Crear programa.bat").
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("EternalBot")]
[assembly: AssemblyProduct("EternalBot")]
[assembly: AssemblyCompany("Comunidad Wargames")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Win {
  [DllImport("user32.dll")] static extern bool EnumWindows(Fn f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  delegate bool Fn(IntPtr h, IntPtr p);
  // ¿Hay una ventana de consola (la «ventana negra») con ese título?
  public static bool HayConsola(string titulo) {
    bool si = false;
    EnumWindows(delegate(IntPtr h, IntPtr p) {
      if (!IsWindowVisible(h)) return true;
      var c = new StringBuilder(80); GetClassName(h, c, 80); string k = c.ToString();
      if (k != "ConsoleWindowClass" && k != "CASCADIA_HOSTING_WINDOW_CLASS") return true;
      var t = new StringBuilder(300); GetWindowText(h, t, 300);
      string q = t.ToString(); int i = q.IndexOf(":  "); if (i >= 0) q = q.Substring(i + 1); // «Administrador:  EternalBot»
      if (q.Trim().Equals(titulo, StringComparison.OrdinalIgnoreCase)) si = true;
      return !si;
    }, IntPtr.Zero);
    return si;
  }

  // Los procesos hijos se cierran siempre con el programa, aunque este se cierre mal
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a, string n);
  [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr j, int c, IntPtr i, uint n);
  [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);
  [StructLayout(LayoutKind.Sequential)] struct Basico { public long a, b; public uint Flags; public UIntPtr c, d; public uint e; public UIntPtr f; public uint g, h; }
  [StructLayout(LayoutKind.Sequential)] struct Extendido { public Basico B; public ulong i1, i2, i3, i4, i5, i6; public UIntPtr m1, m2, m3, m4; }
  static IntPtr job;
  public static void Atar(Process p) {
    if (job == IntPtr.Zero) {
      job = CreateJobObject(IntPtr.Zero, null);
      var x = new Extendido(); x.B.Flags = 0x2000;
      int n = Marshal.SizeOf(x); IntPtr m = Marshal.AllocHGlobal(n);
      Marshal.StructureToPtr(x, m, false); SetInformationJobObject(job, 9, m, (uint)n); Marshal.FreeHGlobal(m);
    }
    AssignProcessToJobObject(job, p.Handle);
  }
}

class Servicio {
  public string Nombre, Consola, Programa, Argumentos, Carpeta, Listo, Estado = "Parado";
  public Encoding Texto; public Color Luz = Color.Gray;
  public Action<string> Anotar; public Func<string, bool> Senal;
  Process p; DateTime proximo = DateTime.MinValue, inicio; int fallos; volatile bool activo; volatile int salida;
  public bool Activo { get { return p != null && activo; } }

  // Se llama cada segundo desde la ventana
  public void Latido(bool prueba) {
    if (p != null && p.HasExited) {
      salida = p.ExitCode; p.Dispose(); p = null; activo = false;
      if ((DateTime.Now - inicio).TotalMinutes > 5) fallos = 0;
      fallos++; proximo = DateTime.Now.AddSeconds(Math.Min(120, 10 * fallos));
      Anotar(Nombre + (salida == 3 ? ": ya hay otro abierto." : ": se ha parado; vuelvo a abrirlo en " + Math.Min(120, 10 * fallos) + " s."));
    }
    if (p != null) { Estado = activo ? "En marcha" : "Conectando…"; Luz = activo ? Color.FromArgb(70, 200, 110) : Color.Goldenrod; return; }
    if (!prueba && Win.HayConsola(Consola)) { Estado = "Cierra la ventana negra de " + Nombre + " y arranco solo"; Luz = Color.Goldenrod; return; }
    if (DateTime.Now < proximo) { Estado = salida == 3 ? "Ya hay otro abierto; lo reintento" : "Con problemas; lo reintento"; Luz = Color.IndianRed; return; }
    Abrir();
  }
  void Abrir() {
    try {
      var s = new ProcessStartInfo(Programa, Argumentos);
      s.WorkingDirectory = Carpeta; s.UseShellExecute = false; s.CreateNoWindow = true;
      s.RedirectStandardOutput = s.RedirectStandardError = true; s.StandardOutputEncoding = s.StandardErrorEncoding = Texto;
      s.EnvironmentVariables["ETERNALBOT_APP"] = "1";
      var q = new Process(); q.StartInfo = s;
      DataReceivedEventHandler h = delegate(object o, DataReceivedEventArgs e) {
        if (string.IsNullOrWhiteSpace(e.Data)) return;
        if (Senal != null && Senal(e.Data.Trim())) return;
        if (e.Data.IndexOf(Listo, StringComparison.OrdinalIgnoreCase) >= 0) activo = true;
        Anotar(e.Data.Trim());
      };
      q.OutputDataReceived += h; q.ErrorDataReceived += h;
      activo = false; q.Start(); Win.Atar(q); q.BeginOutputReadLine(); q.BeginErrorReadLine();
      p = q; inicio = DateTime.Now; Estado = "Conectando…"; Luz = Color.Goldenrod;
    } catch (Exception x) { fallos++; proximo = DateTime.Now.AddSeconds(30); Anotar(Nombre + ": " + x.Message); }
  }
  public void Cerrar() {
    if (p != null) { try { p.Kill(); p.WaitForExit(3000); } catch { } p.Dispose(); p = null; }
    activo = false; fallos = 0; proximo = DateTime.MinValue;
  }
}

class Ventana : Form {
  const string CLAVE = @"Software\Microsoft\Windows\CurrentVersion\Run";
  readonly string dir = AppDomain.CurrentDomain.BaseDirectory;
  readonly bool prueba; bool salir, avisado; readonly bool oculto;
  readonly List<Servicio> S = new List<Servicio>(); Label luzChat, luzCon, chat, con, aviso;
  // Lo que cuenta el bot: última lista del juego, último mensaje y fallos de cada canal
  DateTime hLista, hChat; int cuantos; string malChat, malCon;
  readonly NotifyIcon icono = new NotifyIcon(); readonly CheckBox conWindows = new CheckBox();
  readonly System.Windows.Forms.Timer reloj = new System.Windows.Forms.Timer(); readonly EventWaitHandle abrir;
  readonly object cerrojo = new object(); string ultimoTexto;

  public Ventana(bool oculto, bool prueba, EventWaitHandle abrir) {
    this.oculto = oculto; this.prueba = prueba; this.abrir = abrir;
    Text = "EternalBot"; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    BackColor = Color.FromArgb(18, 16, 20); ForeColor = Color.FromArgb(235, 230, 225); Font = new Font("Segoe UI", 10f);
    AutoScaleMode = AutoScaleMode.Dpi; ClientSize = new Size(400, 262); FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;

    var logo = new PictureBox(); logo.SetBounds(20, 16, 64, 64); logo.SizeMode = PictureBoxSizeMode.Zoom; logo.Image = Image.FromStream(Assembly.GetExecutingAssembly().GetManifestResourceStream("logo"));
    Controls.Add(logo);
    Poner("EternalBot", 98, 20, 290, 32, new Font("Segoe UI Semibold", 17f), ForeColor);
    Poner("Eternal Reapers", 100, 54, 290, 22, Font, Color.FromArgb(170, 160, 155));

    var bot = new Servicio(); bot.Nombre = "EternalBot"; bot.Consola = "EternalBot"; bot.Carpeta = dir; bot.Programa = BuscarNode(); bot.Argumentos = "index.js"; bot.Listo = "conectado como"; bot.Texto = new UTF8Encoding(false); S.Add(bot);
    string sync = Path.GetFullPath(Path.Combine(dir, @"..\WGSync"));
    if (File.Exists(Path.Combine(sync, "WGSync.ps1"))) {
      var w = new Servicio(); w.Nombre = "WG Sync"; w.Consola = "WG Sync - Comunidad Wargames"; w.Carpeta = sync; w.Programa = "powershell.exe"; w.Argumentos = "-NoProfile -ExecutionPolicy Bypass -File WGSync.ps1"; w.Listo = "WG Sync";
      w.Texto = Encoding.GetEncoding(CultureInfo.CurrentCulture.TextInfo.OEMCodePage); S.Add(w);
    }
    foreach (var s in S) s.Anotar = Anotar;
    bot.Senal = Senal;
    var g = new Font("Segoe UI Semibold", 11f); var punto = new Font("Segoe UI", 14f);
    luzChat = Poner("●", 22, 98, 26, 28, punto, Color.Gray); Poner("Chat de hermandad", 50, 101, 156, 24, g, ForeColor); chat = Poner("", 208, 102, 180, 24, Font, Color.FromArgb(200, 192, 186));
    luzCon = Poner("●", 22, 130, 26, 28, punto, Color.Gray); Poner("Conectados", 50, 133, 156, 24, g, ForeColor); con = Poner("", 208, 134, 180, 24, Font, Color.FromArgb(200, 192, 186));
    aviso = Poner("", 24, 166, 364, 20, new Font("Segoe UI", 8.5f), Color.FromArgb(150, 142, 138));
    // La primera vez se deja puesto que se abra con Windows; después manda la casilla
    if (!prueba) using (var k = Registry.CurrentUser.CreateSubKey(@"Software\EternalBot")) if (k.GetValue("listo") == null) { k.SetValue("listo", 1); PonerArranque(true); }
    conWindows.Text = "Abrir al iniciar Windows"; conWindows.SetBounds(24, 190, 300, 24); conWindows.Checked = prueba || LeerArranque();
    conWindows.CheckedChanged += delegate { if (!prueba) PonerArranque(conWindows.Checked); }; Controls.Add(conWindows);
    Boton("Reiniciar", 24, delegate { Reiniciar(); });
    Boton("Ocultar", 208, delegate { Esconder(); });

    icono.Icon = new Icon(Icon, SystemInformation.SmallIconSize); icono.Text = "EternalBot"; icono.Visible = true;
    var m = new ContextMenuStrip();
    m.Items.Add("Abrir", null, delegate { Mostrar(); }).Font = new Font(m.Font, FontStyle.Bold);
    m.Items.Add("Reiniciar", null, delegate { Reiniciar(); });
    m.Items.Add("Ver registro", null, delegate { Lanzar("registro.txt"); });
    m.Items.Add("Cambiar token", null, delegate { Lanzar("Cambiar token.bat"); });
    m.Items.Add(new ToolStripSeparator()); m.Items.Add("Salir", null, delegate { salir = true; Close(); });
    icono.ContextMenuStrip = m; icono.MouseClick += delegate(object o, MouseEventArgs e) { if (e.Button == MouseButtons.Left) Mostrar(); };
    FormClosing += delegate(object o, FormClosingEventArgs e) {
      if (!salir && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Esconder(); return; }
      reloj.Stop(); foreach (var s in S) s.Cerrar(); icono.Visible = false;
    };
    reloj.Interval = 1000; reloj.Tick += delegate { Repasar(); };
    IntPtr hecho = Handle; Repasar(); reloj.Start();
  }
  // Arranca escondido cuando lo abre Windows
  protected override void SetVisibleCore(bool v) { base.SetVisibleCore(oculto && !avisado && !mostrada ? false : v); }
  bool mostrada;
  void Mostrar() { mostrada = true; Show(); WindowState = FormWindowState.Normal; Activate(); }
  void Esconder() { mostrada = true; Hide(); if (!avisado) { avisado = true; icono.ShowBalloonTip(5000, "EternalBot sigue en marcha", "Está aquí, junto al reloj. Para cerrarlo del todo: clic derecho y Salir.", ToolTipIcon.Info); } }

  void Reiniciar() { Anotar("Reiniciando…"); foreach (var s in S) s.Cerrar(); lock (cerrojo) { hLista = hChat = DateTime.MinValue; malChat = malCon = null; } Repasar(); }

  // El bot avisa con líneas que empiezan por @; no llevan nunca lo que se habla
  bool Senal(string t) {
    lock (cerrojo) {
      if (t.StartsWith("@conectados ")) { int.TryParse(t.Substring(12), out cuantos); hLista = DateTime.Now; return true; }
      if (t == "@lista") { malCon = null; return true; }
      if (t == "@chat") { hChat = DateTime.Now; malChat = null; return true; }
      if (t.StartsWith("Chat de hermandad:") || t.StartsWith("CANAL_CHAT")) malChat = "Discord no deja escribir";
      if (t.StartsWith("Conectados:") || t.StartsWith("CANAL_CONECTADOS")) malCon = "Discord no deja escribir";
    }
    return false;
  }

  void Repasar() {
    if (abrir.WaitOne(0)) Mostrar();
    var bot = S[0]; bool falta = FaltaToken();
    for (int i = falta ? 1 : 0; i < S.Count; i++) S[i].Latido(prueba);
    Color verde = Color.FromArgb(64, 208, 110), ambar = Color.FromArgb(230, 165, 50), rojo = Color.FromArgb(222, 70, 70); string nota = "";
    lock (cerrojo) {
      if (!bot.Activo) {
        Color c = falta ? rojo : bot.Luz; string t = falta ? "Falta el token" : bot.Estado == "Conectando…" ? "Conectando…" : "En espera";
        luzChat.ForeColor = luzCon.ForeColor = c; chat.Text = con.Text = t; nota = falta ? "Clic derecho en el icono del reloj y «Cambiar token»." : bot.Estado == "Conectando…" ? "" : bot.Estado + ".";
      } else {
        bool hay = (DateTime.Now - hLista).TotalMinutes < 8;
        luzChat.ForeColor = malChat != null ? rojo : hay ? verde : ambar; chat.Text = malChat ?? (hay ? (hChat > DateTime.MinValue ? "Último a las " + hChat.ToString("HH:mm") : "Escuchando") : "Esperando al juego");
        luzCon.ForeColor = malCon != null ? rojo : hay ? verde : ambar; con.Text = malCon ?? (hay ? cuantos + " en línea" : "Esperando al juego");
        if (!hay) nota = "Entra al juego con un personaje de Eternal Reapers.";
        else if (S.Count > 1 && !S[1].Activo) nota = "Web: " + S[1].Estado + ".";
      }
    }
    if (aviso.Text != nota) aviso.Text = nota;
    string d = "EternalBot · chat: " + chat.Text + " · " + con.Text; if (d.Length > 63) d = d.Substring(0, 62) + "…"; if (d != ultimoTexto) icono.Text = ultimoTexto = d;
  }
  bool FaltaToken() { try { return File.ReadAllText(Path.Combine(dir, ".env")).Contains("DISCORD_TOKEN=pega_aqui"); } catch { return true; } }
  void Anotar(string t) {
    lock (this) {
      try { string f = Path.Combine(dir, "registro.txt"); if (File.Exists(f) && new FileInfo(f).Length > 1000000) File.Delete(f); File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss  ") + t + "\r\n", Encoding.UTF8); } catch { }
    }
  }
  void Lanzar(string f) { try { Process.Start(new ProcessStartInfo(Path.Combine(dir, f)) { WorkingDirectory = dir }); } catch (Exception x) { Anotar(x.Message); } }
  static string BuscarNode() {
    foreach (var d in new[] { Environment.GetEnvironmentVariable("ProgramW6432"), Environment.GetEnvironmentVariable("ProgramFiles") }) { if (d == null) continue; string f = Path.Combine(d, @"nodejs\node.exe"); if (File.Exists(f)) return f; }
    return "node.exe";
  }
  bool LeerArranque() { using (var k = Registry.CurrentUser.OpenSubKey(CLAVE)) return k != null && k.GetValue("EternalBot") != null; }
  void PonerArranque(bool si) {
    using (var k = Registry.CurrentUser.CreateSubKey(CLAVE)) { if (si) k.SetValue("EternalBot", "\"" + Application.ExecutablePath + "\" /oculto"); else k.DeleteValue("EternalBot", false); }
    Anotar(si ? "Se abrirá solo, escondido junto al reloj, al encender el PC." : "Ya no se abrirá al encender el PC.");
  }
  Label Poner(string t, int x, int y, int w, int h, Font f, Color c) { var l = new Label(); l.Text = t; l.SetBounds(x, y, w, h); l.Font = f; l.ForeColor = c; l.AutoEllipsis = true; Controls.Add(l); return l; }
  Button Boton(string t, int x, EventHandler h) {
    var b = new Button(); b.Text = t; b.SetBounds(x, 218, 168, 32); b.FlatStyle = FlatStyle.Flat; b.FlatAppearance.BorderColor = Color.FromArgb(120, 30, 40); b.BackColor = Color.FromArgb(44, 24, 30); b.Click += h; Controls.Add(b); return b;
  }
}

static class Programa {
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [STAThread] static void Main(string[] a) {
    bool prueba = Array.IndexOf(a, "/prueba") >= 0, nuevo;
    // Uno solo por carpeta: si ya está abierto, se enseña su ventana
    string id = "EternalBot-" + AppDomain.CurrentDomain.BaseDirectory.ToLowerInvariant().GetHashCode();
    using (var abrir = new EventWaitHandle(false, EventResetMode.AutoReset, id, out nuevo)) {
      if (!nuevo) { abrir.Set(); return; }
      SetProcessDPIAware(); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
      Application.Run(new Ventana(Array.IndexOf(a, "/oculto") >= 0, prueba, abrir));
    }
  }
}
