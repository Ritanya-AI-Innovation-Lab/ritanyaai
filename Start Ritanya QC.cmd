@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24 or later, then reopen this launcher.
 pause
 exit /b 1
)
node ops\launch.mjs
if errorlevel 1 pause
