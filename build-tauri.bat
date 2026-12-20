@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul

echo ==================================================
echo   HolyRead — Packaging Windows 11 (.exe / Tauri v2)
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
  echo [ERREUR] Certains tests ont echoue. Abandon du packaging.
  pause
  exit /b 1
)

echo.
echo [3/4] Verification TypeScript ^(tsc --noEmit^)...
call npm run lint
if errorlevel 1 (
  echo [ERREUR] Erreurs TypeScript detectees. Abandon du packaging.
  pause
  exit /b 1
)

if not exist "src-tauri\icons\icon.ico" (
  echo [ERREUR] Fichier src-tauri\icons\icon.ico introuvable.
  pause
  exit /b 1
)

echo.
echo [4/4] Compilation React + Rust ^(Tauri v2 Release^)...
call npx tauri build
if errorlevel 1 (
  echo [ERREUR] Echec de npx tauri build.
  pause
  exit /b 1
)

echo.
echo ==================================================
echo   SUCCES ! Executables generes :
echo   - Executable autonome ^(sans installation^) :
echo     src-tauri\target\release\holyread.exe
echo   - Installateur Windows ^(NSIS^) :
echo     src-tauri\target\release\bundle\nsis\
echo ==================================================
pause
