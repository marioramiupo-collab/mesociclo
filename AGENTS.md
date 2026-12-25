# Mesociclo

App web para programar y registrar entrenamientos de gimnasio y carrera. La usa una sola persona, sobre todo en el móvil. HTML, CSS y JavaScript sin framework, con el SDK de Firebase incrustado. Se publica en Firebase Hosting: la app entera va en un solo `index.html` y, a su lado, el service worker, el manifest y los iconos. Se puede instalar y funciona sin conexión.

## Restricciones del propietario

- **No perder ningún dato.** Antes de cambiar el modelo: copia previa y migración versionada que se pueda repetir sin duplicar nada. Las copias JSON antiguas deben poder restaurarse.
- Los campos nuevos van **dentro del JSON actual**. No cambiar rutas ni reglas de Firestore sin permiso.
- Conservar el diseño, el modo oscuro, el español y la coma decimal.
- Sin framework, analítica ni servicios de pago.
- Mantener las protecciones: política de seguridad de contenido (CSP), limpieza de los datos importados y acceso solo para la cuenta del propietario.
- No inventar zonas, umbrales ni recomendaciones de entrenamiento. Todo parámetro debe ser visible y editable. Ante una duda de entrenamiento, preguntar.
- No copiar textos, marcas ni diseños de otras apps.
- No publicar, no hacer push a `main` y no pedir contraseñas. Trabajar en una rama.
- El repositorio es público: no subir copias JSON ni reglas o capturas con datos personales.

## Forma de trabajar

Una sola fase cada vez: 1) carrera, 2) gimnasio, 3) planificación y carga, 4) móvil (PWA). Al acabar cada fase: capturas en móvil, resumen de cambios, lo que no se ha podido probar y los pasos para publicar y para volver atrás. Esperar la aprobación antes de seguir.

Las cuatro están terminadas y aprobadas (25-12-2026). La rama `mejora/fase-4-movil` las contiene todas.

## Arquitectura

| Ruta | Contenido |
|---|---|
| `src/index.html` | Plantilla: cabecera, CSP y marcas `@@…@@` que rellena el montaje |
| `src/estilos.css` | Todos los estilos, con variables para claro y oscuro |
| `src/letras.css` | Reglas de las letras Barlow de Google. Van en la página: Safari no guarda para usar sin conexión las de una hoja de estilos externa |
| `src/js/*.js` | La app. Las partes se unen en el orden de `PARTES` (`tools/build.mjs`) y comparten un único ámbito: no son módulos |
| `src/sw.js` | Service worker: guarda la app en el dispositivo y la abre desde ahí |
| `src/manifest.webmanifest`, `src/iconos/` | Lo que necesita el móvil para instalarla. Los iconos los dibuja `tools/iconos.mjs` |
| `vendor/` | SDK de Firebase 10.12.2, sin modificar |
| `tools/build.mjs` | Monta `public/`: une todo en `index.html`, recalcula las huellas de la CSP y anota en `sw.js` la versión y la huella de cada archivo |
| `public/` | Lo que se publica: 7 archivos generados, que no se editan a mano |
| `firebase.json` | Solo Hosting, con las cabeceras de seguridad de la web en uso. No incluye reglas a propósito |
| `tests/` | Pruebas: `unidad/`, `pantalla/` y `emulador/`. `referencia/` guarda la versión que estaba en uso el 2-12-2026 y las de las fases 1 a 3, para comparar con ellas |

Cada script incrustado tiene su huella SHA-256 en la CSP. Si se cambia un carácter sin volver a montar, el navegador bloquea la app entera. La CSP tampoco admite manejadores en línea (los toques van por `data-act` y `data-sa`) ni archivos de sonido (el aviso del descanso se genera con WebAudio).

### App instalada y versiones nuevas

- **Versión** = la de `package.json` y siete letras que dependen del contenido de todos los archivos. Se ve en Ajustes. Cualquier cambio en `src/` da otra versión.
- La app se abre **siempre desde el dispositivo**, sin esperar a la red. Cuando hay otra publicada, el navegador descarga el `sw.js` nuevo, que guarda su copia completa y espera. Si un archivo no coincide con su huella, esa versión no se instala.
- La página avisa («Hay una versión nueva») y **nunca se recarga sola**: cambia al pulsar «Actualizar» o al abrir la app después de haberla cerrado del todo.
- **Volver a una versión sin `sw.js`** (las anteriores a la fase 4): el navegador no quita solo el service worker. Lo hace él mismo cuando la web responde y `sw.js` ya no existe: borra lo guardado, se da de baja y avisa a la página (`sigue`).
- Los datos no pasan por el service worker: ni Firestore, ni el inicio de sesión, ni `/__/`.
- Con la sesión ya iniciada, `quickAuth` evita que el SDK espere a Google al abrir. Sin eso, con mala cobertura la app podía no llegar a abrirse. La cuenta se comprueba después (`checkIn`): si Google ya no la da por buena, se vuelve a la pantalla de entrar, sin borrar lo que falte por subir.
- En la app instalada de un iPhone, la ventana de Google puede no volver a la app. Instalada desde la dirección de `authDomain` (`…firebaseapp.com`), se entra yendo a la página de Google y volviendo (`byPage`).

Partes de `src/js/`, en el orden en que se unen:

| Parte | Contenido |
|---|---|
| `base` | Constantes, números y fechas con formato español, iconos |
| `estado` | Configuración inicial, `state` (datos), `ui` (pantalla), `store` (guardado) y sesiones de un día (`sesOf`, `setSes`, `gymBox`) |
| `validacion` | Limpieza de todo lo que entra, versiones y migraciones |
| `carrera` | Cálculo de carreras y sus textos. No toca la pantalla |
| `gimnasio` | Programado y hecho de cada serie, superseries, descansos, récords y totales de una sesión |
| `entreno` | Entrenamiento en marcha y descanso: reloj, avisos y pantalla encendida |
| `mezcla` | Junta los cambios de dos dispositivos a partir de lo que había antes de separarse. No lee ni guarda nada |
| `pendientes` | Lo que está por subir: se aparta en el dispositivo, se compara con la cuenta, se junta y se sube |
| `nube` | Guardar, leer e inicio de sesión |
| `copias` | Copia previa, recuperación de lo que borra una versión antigua y borrador del editor |
| `volumen` | Totales por semana y por grupo, historial |
| `carga` | Carga, tiempo por zona y resumen de una semana, programado y hecho. No toca la pantalla ni guarda nada: se calcula |
| `mutaciones` | Cambios en días y sesiones, copiar días y semanas |
| `bloques` | Progresión de carrera y gimnasio. Cada semana se calcula desde la semana base, no desde la anterior |
| `interfaz` | Pintado general y pestañas |
| `instalar` | Registro del service worker, aviso de versión nueva y tarjeta «App en este dispositivo» de Ajustes |
| `semana`, `vista-carrera`, `vista-entrenar`, `hoy`, `plan`, `vista-bloques`, `progreso`, `progresiones`, `biblioteca` | Pantallas. `vista-carrera` incluye el editor de carreras, las plantillas, las zonas y el tiempo por zona; `vista-entrenar`, «Entrenar ahora», su barra, las notas y el registro de la sesión; `hoy`, la pantalla inicial, la hoja «Registrar» y la tarjeta con el resumen de la semana; `vista-bloques`, la hoja «Crear bloque» y su vista previa |
| `hojas`, `eventos` | Hojas inferiores y respuesta a toques y escritura |
| `arranque` | Exportar, restaurar copias y `boot()` |

`config-firebase.js` es la configuración pública de Firebase (no contiene secretos) y `marco.js` impide que otra web muestre la app dentro de un marco.

## Datos

- `data/users/{uid}/app`: configuración. `data/users/{uid}/app/weeks/{lunes AAAA-MM-DD}`: una semana.
- Cada documento es `{ j: "<texto JSON>", updated: <milisegundos> }`. Firestore no admite listas dentro de listas.
- Todo lo que entra (nube, navegador o archivo) pasa por `sanitizeCfg` o `sanitizeWeek`, que **solo conservan los campos que conocen**. Un campo nuevo que no se añada ahí se pierde al guardar.

Semana, versión 4 (sin `v` es la 1; la 2 no tiene `nota`, `ss`, `p` ni el `real` del gimnasio; la 3 no tiene `rpe` y `time` en el gimnasio ni `zt`):

```js
{ v: 4, blk: "1/4", days: [ // blk: semana del bloque; con « D», de descarga
   /* 7 días, de lunes a domingo */ {
    type: "Torso", rows: [ {ex, nota, ss, s: [{kg, reps, rpe, rir, dist, time, done, p}]} ],  // gimnasio principal, en el mismo sitio que en la versión 1
    u: 1766570000000,                        // última edición del día (ms)
    ses: [ {id: "g", k: "gym", mom: "am", rpe, time, real: {ini, time, rpe}},   // señala al gimnasio de type/rows
           {id, k: "run", mom, tipo, nom, rpe, plan: [bloque], real: {dist, time, hr, rpe, nota, zt: [{id, n, t}]} | null},
           {id, k: "gym", mom, type, rows, rpe, time, real} ] // otro gimnasio el mismo día
} ] }
```

- **Programado y hecho.** `kg`, `reps`… tienen siempre lo último que se ha escrito. Cuando se cambia al entrenar, lo programado pasa a `p`, solo con los valores que tenía. `p: null` es una serie que no estaba programada. Una serie con ✓ conserva su `p` aunque coincida, para que corregirla otro día no cambie el plan. Así, una versión anterior lee lo hecho donde siempre.
- `ss` es el número de superserie: la forman los ejercicios seguidos que lo comparten. `real.ini` es la hora de inicio (ms) y `real.time`, la duración (s).
- En el gimnasio, `rpe` y `time` (s) son lo previsto para la sesión. En una carrera, lo previsto sale de `plan`.
- `zt` son los segundos en cada zona, copiados del reloj. `id` los une a la zona de Ajustes aunque cambie de nombre; `n` guarda el nombre por si se quita.
- `nota`, `ss`, `p`, `real`, `zt` y el `rpe` y el `time` del gimnasio solo se guardan si tienen algo.
- Un día sin `ses` se lee como siempre: una sola sesión de gimnasio, o descanso. `mom` es `am`, `pm` o vacío.
- Bloque: `{t: "cal"|"con"|"vc", p: tramo}` o `{t: "rep", n, p: trabajo, r: recuperación|null, rf: contar también la última}`.
- Tramo: `{by: "dist"|"time", val, ob: ""|"pace"|"hr"|"rpe", a, b, est}`. `a`–`b` es el objetivo y `est`, un ritmo estimado que solo sirve para calcular.
- Unidades: metros, segundos, segundos por km y ppm. Los totales, el ritmo medio, la carga y el resumen de la semana **no se guardan**: se calculan.

Configuración, versión 6. La 4 añadió `run: {zones: {pace: [{n, a, b}], hr: [{n, a, b}]}, tpl: [{id, nom, tipo, rpe, plan}]}`. Las zonas nacen vacías y así deben seguir hasta que las escriba el propietario. La 5 añade `gym: {rest, son, vib, luz, esc: "rpe"|"rir", ex: {[id]: {rest, paso, nota}}}`: descanso general y por ejercicio (s), sonido, vibración, pantalla encendida, salto de los botones de kg y nota fija. Sin descanso puesto, `rest` está vacío. La 6 da un id a cada zona (`h…` las de FC, `p…` las de ritmo) y añade `blk: {n, gym: {kg, ser, cada, dur, des, ds, dk}, run: {t: {[tipo]: {vol, rep, cada, tam, rit}}, des, dv}}`: los últimos valores con los que se creó un bloque (su significado está en `validacion.js`). Los de carrera nacen vacíos.

### Reglas del guardado

1. **Abrir la app no escribe nada.** Se migra al leer, en memoria, y un documento pasa al formato nuevo solo cuando se edita. Excepciones: una cuenta nueva y la regla 3.
2. **Copia previa.** Antes de escribir por primera vez se guarda en IndexedDB (`mesociclo-copias`) el texto original de todos los documentos. Si el navegador no lo permite, se pide descargarla. Se puede bajar desde Ajustes y se borra al cerrar sesión.
3. **Versiones antiguas abiertas en otro dispositivo.** Guardan la semana sin lo que no conocen (`ses`, `nota`, `ss`, `p`…) y la configuración sin `run`, `gym` ni `blk`. Lo último visto queda en `localStorage` (`mesociclo.ses.*`: sesiones; `….x`: lo de los ejercicios; `….cfg`, `….gym` y `….blk`) y, si llega un documento en formato antiguo que lo ha perdido, se vuelve a poner.
4. **Datos de una versión más nueva** que la página: se avisa y no se escribe nada (`tooNew`). La página ofrece actualizarse.
5. El editor de carrera trabaja sobre un borrador. Si el móvil cierra la página, se recupera durante 12 horas (`mesociclo.borrador`).
6. **El entrenamiento en marcha y el descanso** viven en el dispositivo (`mesociclo.entreno`), no en la cuenta. Del descanso se guarda la **hora de fin**, no lo que queda: sigue siendo correcto con el móvil bloqueado o la página cerrada. Caduca tras 6 horas sin actividad.
7. Al cerrar sesión se borra del dispositivo todo lo de la cuenta (`clearDevice`). Si se añade otra clave de `localStorage` con datos de la cuenta, hay que borrarla ahí.

### Sincronización

Cada cambio se aparta en `localStorage` (`mesociclo.pend.{uid}.{documento}`) en cuanto se hace, junto con el texto de la cuenta del que parte, y se sube cuando hay conexión. Lo comparten todas las ventanas del dispositivo.

1. **Nunca se escribe a ciegas.** Dentro de una transacción se lee la cuenta y, si otro dispositivo ha cambiado el documento, se junta con lo de aquí antes de guardarlo.
2. **`updated` siempre crece**: cada guardado lleva como mínimo la hora del anterior más 1 ms. Un texto con una hora menor llega tarde y no se le hace caso; si no llega otro, a los 4 s se pregunta a la cuenta (puede ser de una versión antigua en un dispositivo con la hora mal).
3. **Respuestas perdidas.** Lo que se intenta subir se anota (hasta cuatro textos). Si aparece en la cuenta, no se toma por un cambio de otro dispositivo.
4. Mientras se escribe o hay una hoja abierta, lo que llega espera: cambiar la lista en ese momento haría que el toque siguiente cayera en otro ejercicio.
5. «Guardado ✓» solo sale con todo en la cuenta. Lo apartado se borra cuando la cuenta devuelve ese texto.
6. **La clave de acceso dura una hora.** Se renueva antes de cada transacción: si caduca dentro y no hay red, este SDK no contesta nunca, ni bien ni con error. Por si acaso, a los 200 s se da por perdida y se repite.
7. Si no cabe nada más en el dispositivo, o si las reglas no dejaran leer un documento suelto, se guarda como antes: con un `set` directo.

Cómo se juntan dos cambios de lo mismo (`mezcla.js`): lo que solo ha cambiado uno se queda como lo dejó. Si lo han cambiado los dos, lo que uno quita y el otro cambia se queda; una serie hecha gana a una sin hacer, y la que tiene más datos, a la que tiene menos; de una nota se guardan los dos textos; dos gimnasios de distinto tipo con datos quedan como dos sesiones; en lo demás vale lo último que se editó, según `u` del día. El resultado no depende de qué dispositivo lo haga. El plan de una carrera y el tiempo por zona se toman enteros.

Para cambiar el modelo: subir `CFG_V` o `WEEK_V`, añadir el paso de migración, limpiar el campo en `validacion.js`, hacer que se guarde la copia previa y añadir pruebas con datos de todas las versiones anteriores.

## Decisiones de entrenamiento del propietario

- En una carrera, un bloque con objetivo de FC o RPE puede llevar un ritmo estimado. Sin él, el total sale como incompleto («≥»): no se inventa.
- La recuperación tras la última repetición no se cuenta, salvo que se active en el bloque.
- Carga = RPE de la sesión × minutos. Sin RPE o sin duración completa no se muestra.
- El tiempo por zona de lo hecho no se deduce de la FC media: se copia del reloj o sale «sin dato».
- 1RM estimado con Epley, sin cambios.
- Al copiar una semana, las carreras se copian sin progresión y sin lo registrado.
- Los ejercicios marcados como carrera (por ejemplo, «Carrera 1 km») no se convierten: suman a los mismos km y gráficas.
- Descanso: no hay ninguno por defecto ni se propone. Sin él, se cuenta el tiempo desde la última serie.
- Superserie: una serie de cada ejercicio por ronda y sin descanso dentro de la ronda. Al acabarla, el descanso es el del último ejercicio hecho. Las rutinas no guardan superseries; las copias de días y semanas, sí.
- Una serie sin valores propone en gris los de la serie anterior de hoy o los de la última vez. Se guardan al marcarla y no cuentan como programados.
- Récords: solo con series ✓ y solo si hay algo anterior con que comparar (peso, 1RM estimado y repeticiones con ese peso; en los de distancia, tiempo y carga).
- Duración de la sesión: desde que se empieza hasta la última serie marcada, y se puede corregir. Al retomarla se suma el tiempo nuevo, sin la pausa.
- Copiar días, semanas y bloques parte de lo que hay en las casillas. Si lo hecho y lo programado son distintos, se puede elegir.
- «Hoy» es la primera pestaña y la pantalla inicial. Si la dirección lleva otra pestaña, se respeta.
- La duración y el RPE previstos del gimnasio son opcionales. Sin ellos no hay carga prevista, y se dice.
- Lo que falta no se estima ni cuenta como cero: el total sale con «≥» o «sin dato», y sin barra ni porcentaje. En «Carga semanal», las semanas que aún no han llegado tampoco cuentan como 0 hecho.
- Zona programada de un tramo: la de su FC (con un rango, la de su valor medio) y, si no tiene, la de su ritmo, objetivo o estimado. Una zona de FC y otra de ritmo con el mismo nombre son la misma. Lo que no cae en ninguna sale como «Sin zona».
- Bloques: incrementos lineales sobre la semana base, con las semanas de descarga de carrera y de gimnasio por separado. Los del gimnasio nacen con los valores que ya usaba la app; los de carrera, vacíos, y van por tipo de carrera.
- Descarga: parte del nivel de la semana anterior y después se sigue subiendo desde ahí.
- En una carrera suben lo continuo, las repeticiones y el ritmo objetivo. El calentamiento, la vuelta a la calma, las recuperaciones y los objetivos de FC o RPE no cambian.
- Redondeo: 100 m (10 m por debajo de 1 km), 1 min (10 s por debajo de 10 min, 1 s por debajo de 1 min) y 0,5 kg.
- La duración prevista del gimnasio cambia en la misma proporción que sus series. Se puede desactivar.
- La app no se actualiza sola mientras está abierta: avisa, y cambia al pulsar «Actualizar» o al abrirla después de cerrarla del todo.
- Cómo se juntan los cambios de dos dispositivos: ver «Sincronización». Nunca se descarta una serie hecha, una nota ni una sesión con datos, aunque haya que dejar las dos versiones.
- Al cerrar sesión con cambios sin subir se avisa y se puede cancelar.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las herramientas de prueba |
| `npm run build` | Monta `public/` |
| `npm run comprobar` | Falla si `public/` no corresponde a `src/` |
| `npm test` | Cálculos, migración, sesiones, gimnasio, entrenamiento en marcha, carga, bloques, «Hoy», sincronización y mezcla (unos 10 segundos) |
| `node tests/partidas.mjs mezcladas 1-500` | Partidas al azar de dos dispositivos con cortes, cierres y horas mal puestas. También `propias`, y una sola semilla para ver lo que pasa paso a paso. `npm test` hace las primeras 40 de cada; con `SEMILLAS=1-500`, más |
| `npm run test:pantalla` | Uso en 390 × 844, claro y oscuro, en Chrome y en el motor de Safari; comparación con la versión del 2-12-2026 y con las fases 1 a 3; instalación, uso sin conexión, versiones nuevas y vuelta atrás; archivos que se publican |
| `npm run test:nube` | Guardado en la cuenta con Firebase simulado: copia previa, app instalada sin cobertura, dos dispositivos y dos ventanas a la vez, entrenar, planificar, versiones anteriores abiertas a la vez, vuelta atrás |
| `npm run servidor` | Abre la app con datos locales en `http://127.0.0.1:5066` |

Las de pantalla tardan varios minutos. Para acortarlas, lanzar a la vez un grupo por navegador (`chrome-claro`, `chrome-oscuro`, `safari-claro`, `safari-oscuro`), cada uno con su puerto: `PUERTO_PANTALLA=5071 npx playwright test -c tests/pantalla/playwright.config.mjs --project=chrome-claro`.

Las pruebas de pantalla necesitan Google Chrome y `npx playwright install webkit`; las de la nube, Java 21 o posterior. `firebase-tools` se queda en la versión 15 porque la 16 exige Java 25.

`tests/web.mjs` imita la web publicada (cambia de versión, se apaga o se queda colgada) y el «cable» de cada dispositivo con la cuenta; `tests/cuenta.mjs`, una cuenta entera con reloj propio, sin navegador.

Las pruebas nunca deben tocar la cuenta ni el proyecto reales: usan datos inventados y el proyecto `demo-mesociclo`, que no existe en internet. Cualquier error o aviso de consola las hace fallar.

En PowerShell, si `npm` o `npx` dan un error de permisos de scripts, usar `npm.cmd` y `npx.cmd`.

Publicar es cosa del propietario: `npx firebase deploy --only hosting --project mesociclo-app-92804`. No hay `.firebaserc` a propósito, para que nadie publique sin querer.
