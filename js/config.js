/* Provintec Prospect Finder — Config
 * Constantes: provincias/cantones, subsectores, términos de búsqueda, roles y esquema de campos.
 */
'use strict';

/**
 * 1. CAPA: CONFIG
 */
const Config = {
  APP_VERSION: '0.5.0',

  /**
   * Datos de Provintec: iguales para todos los asesores, por eso viven en el código.
   * En la versión de escritorio pasarán a un archivo de configuración que acompaña al instalador.
   */
  COMPANY_INFO: {
    nombre: 'Provintec Costa Rica',
    web: 'https://provinteccr.com',
    linkedin: 'https://www.linkedin.com/company/provinteccr/',
    telefono: ''
  },

  STORAGE_KEYS: {
    COMPANIES: 'provintec_v3_companies',
    SCHEMA: 'provintec_v3_schema',
    AI_SETTINGS: 'provintec_v3_ai_settings',
    BLOCKLIST: 'provintec_v3_blocklist',
    TEMPLATES: 'provintec_v3_templates',
    USER_PROFILE: 'provintec_v3_user_profile'
  },

  // ==================== MENSAJERÍA ====================

  /** Canales en orden de prioridad. maxLength: límite práctico del canal (null = sin límite). */
  CHANNELS: [
    { key: 'correo', label: 'Correo', icon: 'fa-solid fa-envelope', hasSubject: true, maxLength: null },
    { key: 'linkedin', label: 'LinkedIn', icon: 'fa-brands fa-linkedin', hasSubject: false, maxLength: 300, lengthNote: 'La nota de invitación de LinkedIn admite unos 300 caracteres.' },
    { key: 'whatsapp', label: 'WhatsApp', icon: 'fa-brands fa-whatsapp', hasSubject: false, maxLength: 1000, lengthNote: 'En WhatsApp conviene un mensaje corto.' }
  ],

  /** Días en que se advierte antes de volver a escribirle al mismo contacto. */
  RECONTACT_DAYS: 7,

  /** Variables disponibles en las plantillas (se muestran como ayuda en el editor). */
  TEMPLATE_VARIABLES: [
    { key: 'saludo', label: 'Saludo formal ("Estimado(a) Juan Pérez:" o "Estimados señores de…")' },
    { key: 'nombre', label: 'Nombre completo del contacto' },
    { key: 'primerNombre', label: 'Primer nombre del contacto' },
    { key: 'cargo', label: 'Cargo del contacto' },
    { key: 'empresa', label: 'Nombre de la empresa' },
    { key: 'canton', label: 'Cantón de la empresa' },
    { key: 'provincia', label: 'Provincia de la empresa' },
    { key: 'producto', label: 'Producto o servicio de interés' },
    { key: 'asesor', label: 'Tu nombre completo' },
    { key: 'asesorCargo', label: 'Tu cargo en Provintec' },
    { key: 'asesorWhatsApp', label: 'Tu número de WhatsApp' },
    { key: 'asesorCorreo', label: 'Tu correo corporativo' },
    { key: 'asesorLinkedin', label: 'Tu perfil de LinkedIn' },
    { key: 'linkedinProvintec', label: 'LinkedIn corporativo de Provintec' },
    { key: 'webProvintec', label: 'Sitio web de Provintec' },
    { key: 'firma', label: 'Firma completa (nombre, cargo, WhatsApp, correo, web y LinkedIn de Provintec)' }
  ],

  /**
   * Plantillas iniciales. roles: [] = aplica a todos los roles.
   * El usuario puede editarlas, duplicarlas o restaurarlas desde "Plantillas".
   */
  DEFAULT_TEMPLATES: [
    {
      id: 'tpl-correo-gerencia', nombre: 'Presentación a Gerencia General', canal: 'correo', roles: ['gerencia'],
      asunto: 'Continuidad operativa en sus equipos de izaje · {empresa}',
      cuerpo: `{saludo}

Mi nombre es {asesor}, asesor técnico comercial de Provintec para la zona de {provincia}. Acompañamos a plantas y centros de distribución con soluciones de izaje y manejo de carga: grúas puente, polipastos, eslingas y accesorios, y elevadores de carga, además de su inspección, certificación, mantenimiento y modernización.

En operaciones como la de {empresa}, una falla en un equipo de izaje se traduce en paros de producción y riesgos para el personal. Me gustaría conversar unos 20 minutos para conocer sus necesidades y ver si podemos aportar.

¿Le parece bien una llamada o una visita la próxima semana?

Saludos cordiales,
{firma}

Si prefiere no recibir más información, basta con responder a este correo.`
    },
    {
      id: 'tpl-correo-proveeduria', nombre: 'Registro como proveedor (Proveeduría)', canal: 'correo', roles: ['proveeduria'],
      asunto: 'Registro de Provintec como proveedor de equipos de izaje · {empresa}',
      cuerpo: `{saludo}

Le saluda {asesor}, asesor técnico comercial de Provintec. Nos especializamos en equipos y servicios de izaje para la industria: grúas puente, polipastos, eslingas y accesorios de izaje, elevadores de carga, y servicios de inspección, certificación y mantenimiento.

Quisiera consultarle cuál es el proceso para registrarnos como proveedor de {empresa}, y si tienen requerimientos actuales o próximos en los que podamos cotizar.

Con gusto le envío nuestra información comercial y los documentos que requieran.

Saludos cordiales,
{firma}

Si prefiere no recibir más información, basta con responder a este correo.`
    },
    {
      id: 'tpl-correo-mantenimiento', nombre: 'Inspección y mantenimiento (Mantenimiento)', canal: 'correo', roles: ['mantenimiento'],
      asunto: 'Inspección, certificación y mantenimiento de equipos de izaje · {empresa}',
      cuerpo: `{saludo}

Soy {asesor}, asesor técnico de Provintec. Trabajamos con departamentos de mantenimiento de plantas en {provincia} en la inspección y certificación de grúas puente, polipastos y elevadores de carga, el mantenimiento preventivo y correctivo, la modernización de equipos y el suministro de eslingas, accesorios y repuestos.

Si en {empresa} tienen equipos que requieren revisión periódica o algún equipo con fallas recurrentes, me gustaría coordinar una visita técnica para conocerlos y proponerles un plan.

¿Qué día de la próxima semana le quedaría bien?

Saludos,
{firma}

Si prefiere no recibir más información, basta con responder a este correo.`
    },
    {
      id: 'tpl-correo-operaciones', nombre: 'Productividad en manejo de carga (Operaciones)', canal: 'correo', roles: ['operaciones'],
      asunto: 'Manejo de carga más seguro y eficiente · {empresa}',
      cuerpo: `{saludo}

Mi nombre es {asesor}, de Provintec. Apoyamos a operaciones de planta, bodegas y centros de distribución a mover carga de forma más segura y con menos tiempos muertos: grúas puente, polipastos, elevadores de carga y accesorios de izaje, con su respectivo mantenimiento y modernización.

Me gustaría conocer cómo manejan hoy la carga en {empresa} y si hay puntos donde un equipo o una mejora podría ahorrarles tiempo o riesgos.

¿Podríamos agendar una conversación breve o una visita?

Saludos,
{firma}

Si prefiere no recibir más información, basta con responder a este correo.`
    },
    {
      id: 'tpl-correo-seguridad', nombre: 'Seguridad en equipos de izaje (Salud Ocupacional)', canal: 'correo', roles: ['seguridad'],
      asunto: 'Inspección y certificación de equipos de izaje · {empresa}',
      cuerpo: `{saludo}

Le saluda {asesor}, asesor técnico de Provintec. Ayudamos a las áreas de salud y seguridad ocupacional a reducir los riesgos asociados al izaje de cargas: inspección y certificación de grúas, polipastos, eslingas y accesorios, reemplazo de elementos dañados y mantenimiento de equipos.

Si en {empresa} están revisando sus programas de inspección o tienen hallazgos pendientes en equipos de izaje, con gusto coordinamos una visita para evaluarlos.

¿Le parece si conversamos esta semana o la próxima?

Saludos,
{firma}

Si prefiere no recibir más información, basta con responder a este correo.`
    },
    {
      id: 'tpl-correo-general', nombre: 'Presentación general', canal: 'correo', roles: [],
      asunto: 'Soluciones de izaje y manejo de carga · {empresa}',
      cuerpo: `{saludo}

Mi nombre es {asesor}, asesor técnico comercial de Provintec. Ofrecemos {producto}

Me gustaría conocer las necesidades de {empresa} y ver si podemos apoyarles. ¿Le parece bien una llamada breve?

Saludos cordiales,
{firma}

Si prefiere no recibir más información, basta con responder a este correo.`
    },
    {
      id: 'tpl-linkedin-decisor', nombre: 'Invitación LinkedIn · decisores', canal: 'linkedin', roles: ['gerencia', 'proveeduria'],
      asunto: '',
      cuerpo: 'Hola {primerNombre}, soy {asesor}, asesor de Provintec en {provincia}. Apoyamos a empresas como {empresa} con equipos de izaje y su inspección, certificación y mantenimiento. Me gustaría conectar.'
    },
    {
      id: 'tpl-linkedin-tecnico', nombre: 'Invitación LinkedIn · áreas técnicas', canal: 'linkedin', roles: ['mantenimiento', 'operaciones', 'seguridad'],
      asunto: '',
      cuerpo: 'Hola {primerNombre}, soy {asesor} de Provintec. Trabajo con equipos de mantenimiento, operaciones y seguridad en plantas de {provincia}: grúas, polipastos, eslingas e inspecciones certificadas. Me encantaría conectar.'
    },
    {
      id: 'tpl-whatsapp-llamada', nombre: 'Seguimiento tras llamada', canal: 'whatsapp', roles: [],
      asunto: '',
      cuerpo: 'Buen día {primerNombre}, le saluda {asesor} de Provintec. Gracias por su tiempo en la llamada. Le dejo mis datos para coordinar la visita a {empresa}: WhatsApp {asesorWhatsApp} · {asesorCorreo}. Quedo atento.'
    },
    {
      id: 'tpl-whatsapp-visita', nombre: 'Seguimiento tras visita', canal: 'whatsapp', roles: [],
      asunto: '',
      cuerpo: 'Hola {primerNombre}, gracias por recibirme hoy en {empresa}. En los próximos días le envío la propuesta de lo que conversamos. Cualquier consulta, a la orden. {asesor} · Provintec'
    }
  ],

  /** Motivos para eliminar una empresa. block=false: no se agrega a la lista de descartados. */
  DISCARD_REASONS: [
    { key: 'oferta_laboral', label: 'Oferta laboral / anuncio de empleo', block: true },
    { key: 'no_cliente', label: 'No es cliente potencial', block: true },
    { key: 'fuera_territorio', label: 'Fuera de mi territorio', block: true },
    { key: 'cerrada', label: 'Empresa cerrada o sin operación', block: true },
    { key: 'duplicado', label: 'Duplicado', block: false },
    { key: 'otro', label: 'Otro', block: true }
  ],

  PROVINCES_CANTONS: {
    'San José': ['San José', 'Escazú', 'Santa Ana', 'Desamparados', 'Curridabat', 'Goicoechea', 'Tibás', 'Moravia', 'Montes de Oca', 'Alajuelita', 'Coronado', 'Pérez Zeledón'],
    'Alajuela': ['Alajuela', 'San Carlos', 'Grecia', 'Atenas', 'Naranjo', 'San Ramón', 'Orotina', 'Palmares', 'Poás', 'Zarcero'],
    'Heredia': ['Heredia', 'Belén', 'Flores', 'Sarapiquí', 'Santo Domingo', 'San Rafael', 'Barva', 'San Isidro', 'Santa Bárbara'],
    'Cartago': ['Cartago', 'El Guarco', 'La Unión', 'Paraíso', 'Turrialba', 'Oreamuno', 'Alvarado'],
    'Guanacaste': ['Liberia', 'Nicoya', 'Santa Cruz', 'Carrillo', 'Cañas', 'Bagaces', 'Tilarán'],
    'Puntarenas': ['Puntarenas', 'Esparza', 'Garabito', 'Quepos', 'Osa', 'Golfito', 'Montes de Oro', 'Corredores'],
    'Limón': ['Limón', 'Pococí', 'Siquirres', 'Matina', 'Guácimo', 'Talamanca']
  },

  SUBSECTORS: [
    'Centros de Distribución (CEDIS) y Logística',
    'Agroindustria',
    'Alimentos y Bebidas',
    'Manufactura',
    'Construcción',
    'Zonas Francas',
    'Zonas Francas Especiales',
    'Retail',
    'Farmacéutica y Química',
    'Energía y Servicios Industriales'
  ],

  SUBSECTOR_SEARCH_TERMS: {
    'Centros de Distribución (CEDIS) y Logística': ['centro de distribucion bodega logistica almacenamiento', 'operador logistico almacen fiscal centro de distribucion'],
    'Agroindustria': ['agroindustria planta empacadora procesadora agricola', 'planta de procesamiento alimentos agricultura exportacion'],
    'Alimentos y Bebidas': ['planta de alimentos fabrica bebidas procesamiento', 'industria alimentaria planta produccion almacenamiento'],
    'Manufactura': ['planta industrial manufactura dispositivos medicos', 'industria metalmecanica electronica plastico produccion'],
    'Construcción': ['constructora planta concreto', 'materiales construccion ferreteria industrial'],
    'Zonas Francas': ['empresa zona franca manufactura dispositivos medicos', 'empresa procesadora de exportacion zona franca Costa Rica'],
    'Zonas Francas Especiales': ['zona franca especial fuera de parque industrial empresa manufacturera', 'regimen zona franca especial planta procesamiento exportacion', 'empresa zona franca especial dispositivos medicos alimentos manufactura'],
    'Retail': ['centro distribucion supermercado mayorista', 'ferreteria mayorista almacen'],
    'Farmacéutica y Química': ['planta farmaceutica laboratorio produccion Costa Rica', 'industria quimica biotecnologia manufactura'],
    'Energía y Servicios Industriales': ['planta energia generacion mantenimiento industrial', 'servicios industriales manufactura mantenimiento de planta']
  },


  FREE_ZONE_SUBSECTORS: ['Zonas Francas', 'Zonas Francas Especiales'],

  FREE_ZONE_GUIDE_SEARCHES: [
    'site:azofras.com/empresaszf/ (manufactura OR "ciencias de la vida" OR logística OR alimentos)',
    'site:procomer.com/zonas-franca/ (Procesadora OR "Planta Principal" OR Bodega)',
    '"zona franca especial" (manufactura OR planta OR exportación)'
  ],

  PRODUCTS_SERVICES_LABEL: 'Grúas puente, polipastos, eslingas y accesorios de izaje, elevadores de carga; inspección, certificación, mantenimiento y modernización.',

  LEAD_STATES: ['Nuevo', 'Contactado', 'Reunión', 'Cotizado', 'Cerrado', 'Descartado'],

  /**
   * Roles de contacto. El orden define el orden en la ficha y en el Excel.
   * - queryTitles: cargos cortos usados en las consultas (Google admite ~32 palabras).
   * - titles: frases (normalizadas, sin tildes) que identifican el rol en un titular de LinkedIn o en el sitio web.
   * - exclude: frases que invalidan el rol aunque contenga una palabra clave (ej. "seguridad informática").
   * - emailPrefixes: buzones departamentales que se asignan al rol (compras@, mantenimiento@...).
   */
  ROLE_DEFINITIONS: [
    {
      key: 'gerencia',
      label: 'Gerente General / Propietario',
      shortLabel: 'Gerencia General',
      icon: 'fa-user-tie',
      color: 'violet',
      decisor: true,
      queryTitles: ['Gerente General', 'General Manager', 'Country Manager', 'CEO', 'Propietario', 'Fundador'],
      titles: [
        'gerente general', 'general manager', 'country manager', 'gerente pais', 'gerente de pais',
        'director general', 'directora general', 'director ejecutivo', 'directora ejecutiva', 'managing director',
        'ceo', 'chief executive', 'presidente', 'presidenta', 'president', 'propietario', 'propietaria',
        'dueno', 'duena', 'owner', 'co owner', 'fundador', 'fundadora', 'cofundador', 'cofundadora',
        'co fundador', 'founder', 'co founder', 'cofounder', 'socio director', 'socio fundador',
        'administrador general', 'administradora general', 'gerente administrativo', 'site leader', 'site director'
      ],
      exclude: ['vicepresidente de ventas', 'asistente de gerencia', 'asistente de presidencia', 'asistente ejecutiva'],
      emailPrefixes: ['gerencia', 'gerente', 'gerenciageneral', 'gerencia.general', 'ceo', 'direccion', 'presidencia']
    },
    {
      key: 'proveeduria',
      label: 'Proveeduría / Compras',
      shortLabel: 'Proveeduría',
      icon: 'fa-cart-shopping',
      color: 'rose',
      decisor: true,
      queryTitles: ['Compras', 'Proveeduría', 'Purchasing', 'Procurement', 'Comprador', 'Buyer'],
      titles: [
        'proveeduria', 'jefe de compras', 'jefa de compras', 'gerente de compras', 'encargado de compras',
        'encargada de compras', 'coordinador de compras', 'coordinadora de compras', 'supervisor de compras',
        'director de compras', 'compras', 'comprador', 'compradora', 'purchasing', 'purchaser', 'procurement',
        'buyer', 'sourcing', 'abastecimiento', 'adquisiciones', 'aprovisionamiento', 'strategic sourcing'
      ],
      exclude: ['compras publicas', 'asesor de compras de vehiculos'],
      emailPrefixes: ['compras', 'proveeduria', 'purchasing', 'procurement', 'adquisiciones', 'abastecimiento', 'proveedores', 'suministros']
    },
    {
      key: 'mantenimiento',
      label: 'Encargado de Mantenimiento',
      shortLabel: 'Mantenimiento',
      icon: 'fa-screwdriver-wrench',
      color: 'amber',
      queryTitles: ['Mantenimiento', 'Maintenance', 'Facilities', 'Ingeniería de Planta'],
      titles: [
        'mantenimiento', 'maintenance', 'facilities', 'facility manager', 'facility', 'ingenieria de planta',
        'plant engineering', 'confiabilidad', 'reliability', 'infraestructura de planta', 'servicios generales',
        'mantenimiento industrial', 'ingeniero de mantenimiento'
      ],
      exclude: ['mantenimiento de software', 'mantenimiento de sistemas'],
      emailPrefixes: ['mantenimiento', 'maintenance', 'facilities', 'serviciosgenerales']
    },
    {
      key: 'operaciones',
      label: 'Encargado de Operaciones',
      shortLabel: 'Operaciones',
      icon: 'fa-gears',
      color: 'sky',
      queryTitles: ['Gerente de Operaciones', 'Gerente de Planta', 'Operations Manager', 'Plant Manager', 'Logística', 'Producción'],
      titles: [
        'operaciones', 'operations', 'gerente de planta', 'jefe de planta', 'jefa de planta', 'director de planta',
        'plant manager', 'plant director', 'produccion', 'production', 'manufactura', 'manufacturing',
        'logistica', 'logistics', 'almacen', 'warehouse', 'bodega', 'centro de distribucion', 'distribution center',
        'cedis', 'supply chain', 'cadena de suministro', 'cadena de abastecimiento'
      ],
      exclude: ['operaciones bancarias', 'operaciones financieras', 'call center'],
      emailPrefixes: ['operaciones', 'operations', 'logistica', 'produccion', 'planta', 'bodega', 'almacen']
    },
    {
      key: 'seguridad',
      label: 'Encargado de Seguridad Ocupacional',
      shortLabel: 'Seguridad Ocupacional',
      icon: 'fa-helmet-safety',
      color: 'emerald',
      queryTitles: ['Salud Ocupacional', 'Seguridad Ocupacional', 'EHS', 'HSE', 'Safety'],
      titles: [
        'salud ocupacional', 'seguridad ocupacional', 'seguridad industrial', 'seguridad e higiene',
        'higiene y seguridad', 'seguridad y salud', 'occupational health', 'health and safety', 'health safety',
        'ehs', 'hse', 'sso', 'sst', 'safety', 'prevencion de riesgos', 'prevencionista', 'gestion ambiental y seguridad'
      ],
      exclude: [
        'seguridad informatica', 'ciberseguridad', 'cybersecurity', 'seguridad de la informacion', 'information security',
        'oficial de seguridad', 'seguridad privada', 'agente de seguridad', 'food safety', 'inocuidad', 'seguridad alimentaria'
      ],
      emailPrefixes: ['saludocupacional', 'salud.ocupacional', 'seguridad', 'sso', 'ehs', 'hse', 'safety', 'seguridadocupacional']
    }
  ],

  /**
   * Nivel del cargo detectado en el titular (sirve para priorizar decisores sobre técnicos).
   */
  SENIORITY_LEVELS: [
    { score: 4, terms: ['gerente', 'director', 'directora', 'head of', 'head', 'chief', 'vp', 'vice president', 'vicepresidente', 'presidente', 'presidenta', 'propietario', 'propietaria', 'owner', 'fundador', 'fundadora', 'founder', 'ceo', 'country manager', 'manager', 'jefe', 'jefa', 'superintendente', 'lider', 'leader', 'lead'] },
    { score: 3, terms: ['supervisor', 'supervisora', 'coordinador', 'coordinadora', 'encargado', 'encargada', 'responsable', 'administrador', 'administradora', 'regente'] },
    { score: 2, terms: ['ingeniero', 'ingeniera', 'engineer', 'especialista', 'specialist', 'comprador', 'compradora', 'buyer', 'planner', 'planificador', 'planificadora', 'analista', 'analyst', 'profesional'] },
    { score: 1, terms: ['tecnico', 'tecnica', 'technician', 'asistente', 'assistant', 'auxiliar', 'operario', 'operaria'] }
  ],

  /** Titulares que descartan a la persona como contacto. */
  CONTACT_REJECT_TERMS: [
    'estudiante', 'student', 'practicante', 'pasante', 'intern', 'internship', 'becario', 'becaria', 'trainee',
    'en busca de empleo', 'buscando empleo', 'buscando nuevas oportunidades', 'open to work', 'looking for',
    'seeking', 'desempleado', 'desempleada', 'egresado', 'egresada', 'graduando', 'recien graduado',
    'reclutador', 'reclutadora', 'recruiter', 'talent acquisition', 'headhunter', 'ex empleado', 'former'
  ],

  /** Países que, si aparecen sin mención de Costa Rica, indican un perfil fuera del territorio. */
  FOREIGN_COUNTRIES: [
    'mexico', 'guatemala', 'panama', 'colombia', 'el salvador', 'honduras', 'nicaragua', 'republica dominicana',
    'estados unidos', 'united states', 'espana', 'spain', 'peru', 'chile', 'argentina', 'ecuador',
    'venezuela', 'brasil', 'brazil', 'puerto rico', 'canada', 'india', 'philippines', 'filipinas'
  ],

  /**
   * Filtros de ruido para la búsqueda de EMPRESAS y CONTACTOS.
   * Todo lo que parezca oferta laboral, reclutadora, noticia o red social se descarta.
   */
  NOISE_FILTERS: {
    JOB_DOMAINS: [
      'computrabajo.com', 'elempleo.com', 'indeed.com', 'glassdoor.com', 'glassdoor.es', 'bumeran.com',
      'tecoloco.com', 'tecoloco.co.cr', 'empleos.net', 'buscojobs.com', 'jooble.org', 'talent.com',
      'opcionempleo.com', 'opcionempleo.co.cr', 'careerjet.com', 'careerjet.co.cr', 'ziprecruiter.com',
      'trabajos.com', 'jobs.lever.co', 'lever.co', 'greenhouse.io', 'myworkdayjobs.com', 'workday.com',
      'smartrecruiters.com', 'bebee.com', 'jobrapido.com', 'neuvoo.com', 'adecco.com', 'manpower.com',
      'manpowergroup.com', 'randstad.com', 'hireline.io', 'getonbrd.com', 'jobsora.com', 'whatjobs.com',
      'simplyhired.com', 'monster.com', 'empleo.gob', 'buscoempleo.go.cr', 'jobatus.com', 'mitula.com',
      'recruit.net', 'trabajando.com', 'kitempleo.com', 'empleoscostarica.com', 'hiringcafe.com', 'jobted.com',
      'jobleads.com', 'empleosti.cr', 'teamtailor.com', 'bamboohr.com', 'breezy.hr', 'recruitee.com'
    ],
    NEWS_SOCIAL_DOMAINS: [
      'facebook.com', 'instagram.com', 'tiktok.com', 'twitter.com', 'x.com', 'youtube.com', 'pinterest.com',
      'wikipedia.org', 'nacion.com', 'crhoy.com', 'elfinancierocr.com', 'teletica.com', 'ameliarueda.com',
      'elobservador.cr', 'larepublica.net', 'diarioextra.com', 'monumental.co.cr', 'elmundo.cr', 'delfino.cr',
      'presidencia.go.cr', 'reddit.com', 'tripadvisor.com', 'booking.com', 'waze.com'
    ],
    JOB_URL_PATTERNS: [
      '/empleo', '/empleos', '/jobs', '/job/', '/vacante', '/vacantes', '/careers', '/career', '/trabajo',
      '/trabaja-con-nosotros', '/trabaje-con-nosotros', '/bolsa-de-empleo', '/bolsa-de-trabajo', '/oferta-de-empleo',
      '/ofertas-de-empleo', '/ofertas-de-trabajo', '/reclutamiento', '/linkedin.com/posts', 'linkedin.com/jobs',
      '/empleos-', '/trabajo-de-', '/job-'
    ],
    // Frases (normalizadas) que delatan una oferta laboral en el título.
    JOB_TITLE_TERMS: [
      'empleo', 'empleos', 'vacante', 'vacantes', 'oferta laboral', 'ofertas laborales', 'oferta de empleo',
      'oferta de trabajo', 'ofertas de trabajo', 'trabaja con nosotros', 'trabaje con nosotros', 'bolsa de empleo',
      'bolsa de trabajo', 'se busca', 'se necesita', 'se requiere', 'estamos contratando', 'contratando',
      'reclutamiento', 'hiring', 'we are hiring', 'job', 'jobs', 'careers', 'career', 'apply now', 'aplica ya',
      'postulate', 'postulese', 'plaza disponible', 'plazas disponibles', 'puesto de', 'trabajos de', 'trabajo de',
      'trabajos en', 'empleos en', 'salario', 'sueldo'
    ],
    // Frases que, si aparecen en el snippet, también delatan una oferta laboral.
    JOB_SNIPPET_TERMS: [
      'vacante', 'oferta de empleo', 'oferta laboral', 'se busca', 'se necesita', 'se requiere personal',
      'requisitos del puesto', 'requisitos:', 'salario', 'enviar curriculum', 'enviar cv', 'envia tu cv',
      'postulate', 'aplicar a esta oferta', 'aplica ahora', 'apply now', 'job description', 'we are hiring',
      'estamos contratando', 'jornada laboral', 'tiempo completo', 'medio tiempo', 'publicado hace'
    ],
    // Categorías de Google Maps que no son prospectos.
    EXCLUDED_MAP_CATEGORIES: [
      'agencia de empleo', 'agencia de colocacion', 'employment agency', 'recursos humanos', 'staffing',
      'consultor de recursos humanos', 'restaurante', 'restaurant', 'bar', 'cafeteria', 'soda', 'hotel',
      'escuela', 'colegio', 'universidad', 'iglesia', 'banco', 'cajero', 'salon de belleza', 'gimnasio',
      'municipalidad', 'oficina gubernamental', 'oficina de gobierno', 'parada de autobus', 'estacion de servicio',
      'gasolinera', 'tienda de ropa', 'peluqueria', 'barberia', 'farmacia', 'clinica', 'veterinaria'
    ],
    // Nombres que nunca son una empresa prospecto (títulos genéricos de páginas).
    GENERIC_PAGE_TITLES: [
      'inicio', 'home', 'bienvenidos', 'bienvenido', 'contacto', 'contactenos', 'contact', 'contact us',
      'nosotros', 'about', 'about us', 'quienes somos', 'servicios', 'productos', 'blog', 'noticias', 'news',
      'pagina principal', 'sitio oficial', 'empresas', 'directorio', 'lista de empresas', 'top', 'las mejores'
    ],
    DIRECTORY_NAMES: [
      'paginas amarillas', 'directorio', 'directorios', 'linkedin', 'facebook', 'azofras', 'procomer', 'cinde',
      'guia industrial', 'guias industriales', 'camara de industrias', 'cicr', 'infoisinfo', 'cybo',
      'empresite', 'dnb.com', 'emis', 'kompass', 'cylex', 'guiacr', 'guia telefonica'
    ]
  },

  DEFAULT_SCHEMA: [
    { key: 'empresa', label: 'Empresa', type: 'text', visible: true, required: true, locked: true },
    { key: 'provincia', label: 'Provincia', type: 'select_province', visible: true, required: true },
    { key: 'canton', label: 'Cantón', type: 'text', visible: true, required: true },
    { key: 'subsector', label: 'Subsector', type: 'select_subsector', visible: true, required: true },
    { key: 'telefono', label: 'Teléfono Central', type: 'text', visible: true },
    { key: 'correo', label: 'Correo General', type: 'email', visible: false },
    { key: 'web', label: 'Sitio Web', type: 'url', visible: false },
    { key: 'estado', label: 'Estado', type: 'select_state', visible: true },
    { key: 'asesor', label: 'Asesor', type: 'text', visible: false },
    { key: 'productoInteres', label: 'Producto / Servicio Interés', type: 'text', visible: true },
    { key: 'notas', label: 'Notas', type: 'textarea', visible: false }
  ],

  SEED_COMPANIES: [
    {
      id: 'seed-bermudez',
      empresa: 'Alimentos Bermúdez (Soldanza)',
      provincia: 'Heredia',
      canton: 'Sarapiquí',
      subsector: 'Agroindustria',
      telefono: '2766-6300',
      correo: 'info@alimentosbermudez.com',
      web: 'https://www.alimentosbermudez.com',
      direccion: 'Sarapiquí, Heredia, Costa Rica',
      estado: 'Nuevo',
      asesor: '',
      productoInteres: 'Mantenimiento de elevadores de carga, eslingas y capacitaciones ASME',
      notas: 'Planta agroindustrial de referencia en Sarapiquí, Heredia.',
      fuentes: [],
      encargados: {
        mantenimiento: { nombre: '', telefono: '', correo: '', linkedin: '' },
        operaciones: { nombre: '', telefono: '', correo: '', linkedin: '' },
        seguridad: { nombre: '', telefono: '', correo: '', linkedin: '' }
      },
      contactsFetchedAt: null
    },
    {
      id: 'seed-fifco',
      empresa: 'FIFCO',
      provincia: 'Alajuela',
      canton: 'Alajuela',
      subsector: 'Centros de Distribución (CEDIS) y Logística',
      telefono: '2437-6700',
      correo: 'info@fifco.com',
      web: 'https://www.fifco.com',
      direccion: 'El Coyol, Alajuela, Costa Rica',
      estado: 'Contactado',
      asesor: 'Asesor 1',
      productoInteres: 'Estibadoras, apiladores, polipastos y certificaciones OSHA',
      notas: 'Centro de distribución de alto movimiento en El Coyol.',
      fuentes: [],
      encargados: {
        mantenimiento: { nombre: '', telefono: '', correo: '', linkedin: '' },
        operaciones: { nombre: '', telefono: '', correo: '', linkedin: '' },
        seguridad: { nombre: '', telefono: '', correo: '', linkedin: '' }
      },
      contactsFetchedAt: null
    },
    {
      id: 'seed-dospinos',
      empresa: 'Dos Pinos',
      provincia: 'Alajuela',
      canton: 'Alajuela',
      subsector: 'Alimentos y Bebidas',
      telefono: '2437-3000',
      correo: 'contacto@dospinos.com',
      web: 'https://www.dospinos.com',
      direccion: 'El Coyol, Alajuela, Costa Rica',
      estado: 'Reunión',
      asesor: 'Asesor 2',
      productoInteres: 'Grúas puente, inspección anual ASME y outsourcing EHS',
      notas: 'Seguimiento a licitación anual preventiva.',
      fuentes: [],
      encargados: {
        mantenimiento: { nombre: '', telefono: '', correo: '', linkedin: '' },
        operaciones: { nombre: '', telefono: '', correo: '', linkedin: '' },
        seguridad: { nombre: '', telefono: '', correo: '', linkedin: '' }
      },
      contactsFetchedAt: null
    },
    {
      id: 'seed-holcim',
      empresa: 'Holcim Costa Rica',
      provincia: 'Cartago',
      canton: 'Cartago',
      subsector: 'Construcción',
      telefono: '2550-3500',
      correo: 'info@holcim.cr',
      web: 'https://www.holcim.cr',
      direccion: 'Agua Caliente, Cartago, Costa Rica',
      estado: 'Cotizado',
      asesor: 'Asesor 1',
      productoInteres: 'Modernización de puentes grúa y pruebas de carga',
      notas: '',
      fuentes: [],
      encargados: {
        mantenimiento: { nombre: '', telefono: '', correo: '', linkedin: '' },
        operaciones: { nombre: '', telefono: '', correo: '', linkedin: '' },
        seguridad: { nombre: '', telefono: '', correo: '', linkedin: '' }
      },
      contactsFetchedAt: null
    }
  ]
};
