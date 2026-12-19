@echo off
rem Sube los cambios a GitHub sin cambiar la version (si esa version aun no esta publicada, GitHub la publica).
setlocal EnableExtensions
cd /d "%~dp0.."
set "LOG=%CD%\GITHUB\publicar.log"
title Subir cambios de Bolirana LaNegra
where git >nul 2>nul || if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
where gh >nul 2>nul || if exist "%ProgramFiles%\GitHub CLI\gh.exe" set "PATH=%ProgramFiles%\GitHub CLI;%PATH%"
if not exist ".git" ( echo  [X] Primero ejecuta "1 - Subir a GitHub (primera vez).bat" & pause & exit /b 1 )
> "%LOG%" echo Subir cambios %date% %time%
if not exist ".github\workflows" mkdir ".github\workflows"
copy /y "herramientas\publicar.yml" ".github\workflows\publicar.yml" >nul
for /f "delims=" %%u in ('gh api user --jq .login 2^>nul') do set "USUARIO=%%u"
if "%USUARIO%"=="" set "USUARIO=bolirana"
for /f "delims=" %%r in ('git remote get-url origin') do set "ORIGEN=%%r"
set "REPO=%ORIGEN:https://github.com/=%"
set "REPO=%REPO:.git=%"
git add -A >> "%LOG%" 2>&1
git -c user.name="%USUARIO%" -c user.email="%USUARIO%@users.noreply.github.com" commit -m "Cambios" >> "%LOG%" 2>&1
echo  Subiendo...
git push >> "%LOG%" 2>&1
if errorlevel 1 ( >> "%LOG%" echo RESULTADO: FALLO EL PUSH & echo  [X] No se pudo subir. Revisa GITHUB\publicar.log & pause & exit /b 1 )
>> "%LOG%" echo RESULTADO: OK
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

start "" "https://github.com/%REPO%/actions"
timeout /t 15
