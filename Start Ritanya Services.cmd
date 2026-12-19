@echo off
setlocal
cd /d "%~dp0"
node ops\services.mjs
if errorlevel 1 pause
