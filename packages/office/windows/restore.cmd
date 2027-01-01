@echo off
rem Restore a backup
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs" & exit /b)
"%~dp0..\node\node.exe" "%~dp0..\launcher\src\cli.js" restore
pause
