# Changelog — Provintec Prospect Finder

Formato: [versión] — fecha. Versionado semántico (MAYOR.MENOR.PARCHE).

## [0.3.0] — 2026-12-23
Fase 1 de 3: eliminar resultados erróneos.

### Agregado
- Selección múltiple en la tabla (casilla por fila y por página) con barra "Eliminar seleccionadas".
- Ventana de eliminación con motivo: oferta laboral, no es cliente potencial, fuera de territorio,
  empresa cerrada, duplicado u otro.
- Lista de **Descartados**: lo eliminado con "No volver a mostrar" ya no aparece en búsquedas
  (por nombre exacto, dominio propio o URL de origen). Se puede restaurar o vaciar.
- **Deshacer** en el aviso después de eliminar empresas, limpiar un contacto o descartar un candidato.
- En la ficha: botón para limpiar un contacto equivocado (su perfil de LinkedIn no se vuelve a sugerir
  para esa empresa) y botón para descartar candidatos alternativos.
- Versión visible en el pie de página (`Config.APP_VERSION`).

### Cambiado
- El botón de basurero ya no usa la confirmación del navegador: abre la ventana de eliminación.
- Los duplicados no se agregan a Descartados (bloquearían también la empresa que se conserva).

## [0.2.0] — 2026-12-23
### Agregado
- Filtro de ruido en búsquedas: ofertas laborales, reclutadoras, noticias, redes, directorios y
  categorías de Google Maps fuera del perfil (`js/filters.js`).
- Nuevo buscador de contactos con validación de empresa, cargo, nivel, país y descarte de
  estudiantes, reclutadores y ex-empleados (`js/contact-finder.js`).
- Roles de decisores: Gerente General / Propietario y Proveeduría / Compras.
- Cargo, confianza, origen y candidatos alternativos por contacto.

### Cambiado
- Lo editado a mano no se sobrescribe en búsquedas nuevas; lo automático se reemplaza si hay algo mejor.
- Exportación e importación de Excel genéricas por rol.

## [0.1.0] — 2026-12-23
### Cambiado
- Separación del archivo único en `index.html`, `css/` y `js/` por capas (Config, Store, Services, UI).
