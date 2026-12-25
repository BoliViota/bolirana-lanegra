# Bolirana LaNegra · versión 3.0

Juego de bolirana propio para la máquina. Se maneja desde la máquina misma (con sus botones) o desde el celular por WiFi o Bluetooth.
Son **dos APK por separado**:
- **Bolirana-Maquina.apk** se instala en la máquina. Trae el juego y la biblioteca de sonidos de fábrica.
- **Bolirana-Operador.apk** se instala en el celular. Sirve para configurar la máquina, y los sonidos solo se configuran desde aquí.

## Cómo compilar las APK
1. Necesitas tener instalado **Android Studio** en el PC (trae Java y el SDK de Android).
2. Abre la carpeta **COMPILAR** y haz doble clic en el que necesites:
   - **1 - Compilar todo.bat**: las dos APK.
   - **2 - Compilar Bolirana.bat**: solo la de la máquina (`Bolirana-Maquina.apk`).
   - **3 - Compilar Operador.bat**: solo la del celular (`Bolirana-Operador.apk`).
3. Las APK quedan en la carpeta **APKs** y se abre sola al terminar.

La primera vez tarda de 5 a 10 minutos porque descarga lo necesario. Si falla, el detalle queda en `COMPILAR\compilacion.log`.

## Instalar
**La máquina:** instala `Bolirana-Maquina.apk` y ábrela. Acepta los permisos de cámara, Bluetooth y ubicación/dispositivos cercanos.

**El celular:** instala `Bolirana-Operador.apk`. Tiene tres formas de conectarse:
- **WiFi:** el celular y la máquina están en la misma red. Toca *Buscar* y la máquina aparece sola.
- **Bluetooth:** empareja una vez el celular con la máquina desde los ajustes de Bluetooth de Android. Después elige la máquina en la lista. No necesita WiFi.
- **Red de la máquina:** sirve cuando no hay router. En la máquina, entra a *Menú del operador → Red propia*. La pantalla muestra el nombre y la clave de la red; conecta el celular a esa red y busca por WiFi.

El control recuerda la última máquina y se reconecta solo.

## Manejo desde la máquina (sin celular)
- Las teclas del hardware se aprenden en **Calibrar**: un hueco por tecla y las acciones A, B, START y FIN. Se permiten combinaciones de dos teclas.
- **Menú del operador:** en la pantalla de inicio, presiona **B cinco veces**. Desde ahí se configuran el tema (Neón o Transmisión), el idioma, la calibración, la red propia, las actualizaciones y la salida. Los sonidos no se configuran en la máquina, solo desde el celular.
- **Configurar partida:** START. Con A/B y las flechas eliges el tipo de juego, los jugadores y las reglas. Con START confirmas.
- **Liga:** con **A** en la pantalla de inicio ves la tabla.
- **Salida de emergencia:** presiona **ATRÁS / ESC 5 veces** en 3 segundos. El juego se cierra y deja de ser la pantalla de inicio.

## Tipos de juego
- **Normal:** gana quien llega primero a la meta.
- **Profesional:** hay que llegar exacto a la meta. Si un jugador se pasa, pierde los puntos de ese turno.
- **Campeonato:** se juega hasta definir todas las posiciones.
- **Lotería:** sale un número al azar. Quien lo haga exacto en un turno gana o recibe un bono (configurable).
- **Equipos:** número de equipos y jugadores por equipo, con sorteo animado.
- **Liga por rondas:** la ronda termina cuando 5 jugadores de la liga llegan a la meta. Los puntos por puesto son configurables (por defecto 1000 / 800 / 600 / 400 / 400) y se acumulan ronda tras ronda.
  - Los **invitados** juegan normalmente, pero no suman ni ocupan puesto en la liga.
  - En caso de empate gana quien tenga más primeros puestos, después más segundos, y así sucesivamente.
  - Las rondas se pueden corregir desde el celular (pestaña *Liga*).
  - Ya vienen cargadas la Ronda 1 (17 dic) y la Ronda 2.

## Reglas configurables (Más → Reglas)
- **Moñona:** sin moñona, 1 rana, 2 ranas, o 2 ranas + botella. Puede hacer ganar o dar un bono.
- **Blanqueos:** al llegar al límite de turnos en cero se aplica un descuento: ninguno, ruleta, puntos fijos o volver a cero.
- **Ruleta de bono** al meter la rana y **ruleta de ranitas**, con los valores editables.
- **Partida:** bolas por turno, meta, puntaje máximo, cambio de turno automático y sorteo de salida.

## Sonidos (solo desde el celular, pestaña Sonidos)
Hay tres fuentes de sonido:

**Biblioteca (de fábrica).** Son los 40 sonidos de la APK original y vienen dentro de la APK de la máquina:
- Puntos de cada tiro (20, 25, 40, 50, 100, 150 y 200)
- Rana (3), Ranita (2), Ganador (5) y Blanqueo (4)
- Turno de jugador (1 a 16)
- ¿Preparados?, Crédito y Menú

En *Qué suena en cada momento* eliges qué clip suena en cada evento. Si eliges varios, suena uno al azar. Con *De fábrica* vuelve todo como venía. Cada clip se puede escuchar en la máquina o en el celular.

**Mi paquete (personalizado).** Un paquete es un conjunto de grabaciones propias que se guarda aparte de la APK.
- Desde el celular puedes crear varios paquetes, grabar o subir cada sonido y elegir cuál se usa.
- Con *Completar con la biblioteca* encendido, lo que el paquete no tenga suena con los sonidos de fábrica.
- *Exportar* guarda el paquete como un archivo `.blsonidos`, que puedes guardar en el teléfono, en Drive o pasar por WhatsApp.
- *Importar* lo carga en otra máquina.

**Voz sintética.** Usa la voz del Android de la máquina con música generada.

Ajustes generales:
- Música en las celebraciones, anunciar el turno, volumen de voces y de música, y desde qué puntaje se celebra.
- Los sonidos de fábrica ya traen su música; el interruptor de música controla la música que se agrega aparte.

Los nombres grabados de los jugadores se graban en la pestaña *Jugadores*.

## Fotos
- Si un jugador no tiene foto, usa una de las ranas incluidas. En el celular puedes cambiar de rana.
- Las fotos se toman con la cámara de la máquina, con conteo de 3 segundos, o desde el celular.
- Las fotos nunca se aplastan: siempre se recorta el centro.

## Voz
La voz default usa el motor de voz del Android de la máquina. Si suena en otro idioma o no suena, instala **Servicios de voz de Google** y descarga el idioma en *Ajustes → Accesibilidad → Texto a voz*.

## Actualizaciones por internet
Las dos apps revisan solas si hay una versión nueva publicada en GitHub. La máquina revisa al arrancar y cada 6 horas.
- **En la máquina** aparece "Actualización disponible" en la pantalla de inicio. Se instala desde *Menú del operador → Actualizar por internet*, o desde el celular.
- **En el celular**, en *Más → Actualizaciones*, se buscan e instalan las versiones nuevas: la de la app del celular y la de la máquina.
- Android pide confirmar la instalación. La primera vez también pide permitir "Instalar apps desconocidas" para Bolirana.

**Para publicar una versión nueva:**
1. En `gradle.properties`, sube `VERSION_CODE` en 1 y cambia `VERSION_NAME` (por ejemplo, de 3.0 a 3.1).
2. Sube el cambio a GitHub.

GitHub compila las dos APK, crea el Release y las apps lo detectan solas.

**La firma:**
- La carpeta `firma/` guarda la llave con la que se firman las APK. No se sube a GitHub.
- Guárdala con copia de seguridad: si se pierde, las actualizaciones no se pueden instalar encima de la versión anterior.
- En GitHub, la misma llave va en dos secretos del repositorio: `FIRMA_JKS` y `FIRMA_CLAVE`.

## Versión web
- La misma app funciona en el navegador, publicada en GitHub Pages: `https://USUARIO.github.io/REPOSITORIO/`.
- *Abrir el juego* muestra la pantalla 16:9. *Panel de control* se abre en otra pestaña del mismo navegador y maneja el juego.
- Los datos se guardan en el navegador.
- Se juega con el teclado: **1…0** son los huecos, **Enter** es start y **F** fin de turno.
- Desde la portada también se descargan las APK de la última versión.

## Música guardada (DMusic)
- En el celular, pestaña **Música → Buscar**: el botón ⬇ junto a una canción hace que **la máquina** la baje y la guarde. Un anillo muestra el avance; al terminar queda ✓.
- En una playlist, **Guardar sin internet** baja todas las que faltan (una a la vez). Cuando están todas, la playlist suena aunque no haya internet.
- Pestaña **Guardada**: lo que hay en la máquina, el espacio que ocupa, las descargas en curso (cancelar, reintentar, quitar las terminadas) y borrar canciones.
- Si una canción está guardada, al ponerla suena el archivo de la máquina (no Spotify) y la cola sigue sola. Si no está guardada, suena por Spotify como antes.
- Los MP3 quedan en la carpeta de la app en la máquina (`Android/data/com.lanegra.bolirana/files/musica/Music_Offline`), con título, artista, álbum y carátula.
- Bajar necesita internet en la máquina; tocar lo guardado no.
- **Se guarda sola:** toda canción que se pone y no está guardada (desde la app del operador, el celular, la máquina o la cola) se baja sola unos segundos después de empezar a sonar. No se baja si a la máquina le quedan menos de 500 MB.
- **Lo que suena en Spotify también:** cualquier canción que lleve 25 segundos sonando en el Spotify de la máquina (aunque la pongan directo en Spotify) se guarda sola. Las que se saltan rápido no. Para esto la máquina necesita el Acceso a notificaciones; si Android se lo quita, la Música de la máquina muestra «Activar Spotify».
- **En la máquina misma** (sin celular): los dos botones juntos, un toque, abren la Música en cualquier momento (también está en el menú de la partida). CAMBIAR mueve y ACEPTAR elige: Buscar canción (teclado por filas), Música guardada y lo que se está bajando. Cada canción se puede poner, mandar a la cola o guardar en la máquina. Los dos botones otra vez la cierran; una bola en plena partida también, y se cierra sola a los 2 minutos sin uso. Cerrada no gasta nada.

## Probar en el PC sin máquina (opcional)
Con Node.js instalado, ejecuta `node herramientas/servidor-pruebas.js` y abre:
- Juego: http://localhost:8080/juego/ (las teclas del teclado simulan los huecos)
- Panel: http://localhost:8080/panel/
- La pestaña Música del panel funciona con canciones de prueba; las descargas avanzan solas.
- Pruebas de la música guardada (`herramientas/pruebas-musica/`): `correr.sh` prueba el motor de descargas (Java + Chromium contra páginas de imitación, sin internet) y `panel.js` prueba la pestaña Música del celular contra `servidor-pruebas.js`.

## Estructura
- `COMPILAR/`: los tres .bat para compilar (todo, Bolirana u Operador); usan `herramientas/compilar-base.bat`.
- `app/src/maquina/`: lo que solo va en la APK de la máquina.
  - `AndroidManifest.xml`
  - `assets/web/juego/`: las pantallas del juego
  - `assets/web/sonidos/biblioteca/`: los sonidos de fábrica
- `app/src/control/`: lo que solo va en la APK del celular (su manifiesto).
- `web/`: la portada de la versión web y `sw.js`, que hace de máquina dentro del navegador.
- `.github/workflows/publicar.yml`: publica la web y las APK en GitHub.
- `firma/`: la llave de firma (solo en tu PC).
- `app/src/main/java/com/lanegra/bolirana/`
  - `MaquinaActivity`: el juego a pantalla completa, las teclas, la voz, la cámara y la red propia.
  - `Servidor` y `ServidorBT`: la misma API por WiFi (puerto 8080) y por Bluetooth, incluidos los paquetes de sonidos.
  - `DescargasMusica`, `NavegadorOculto`, `RedHttp`, `Id3` y `Guardada`: DMusic (buscar, bajar, etiquetar y guardar canciones en la máquina).
  - `Musica` y `Rocola`: lo que suena (Spotify o lo guardado), la cola y las playlists.
  - `Actualizador`: busca, descarga e instala las versiones nuevas desde GitHub.
  - `ControlActivity`: la app del celular (WiFi o Bluetooth, grabadora, fotos y exportar paquetes).
- `app/src/main/assets/web/`
  - `panel/`: el panel del celular.
  - `comun/logica.js`: el motor de reglas.
  - `comun/base.js`: los valores por defecto, los textos y la liga.
  - `img/ranas/`: las fotos por defecto.
  - `fuentes/`: las tipografías.
