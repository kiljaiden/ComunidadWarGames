"""Crea el instalador de oficiales. Uso: py crear.py <clave.txt> <Auto.lua> <salida.exe>
La clave y el .exe NO se suben al repositorio: quien tenga el instalador puede enviar datos al bot."""
import re, subprocess, sys, tempfile, pathlib
A = pathlib.Path(__file__).resolve().parent; R = A.parent.parent
clave, auto, salida = map(lambda x: pathlib.Path(x).resolve(), sys.argv[1:4])
with tempfile.TemporaryDirectory() as t:
    anon = pathlib.Path(t) / 'anon.txt'; anon.write_text(re.search(r'eyJ[\w.-]+', (R / 'js/config.js').read_text(encoding='utf-8'))[0])
    G = R / 'addon/WGRoster'
    rec = [(A / 'logo.png', 'logo'), (anon, 'anon'), (clave, 'clave'), (auto, 'addon.Auto.lua')] + [(G / f, 'addon.' + f) for f in ('WGRoster.toc', 'Canal.lua', 'WGRoster.lua', 'Banda.lua')]
    subprocess.run([r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe', '-nologo', '-codepage:65001', '-target:winexe', f'-win32icon:{A / "EternalBot.ico"}', '-r:System.Web.Extensions.dll',
                    *[f'-resource:{f},{n}' for f, n in rec], f'-out:{salida}', str(A / 'Oficiales.cs')], check=True)
print(salida, salida.stat().st_size)
