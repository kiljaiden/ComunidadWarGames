@echo off
rem Crea EternalBot.exe con el compilador que ya trae Windows
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /win32icon:EternalBot.ico /resource:logo.png,logo /out:..\EternalBot.exe EternalBot.cs
if errorlevel 1 pause
