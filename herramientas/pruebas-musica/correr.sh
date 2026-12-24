#!/bin/bash
# Pruebas de DMusic en la bolirana (sin Android). Necesita: Java 17+, Node 18+, ffprobe, playwright-core y Chromium,
# y org.json (JSON-java) compilado. Variables: JSON_JAVA (carpeta con org/json/*.class), CHROME (ejecutable), PW_CORE (módulo).
set -e
export LC_ALL=C.UTF-8 LANG=C.UTF-8   # nombres de archivo con tildes (Android siempre usa UTF-8)
AQUI="$(cd "$(dirname "$0")" && pwd)"
APP="$AQUI/../../app/src/main/java/com/lanegra/bolirana"
OUT="$(mktemp -d)"
javac -nowarn -encoding UTF-8 -cp "$JSON_JAVA" -d "$OUT" "$APP/DescargasMusica.java" "$APP/Guardada.java" "$APP/Id3.java" "$APP/Rocola.java" "$APP/RedHttp.java" "$APP/ReglasNavegador.java" "$APP/CodigoSpotify.java" "$AQUI/PruebasMusica.java" 2>&1 | grep -v "^Note:\|^Picked up" || true
java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -cp "$OUT:$JSON_JAVA" com.lanegra.bolirana.PruebasMusica "$AQUI" "$CHROME" 2>&1 | grep -v "^Picked up"
