@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20 or newer is required on the HOST computer. & pause & exit /b 1)
if not defined PSYFLOW_DB set "PSYFLOW_DB=%USERPROFILE%\PSYflow_Data\workspace.json"
if not defined PORT set "PORT=8080"
set "PSYFLOW_HOST=127.0.0.1"
if exist "%PSYFLOW_DB%" (echo Database already exists. Refusing to initialize. Use Start_Workspace.bat. & pause & exit /b 1)
echo This creates a NEW workspace with 70 proposed catalog items and an empty board.
echo If you have progress in V1.1, use Import_Existing_Workspace.bat instead.
choice /C YN /M "Create a brand-new workspace"
if errorlevel 2 exit /b 0
echo Database location: %PSYFLOW_DB%
start "" "http://localhost:%PORT%"
node server.cjs --init
pause
