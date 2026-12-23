@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20 or newer is required on the HOST computer. & pause & exit /b 1)
if not defined PSYFLOW_DB set "PSYFLOW_DB=%USERPROFILE%\PSYflow_Data\workspace.json"
if not defined PORT set "PORT=8080"
set "PSYFLOW_HOST=127.0.0.1"
if not exist "%PSYFLOW_DB%" (
 echo No database found at %PSYFLOW_DB%.
 echo Use Import_Existing_Workspace.bat to preserve old progress.
 echo Use Initialize_New_Workspace.bat ONLY for a genuinely new workspace.
 pause
 exit /b 1
)
echo Opening existing database: %PSYFLOW_DB%
echo Keep this window open while using the workspace.
start "" "http://localhost:%PORT%"
node server.cjs
pause
