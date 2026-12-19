@echo off
rem Publica una actualizacion: sube la version, guarda los cambios y los envia a GitHub.
rem GitHub compila las APK y las apps muestran "Actualizacion disponible".
setlocal EnableExtensions
cd /d "%~dp0.."
set "LOG=%CD%\GITHUB\publicar.log"
title Publicar actualizacion de Bolirana LaNegra
where git >nul 2>nul || if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
where gh >nul 2>nul || if exist "%ProgramFiles%\GitHub CLI\gh.exe" set "PATH=%ProgramFiles%\GitHub CLI;%PATH%"
if not exist ".git" ( echo  [X] Primero ejecuta "1 - Subir a GitHub (primera vez).bat" & pause & exit /b 1 )

if not exist ".github\workflows" mkdir ".github\workflows"
copy /y "herramientas\publicar.yml" ".github\workflows\publicar.yml" >nul
for /f "delims=" %%v in ('powershell -NoProfile -Command "$t = Get-Content -Raw gradle.properties; $c = [int]([regex]::Match($t,'(?m)^VERSION_CODE=(\d+)').Groups[1].Value) + 1; $n = [regex]::Match($t,'(?m)^VERSION_NAME=([\d.]+)').Groups[1].Value; $p = $n.Split('.'); $p[$p.Length-1] = [string]([int]$p[$p.Length-1] + 1); $n2 = $p -join '.'; $t = $t -replace '(?m)^VERSION_CODE=.*$',('VERSION_CODE=' + $c) -replace '(?m)^VERSION_NAME=.*$',('VERSION_NAME=' + $n2); [IO.File]::WriteAllText((Resolve-Path gradle.properties), $t); $n2"') do set "VERSION=%%v"
echo.
echo  Nueva version: %VERSION%
set "NOTAS="
set /p NOTAS= Que cambio en esta version? (Enter para omitir): 
if "%NOTAS%"=="" set "NOTAS=Mejoras y correcciones"
for /f "delims=" %%u in ('gh api user --jq .login 2^>nul') do set "USUARIO=%%u"
if "%USUARIO%"=="" set "USUARIO=bolirana"
git add -A
git -c user.name="%USUARIO%" -c user.email="%USUARIO%@users.noreply.github.com" commit -m "Version %VERSION%: %NOTAS%" >> "%LOG%" 2>&1
git push >> "%LOG%" 2>&1
if errorlevel 1 ( echo  [X] No se pudo subir. Revisa GITHUB\publicar.log & pause & exit /b 1 )
for /f "delims=" %%r in ('git remote get-url origin') do set "ORIGEN=%%r"
set "REPO=%ORIGEN:https://github.com/=%"
set "REPO=%REPO:.git=%"
echo.
echo  Esperando a que GitHub compile las APK y publique la web (unos 5 minutos)...
timeout /t 20 /nobreak >nul
set "RUN="
for /f "delims=" %%i in ('gh run list --repo "%REPO%" --workflow publicar.yml --limit 1 --json databaseId --jq ".[0].databaseId"') do set "RUN=%%i"
if defined RUN (
  gh run watch %RUN% --repo "%REPO%" --exit-status --interval 20 >nul 2>&1
  if errorlevel 1 (
    >> "%LOG%" echo GITHUB: FALLO
    gh run view %RUN% --repo "%REPO%" --log-failed >> "%LOG%" 2>&1
    echo  [X] GitHub no pudo terminar. El detalle quedo en GITHUB\publicar.log
  ) else (
    >> "%LOG%" echo GITHUB: OK
    echo  GitHub termino bien.
  )
)
echo.
echo  LISTO. GitHub esta compilando la version %VERSION%. En unos minutos las apps la veran disponible.
for /f "delims=" %%r in ('git remote get-url origin') do set "ORIGEN=%%r"
start "" "%ORIGEN:.git=%/actions"
timeout /t 15
