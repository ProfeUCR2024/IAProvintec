# Provintec Prospect Finder

Abrir `index.html` en el navegador (doble clic funciona; no requiere servidor).

## Estructura

```
index.html              Marcado (HTML) y orden de carga de scripts
css/tailwind.src.css    Identidad Provintec (colores, tipografías, botones) — fuente de estilos
css/tailwind.css        Estilos compilados (no editar a mano)
css/styles.css          Animaciones y barras de desplazamiento
assets/img/             Logo e ícono de Provintec
assets/vendor/          Font Awesome (copia local)
js/config.js            Capa 1 – Config: provincias/cantones, subsectores, roles, filtros de ruido
js/filters.js           Filtros de calidad: ofertas laborales, noticias, coincidencia de empresa
js/store.js             Capa 2 – Store: estado y persistencia (localStorage)
js/services.js          Capa 3 – Services: búsqueda de empresas, motores, extractor IA, Excel
js/contact-finder.js    Búsqueda y validación de contactos (decisores y encargados)
js/messaging.js         Plantillas, destinos por canal y registro de envíos
js/ui-messaging.js      Ventana de redactar, historial y editor de plantillas
js/ui.js                Capa 4 – UI: render, eventos, modales
js/main.js              Arranque
```

Los scripts son clásicos (no módulos ES) para que la app funcione abriendo el
archivo directamente. El orden de carga importa: config → filters → store → services → contact-finder → ui → main.

Historial de versiones en `CHANGELOG.md`.

## Estilos

La app usa Tailwind v4 compilado a `css/tailwind.css`. Si cambias clases en `index.html` o en `js/`,
vuelve a compilar:

```
npm install
npm run build:css
```
