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
| `tests/` | Pruebas. `tests/referencia/` guarda la versión que estaba en uso el 2-12-2026 |

Cada script incrustado tiene su huella SHA-256 en la CSP. Si se cambia un carácter sin volver a montar, el navegador bloquea la app entera.

## Datos

- `data/users/{uid}/app`: configuración. `data/users/{uid}/app/weeks/{lunes AAAA-MM-DD}`: una semana.
- Cada documento es `{ j: "<texto JSON>", updated: <milisegundos> }`. Firestore no admite listas dentro de listas.
- Todo lo que entra (nube, navegador o archivo) pasa por `sanitizeCfg` o `sanitizeWeek`, que **solo conservan los campos que conocen**. Un campo nuevo que no se añada ahí se pierde al guardar.

## Comandos

```powershell
npm install
npm run build
```
