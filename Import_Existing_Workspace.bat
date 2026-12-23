@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20 or newer is required on the HOST computer. & pause & exit /b 1)
if not defined PSYFLOW_DB set "PSYFLOW_DB=%USERPROFILE%\PSYflow_Data\workspace.json"
if not defined PORT set "PORT=8080"
set "PSYFLOW_HOST=127.0.0.1"
if exist "%PSYFLOW_DB%" (echo Database already exists. Import refused. Start the existing workspace. & pause & exit /b 1)
echo Stop the previous server and make a backup of its JSON file before continuing.
set /p "SOURCE=Enter the full path to the existing workspace.json file: "
if not defined SOURCE (echo No file selected. & pause & exit /b 1)
set "SOURCE=%SOURCE:"=%"
if not exist "%SOURCE%" (echo File not found. & pause & exit /b 1)
echo Importing without changing the original file. New location: %PSYFLOW_DB%
node server.cjs --import "%SOURCE%"
pause
