@echo off
rem Sube Bolirana LaNegra a GitHub la primera vez: crea el repositorio, guarda la firma como secreto,
rem activa la version web (GitHub Pages) y sube el proyecto. Se puede volver a ejecutar sin problema.
setlocal EnableExtensions
cd /d "%~dp0.."
set "LOG=%CD%\GITHUB\publicar.log"
set "REPO_NOMBRE=bolirana-lanegra"
title Subir Bolirana LaNegra a GitHub
> "%LOG%" echo Inicio %date% %time%
echo.
echo  ==========================================================
echo     BOLIRANA LaNegra - subir a GitHub
echo  ==========================================================
echo.

rem ---------- Git
where git >nul 2>nul || if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
where git >nul 2>nul || (
  echo  Instalando Git...
  winget install --id Git.Git -e --silent --accept-source-agreements --accept-package-agreements
  set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
)
where git >nul 2>nul || ( >> "%LOG%" echo ERROR: falta Git & echo  [X] No se pudo instalar Git. Instalalo desde https://git-scm.com & pause & exit /b 1 )
>> "%LOG%" echo Git OK

rem ---------- GitHub CLI
where gh >nul 2>nul || if exist "%ProgramFiles%\GitHub CLI\gh.exe" set "PATH=%ProgramFiles%\GitHub CLI;%PATH%"
where gh >nul 2>nul || (
  echo  Instalando GitHub CLI...
  winget install --id GitHub.cli -e --silent --accept-source-agreements --accept-package-agreements
  set "PATH=%ProgramFiles%\GitHub CLI;%PATH%"
)
where gh >nul 2>nul || ( >> "%LOG%" echo ERROR: falta GitHub CLI & echo  [X] No se pudo instalar GitHub CLI. Instalalo desde https://cli.github.com & pause & exit /b 1 )
>> "%LOG%" echo GitHub CLI OK

rem ---------- Iniciar sesion (se abre el navegador; copia el codigo que aparece aqui)
gh auth status >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Se abrira GitHub en el navegador para autorizar. Copia el codigo de 8 letras que aparece abajo.
  echo.
  gh auth login --hostname github.com --git-protocol https --web --scopes "repo,workflow"
)
gh auth status >nul 2>nul || ( >> "%LOG%" echo ERROR: sin sesion en GitHub & echo  [X] No se inicio sesion en GitHub. & pause & exit /b 1 )
gh auth setup-git >nul 2>nul
for /f "delims=" %%u in ('gh api user --jq .login') do set "USUARIO=%%u"
set "REPO=%USUARIO%/%REPO_NOMBRE%"
>> "%LOG%" echo Usuario: %USUARIO%  Repositorio: %REPO%
echo  Cuenta: %USUARIO%   Repositorio: %REPO%

rem ---------- Archivos de publicacion y nombre del repositorio
if not exist ".github\workflows" mkdir ".github\workflows"
copy /y "herramientas\publicar.yml" ".github\workflows\publicar.yml" >nul
powershell -NoProfile -Command "$t = Get-Content -Raw gradle.properties; $t = $t -replace '(?m)^BOLIRANA_REPO=.*$','BOLIRANA_REPO=%REPO%'; [IO.File]::WriteAllText((Resolve-Path gradle.properties), $t)"

rem ---------- Repositorio
gh repo view "%REPO%" >nul 2>nul
if errorlevel 1 (
  echo  Creando el repositorio publico %REPO%...
  gh repo create "%REPO%" --public --description "Bolirana LaNegra: juego de bolirana para la maquina, control desde el celular y version web" >> "%LOG%" 2>&1
)
gh repo view "%REPO%" >nul 2>nul || ( >> "%LOG%" echo ERROR: no se pudo crear el repositorio & echo  [X] No se pudo crear el repositorio. & pause & exit /b 1 )

rem ---------- Firma como secretos (para que GitHub firme las APK con la misma llave)
if exist "firma\FIRMA_JKS.txt" (
  gh secret set FIRMA_JKS --repo "%REPO%" < "firma\FIRMA_JKS.txt" >> "%LOG%" 2>&1
  gh secret set FIRMA_CLAVE --repo "%REPO%" < "firma\FIRMA_CLAVE.txt" >> "%LOG%" 2>&1
  >> "%LOG%" echo Secretos de firma OK
) else (
  >> "%LOG%" echo AVISO: no existe firma\FIRMA_JKS.txt
)

rem ---------- Version web (GitHub Pages con GitHub Actions)
gh api -X POST "repos/%REPO%/pages" -f build_type=workflow >> "%LOG%" 2>&1 || gh api -X PUT "repos/%REPO%/pages" -f build_type=workflow >> "%LOG%" 2>&1
>> "%LOG%" echo Pages configurado

rem ---------- Subir el proyecto
if not exist ".git" ( git init >> "%LOG%" 2>&1 )
git branch -M main >> "%LOG%" 2>&1
git remote get-url origin >nul 2>nul || git remote add origin "https://github.com/%REPO%.git"
git add -A >> "%LOG%" 2>&1
git -c user.name="%USUARIO%" -c user.email="%USUARIO%@users.noreply.github.com" commit -m "Bolirana LaNegra" >> "%LOG%" 2>&1
echo  Subiendo el proyecto...
git push -u origin main >> "%LOG%" 2>&1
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

echo.
echo  ==========================================================
echo   LISTO. GitHub esta compilando las APK y publicando la web.
echo   Web:  https://%USUARIO%.github.io/%REPO_NOMBRE%/
echo   APKs: https://github.com/%REPO%/releases
echo  ==========================================================
start "" "https://github.com/%REPO%/actions"
timeout /t 20
