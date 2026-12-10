@echo off
rem AI omikuji: opens the back monitor in the same Chrome as start-booth.bat. Run start-booth.bat first.
cd /d "%~dp0"
start "" chrome --user-data-dir="%LOCALAPPDATA%\AIomikuji-Chrome" --new-window "%~dp0monitor.html"
exit /b 0
