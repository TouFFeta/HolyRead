@echo off
cd /d "%~dp0"
setlocal enabledelayedexpansion
chcp 65001 >nul

echo ==================================================
echo   HolyRead — Creation de l'installateur Windows 11
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERREUR] Node.js n'est pas installe ou absent du PATH.
  echo Telechargez Node.js LTS sur https://nodejs.org/ puis relancez ce script.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js detecte : %NODE_VER%

where rustc >nul 2>nul
if errorlevel 1 (
  echo [ERREUR] Rust ^(rustc^) n'est pas installe ou absent du PATH.
  echo Installez Rust via https://rustup.rs/ ^(avec les Build Tools C++ Windows^) puis relancez ce script.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('rustc --version') do set RUST_VER=%%v
echo [OK] Rust detecte : %RUST_VER%

where cargo >nul 2>nul
if errorlevel 1 (
  echo [ERREUR] Cargo n'est pas installe ou absent du PATH.
  echo Installez Rust ^& Cargo via https://rustup.rs/ puis relancez ce script.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('cargo --version') do set CARGO_VER=%%v
echo [OK] Cargo detecte : %CARGO_VER%

echo.
echo [1/4] Installation des dependances npm...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo [ERREUR] Echec de npm install.
  pause
  exit /b 1
)

echo.
echo [2/4] Execution des tests automatises ^(Vitest^)...
call npm run test
if errorlevel 1 (
  echo [ERREUR] Certains tests ont echoue. Abandon de la creation de l'installateur.
  pause
  exit /b 1
)

echo.
echo [3/4] Verification TypeScript ^(tsc --noEmit^)...
call npm run lint
if errorlevel 1 (
  echo [ERREUR] Erreurs TypeScript detectees. Abandon de la creation de l'installateur.
  pause
  exit /b 1
)

if not exist "src-tauri\icons\icon.ico" (
  echo [ERREUR] Fichier src-tauri\icons\icon.ico introuvable.
  pause
  exit /b 1
)
if not exist "src-tauri\installer\sidebar.bmp" (
  echo [ERREUR] Fichier src-tauri\installer\sidebar.bmp introuvable.
  pause
  exit /b 1
)
if not exist "src-tauri\installer\header.bmp" (
  echo [ERREUR] Fichier src-tauri\installer\header.bmp introuvable.
  pause
  exit /b 1
)
if not exist "src-tauri\installer\hooks.nsh" (
  echo [ERREUR] Fichier src-tauri\installer\hooks.nsh introuvable.
  pause
  exit /b 1
)

echo.
echo [4/4] Generation de l'installateur NSIS ^(Tauri v2 Release^)...
set "CARGO_HTTP_MULTIPLEXING=false"
set "CARGO_HTTP_TIMEOUT=120"
set "CARGO_NET_RETRY=10"

call npx tauri build
if errorlevel 1 (
  echo [ERREUR] Echec de npx tauri build.
  pause
  exit /b 1
)

set "SETUP_EXE="
for /f "delims=" %%F in ('dir /b /o:-d "src-tauri\target\release\bundle\nsis\*-setup.exe" 2^>nul') do (
  if not defined SETUP_EXE set "SETUP_EXE=src-tauri\target\release\bundle\nsis\%%F"
)

if not defined SETUP_EXE (
  echo [ERREUR] Aucun installateur *-setup.exe trouve dans src-tauri\target\release\bundle\nsis\.
  pause
  exit /b 1
)

if not exist "release" mkdir "release"
copy /Y "%SETUP_EXE%" "release\HolyRead-Setup.exe" >nul
if errorlevel 1 (
  echo [ERREUR] Impossible de copier l'installateur vers release\HolyRead-Setup.exe.
  pause
  exit /b 1
)

echo.
echo ==================================================
echo   SUCCES ! Installateur Windows 11 genere :
echo   - Original Tauri : %SETUP_EXE%
echo   - Copie directe  : release\HolyRead-Setup.exe
echo ==================================================
pause
