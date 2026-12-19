@echo off
rem Script comun de compilacion. Lo usan los .bat de la carpeta COMPILAR.
rem Uso: compilar-base.bat todo ^| bolirana ^| operador
setlocal EnableExtensions
set "QUE=%~1"
if "%QUE%"=="" set "QUE=todo"
cd /d "%~dp0.."
set "LOG=%CD%\COMPILAR\compilacion.log"
title Compilando Bolirana LaNegra (%QUE%)

if /i "%QUE%"=="todo"     (set "TAREAS=assembleMaquinaRelease assembleControlRelease" & set "NOMBRE=las dos APK")
if /i "%QUE%"=="bolirana" (set "TAREAS=assembleMaquinaRelease" & set "NOMBRE=la APK de la maquina (Bolirana)")
if /i "%QUE%"=="operador" (set "TAREAS=assembleControlRelease" & set "NOMBRE=la APK del celular (Operador)")
if not defined TAREAS ( echo Opcion desconocida: %QUE% & pause & exit /b 1 )

echo.
echo  ==========================================================
echo     BOLIRANA LaNegra - compilando %NOMBRE%
echo  ==========================================================
echo.
> "%LOG%" echo Compilacion %QUE% %date% %time%

rem ---------- Java (el que trae Android Studio)
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" goto java_ok
set "JAVA_HOME="
for %%D in ("%ProgramFiles%\Android\Android Studio\jbr" "%ProgramFiles%\Android\Android Studio\jre" "%LOCALAPPDATA%\Programs\Android Studio\jbr") do (
  if not defined JAVA_HOME if exist "%%~D\bin\java.exe" set "JAVA_HOME=%%~D"
)
if not defined JAVA_HOME (
  >> "%LOG%" echo ERROR: no se encontro Java
  echo  [X] No encontre Java. Instala Android Studio desde https://developer.android.com/studio
  pause
  exit /b 1
)
:java_ok
>> "%LOG%" echo Java: %JAVA_HOME%

rem ---------- SDK de Android
set "SDK="
if defined ANDROID_HOME if exist "%ANDROID_HOME%\platforms" set "SDK=%ANDROID_HOME%"
if not defined SDK if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platforms" set "SDK=%ANDROID_SDK_ROOT%"
if not defined SDK if exist "%LOCALAPPDATA%\Android\Sdk\platforms" set "SDK=%LOCALAPPDATA%\Android\Sdk"
if not defined SDK (
  >> "%LOG%" echo ERROR: no se encontro el SDK
  echo  [X] No encontre el SDK de Android. Abre Android Studio una vez para que lo instale.
  pause
  exit /b 1
)
>> "%LOG%" echo SDK: %SDK%
set "SDKF=%SDK:\=/%"
> local.properties echo sdk.dir=%SDKF%

echo  La primera vez descarga lo necesario (5 a 10 minutos, necesita internet).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "& .\gradlew.bat --no-daemon %TAREAS% 2>&1 | ForEach-Object { \"$_\" } | Tee-Object -FilePath '%LOG%' -Append; exit $LASTEXITCODE"
if errorlevel 1 (
  >> "%LOG%" echo RESULTADO: FALLO
  echo.
  echo  [X] La compilacion fallo. El detalle quedo en COMPILAR\compilacion.log
  pause
  exit /b 1
)

if not exist APKs mkdir APKs
if /i not "%QUE%"=="operador" copy /y "app\build\outputs\apk\maquina\release\app-maquina-release.apk" "APKs\Bolirana-Maquina.apk" >nul
if /i not "%QUE%"=="bolirana" copy /y "app\build\outputs\apk\control\release\app-control-release.apk" "APKs\Bolirana-Operador.apk" >nul
>> "%LOG%" echo RESULTADO: OK
echo.
echo  ==========================================================
echo   LISTO. Las APK quedaron en la carpeta APKs
echo  ==========================================================
start "" explorer "%CD%\APKs"
timeout /t 15
