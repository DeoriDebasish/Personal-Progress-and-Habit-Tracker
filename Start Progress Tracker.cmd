@echo off
title Progress Tracker
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto no_node

rem On the internet since it moved there. This opens it, and keeps a copy in the data folder.
if exist online.json goto online

rem Already running? Then only open the page.
node -e "const s = require('net').connect(5210, 'localhost', () => s.destroy()); const no = () => { s.destroy(); process.exitCode = 1 }; s.on('error', no).setTimeout(900, no)"
if not errorlevel 1 goto show

rem npm writes this file last, so it also tells whether an earlier setup was cut off.
if exist node_modules\.package-lock.json goto run
echo Setting up. This happens only once and can take a few minutes.
echo.
call npm install
if errorlevel 1 goto failed

:run
echo Starting. Your browser opens by itself in a few seconds.
node node_modules\vite\bin\vite.js build --logLevel warn
if errorlevel 1 goto failed
echo.
echo Keep this window open while you use the tracker. Closing it stops the tracker.
node node_modules\vite\bin\vite.js preview --open
if errorlevel 1 goto failed
exit /b

:online
node scripts\open.ts
if errorlevel 1 pause
exit /b

:show
start "" http://localhost:5210
exit /b

:no_node
echo The tracker needs Node.js, and this computer does not have it yet.
echo Get it from https://nodejs.org, install it, then open this file again.
echo.
pause
exit /b 1

:failed
echo.
echo Something went wrong. Copy the text above and send it to Claude.
echo.
pause
exit /b 1
