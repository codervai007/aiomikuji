@echo off
rem AI omikuji: opens the booth in Chrome from this folder (no internet, no install needed).
rem A separate Chrome profile is used so these settings work even when Chrome is already open,
rem and the booths records stay in that profile.
cd /d "%~dp0"
start "" chrome --user-data-dir="%LOCALAPPDATA%\AIomikuji-Chrome" --no-first-run --allow-file-access-from-files --autoplay-policy=no-user-gesture-required --kiosk-printing --start-maximized "%~dp0omikuji.html"
exit /b 0
