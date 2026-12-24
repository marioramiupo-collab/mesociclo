# Mesociclo

App web para programar y registrar entrenamientos de gimnasio y carrera. La usa una sola persona, sobre todo en el móvil. HTML, CSS y JavaScript sin framework, con el SDK de Firebase incrustado. Se publica como un único `index.html` en Firebase Hosting.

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

## Arquitectura

| Ruta | Contenido |
|---|---|
| `src/index.html` | Plantilla: cabecera, CSP y marcas `@@…@@` que rellena el montaje |
| `src/estilos.css` | Todos los estilos, con variables para claro y oscuro |
| `src/js/*.js` | La app. Las partes se unen en el orden de `PARTES` (`tools/build.mjs`) y comparten un único ámbito: no son módulos |
| `vendor/` | SDK de Firebase 10.12.2, sin modificar |
| `tools/build.mjs` | Une todo en `public/index.html` y recalcula las huellas de la CSP |
| `public/index.html` | Lo que se publica. Es un archivo generado: no se edita a mano |
| `firebase.json` | Solo Hosting, con las cabeceras de seguridad de la web en uso. No incluye reglas a propósito |
| `tests/` | Pruebas: `unidad/`, `pantalla/` y `emulador/`. `referencia/` guarda la versión que estaba en uso el 2-12-2026 |

Cada script incrustado tiene su huella SHA-256 en la CSP. Si se cambia un carácter sin volver a montar, el navegador bloquea la app entera.

Partes de `src/js/`, en el orden en que se unen:

| Parte | Contenido |
|---|---|
| `base` | Constantes, números y fechas con formato español, iconos |
| `estado` | Configuración inicial, `state` (datos), `ui` (pantalla), `store` (guardado) y sesiones de un día (`sesOf`, `setSes`, `gymBox`) |
| `validacion` | Limpieza de todo lo que entra, versiones y migraciones |
| `carrera` | Cálculo de carreras y sus textos. No toca la pantalla |
| `nube` | Guardar, leer, sin conexión, inicio de sesión |
| `copias` | Copia previa, recuperación de sesiones borradas por una versión antigua y borrador del editor |
| `volumen` | Totales por semana y por grupo, historial |
| `mutaciones` | Cambios en días y sesiones, copiar días y semanas |
| `interfaz` | Pintado general y pestañas |
| `semana`, `vista-carrera`, `plan`, `progreso`, `progresiones`, `biblioteca` | Pantallas. `vista-carrera` incluye el editor por bloques, las plantillas y las zonas |
| `hojas`, `eventos` | Hojas inferiores y respuesta a toques y escritura |
| `arranque` | Exportar, restaurar copias y `boot()` |

`config-firebase.js` es la configuración pública de Firebase (no contiene secretos) y `marco.js` impide que otra web muestre la app dentro de un marco.

## Datos

- `data/users/{uid}/app`: configuración. `data/users/{uid}/app/weeks/{lunes AAAA-MM-DD}`: una semana.
- Cada documento es `{ j: "<texto JSON>", updated: <milisegundos> }`. Firestore no admite listas dentro de listas.
- Todo lo que entra (nube, navegador o archivo) pasa por `sanitizeCfg` o `sanitizeWeek`, que **solo conservan los campos que conocen**. Un campo nuevo que no se añada ahí se pierde al guardar.

Semana, versión 2 (sin `v` es la 1):

```js
{ v: 2, blk: "1/4", days: [ /* 7 días, de lunes a domingo */ {
    type: "Torso", rows: [ {ex, s: [{kg, reps, rpe, rir, dist, time, done}]} ],  // gimnasio principal, igual que en la versión 1
    u: 1766570000000,                        // última edición del día (ms)
    ses: [ {id: "g", k: "gym", mom: "am"},   // señala al gimnasio de type/rows
           {id, k: "run", mom, tipo, nom, rpe, plan: [bloque], real: {dist, time, hr, rpe, nota} | null},
           {id, k: "gym", mom, type, rows} ] // otro gimnasio el mismo día
} ] }
```

- Un día sin `ses` se lee como siempre: una sola sesión de gimnasio, o descanso. `mom` es `am`, `pm` o vacío.
- Bloque: `{t: "cal"|"con"|"vc", p: tramo}` o `{t: "rep", n, p: trabajo, r: recuperación|null, rf: contar también la última}`.
- Tramo: `{by: "dist"|"time", val, ob: ""|"pace"|"hr"|"rpe", a, b, est}`. `a`–`b` es el objetivo y `est`, un ritmo estimado que solo sirve para calcular.
- Unidades: metros, segundos, segundos por km y ppm. Los totales, el ritmo medio y la carga **no se guardan**: se calculan.

Configuración, versión 4: añade `run: {zones: {pace: [{n, a, b}], hr: [{n, a, b}]}, tpl: [{id, nom, tipo, rpe, plan}]}`. Las zonas nacen vacías y así deben seguir hasta que las escriba el propietario.

### Reglas del guardado

1. **Abrir la app no escribe nada.** Se migra al leer, en memoria, y un documento pasa al formato nuevo solo cuando se edita. Excepciones: una cuenta nueva y la regla 3.
2. **Copia previa.** Antes de escribir por primera vez se guarda en IndexedDB (`mesociclo-copias`) el texto original de todos los documentos. Si el navegador no lo permite, se pide descargarla. Se puede bajar desde Ajustes y se borra al cerrar sesión.
3. **Versiones antiguas abiertas en otro dispositivo.** Guardan la semana sin `ses` y la configuración sin `run`. La última lista vista queda en `localStorage` (`mesociclo.ses.*`) y, si llega un documento en formato antiguo que la ha perdido, se vuelve a poner.
4. **Datos de una versión más nueva** que la página: se avisa y no se escribe nada (`tooNew`).
5. El editor de carrera trabaja sobre un borrador. Si el móvil cierra la página, se recupera durante 12 horas (`mesociclo.borrador`).
6. Si dos dispositivos editan la misma semana, gana el último que guarda. `u` está para poder unir por días en la fase 4.

Para cambiar el modelo: subir `CFG_V` o `WEEK_V`, añadir el paso de migración, limpiar el campo en `validacion.js`, hacer que se guarde la copia previa y añadir pruebas con datos de todas las versiones anteriores.

## Decisiones de entrenamiento del propietario

- Un bloque con objetivo de FC o RPE puede llevar un ritmo estimado. Sin él, el total sale como incompleto («≥»): no se inventa.
- La recuperación tras la última repetición no se cuenta, salvo que se active en el bloque.
- Carga = RPE de la sesión × minutos. Sin RPE o sin duración completa no se muestra.
- El tiempo por zona de lo hecho no se deduce de la FC media. Se decide en la fase 3.
- 1RM estimado con Epley, sin cambios.
- Al copiar una semana o crear un bloque, las carreras se copian sin progresión y sin lo registrado. Su progresión llega en la fase 3.
- Los ejercicios marcados como carrera (por ejemplo, «Carrera 1 km») no se convierten: suman a los mismos km y gráficas.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las herramientas de prueba |
| `npm run build` | Monta `public/index.html` |
| `npm run comprobar` | Falla si `public/index.html` no corresponde a `src/` |
| `npm test` | Cálculos, migración, sesiones y sincronización (unos segundos) |
| `npm run test:pantalla` | Uso en 390 × 844, claro y oscuro, en Chrome y en el motor de Safari; comparación con la versión de referencia; archivo que se publica |
| `npm run test:nube` | Guardado en la cuenta con Firebase simulado: copia previa, sin conexión, dos dispositivos, vuelta atrás |
| `npm run servidor` | Abre la app con datos locales en `http://127.0.0.1:5066` |

Las pruebas de pantalla necesitan Google Chrome y `npx playwright install webkit`; las de la nube, Java 21 o posterior. `firebase-tools` se queda en la versión 15 porque la 16 exige Java 25.

Las pruebas nunca deben tocar la cuenta ni el proyecto reales: usan datos inventados y el proyecto `demo-mesociclo`, que no existe en internet. Cualquier error o aviso de consola las hace fallar.

En PowerShell, si `npm` o `npx` dan un error de permisos de scripts, usar `npm.cmd` y `npx.cmd`.

Publicar es cosa del propietario: `npx firebase deploy --only hosting --project mesociclo-app-92804`. No hay `.firebaserc` a propósito, para que nadie publique sin querer.
