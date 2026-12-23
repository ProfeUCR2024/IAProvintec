# Changelog — Provintec Prospect Finder

Formato: [versión] — fecha. Versionado semántico (MAYOR.MENOR.PARCHE).

## [0.4.0] — 2026-12-23
Fase 2 de 3: plantillas, vista previa y registro de envíos.

### Agregado
- **Plantillas y Firma** (botón en la cabecera): tus datos de asesor para la firma y editor de
  plantillas por canal (correo, LinkedIn, WhatsApp) y por rol, con variables como `{saludo}`,
  `{primerNombre}`, `{empresa}`, `{cargo}` y `{firma}`. Crear, duplicar, eliminar (con deshacer)
  y restaurar las originales.
- 10 plantillas iniciales: correo por cada rol más una general, invitación de LinkedIn para
  decisores y para áreas técnicas, y seguimientos por WhatsApp tras llamada y tras visita.
- **Redactar mensaje** en cada tarjeta de contacto: elige el canal según la prioridad
  correo → LinkedIn → WhatsApp (primero los canales directos a la persona; el correo general
  de la empresa queda de último), carga la plantilla del rol y permite editar antes de copiar.
- Avisos en la vista previa: datos faltantes, correo general en lugar del personal, teléfono fijo
  para WhatsApp, límite de ~300 caracteres de LinkedIn y contacto reciente (últimos 7 días).
- **Registrar como enviado**: guarda fecha, canal, contacto, destino y texto en el historial de la
  ficha; el primer registro cambia el estado de "Nuevo" a "Contactado". Con deshacer.
- Marca **No contactar** por contacto: bloquea redactar y registrar, y se conserva en búsquedas nuevas.
- Excel: columnas "No contactar" por rol, "Último contacto" y "Contactos registrados".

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
