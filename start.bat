@echo off
setlocal EnableExtensions
chcp 65001 >nul
title Koi Pond 3D

set "SCRIPT_DIR=%~dp0"
if exist "%SCRIPT_DIR%koi-pond\package.json" (
  cd /d "%SCRIPT_DIR%koi-pond"
) else (
  cd /d "%SCRIPT_DIR%"
)

if not exist "package.json" goto err_project

set "NODE_BIN="
for %%I in (node.exe) do set "NODE_BIN=%%~$PATH:I"
if not defined NODE_BIN if exist "C:\Program Files\nodejs\node.exe" set "NODE_BIN=C:\Program Files\nodejs\node.exe"
if not defined NODE_BIN if exist "%LocalAppData%\Programs\nodejs\node.exe" set "NODE_BIN=%LocalAppData%\Programs\nodejs\node.exe"
if not defined NODE_BIN if exist "C:\Program Files (x86)\nodejs\node.exe" set "NODE_BIN=C:\Program Files (x86)\nodejs\node.exe"
if not defined NODE_BIN goto err_node

for %%D in ("%NODE_BIN%") do set "PATH=%%~dpD;%PATH%"

set "NPM_BIN="
for %%I in (npm.cmd) do set "NPM_BIN=%%~$PATH:I"

if exist "node_modules\vite\bin\vite.js" goto deps_ok
if not defined NPM_BIN goto err_npm
echo Установка зависимостей npm...
call "%NPM_BIN%" install
if errorlevel 1 goto err_install

:deps_ok
"%NODE_BIN%" "scripts\dev-launcher.mjs"
if errorlevel 1 goto err_vite
exit /b 0

:err_project
echo [ОШИБКА] package.json не найден в "%CD%"
pause
exit /b 1

:err_node
echo [ОШИБКА] Node.js не найден. Установите Node.js LTS: https://nodejs.org/
pause
exit /b 1

:err_npm
echo [ОШИБКА] Зависимости не установлены и npm.cmd не найден.
pause
exit /b 1

:err_install
echo [ОШИБКА] Ошибка установки зависимостей npm.
pause
exit /b 1

:err_vite
echo.
echo [ОШИБКА] Сервер завершился с ошибкой.
pause
exit /b 1