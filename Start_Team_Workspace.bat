@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 20 or newer is required on the HOST computer. & pause & exit /b 1)
if not defined PSYFLOW_DB set "PSYFLOW_DB=%USERPROFILE%\PSYflow_Data\workspace.json"
if not exist "%PSYFLOW_DB%" (echo No existing database. Initialize or import it locally first. & pause & exit /b 1)
echo This binds the app to an internal network interface, not just localhost.
echo ONLY proceed with IT approval, firewall restrictions and approved HTTPS.
echo Change the supplied shared editor password before team deployment.
echo Prefer using the secure reverse-proxy setup documented in README.txt.
choice /C YN /M "Confirm approved network setup"
if errorlevel 2 exit /b 0
set "PSYFLOW_APPROVED_NETWORK=1"
set "PSYFLOW_HOST=0.0.0.0"
node server.cjs
pause
