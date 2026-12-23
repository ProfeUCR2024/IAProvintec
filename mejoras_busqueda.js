/* Mejoras de búsqueda · Provintec Prospect Finder
 * Cargar DESPUÉS del <script> principal, justo antes de </body>. */
(() => {
  const BUSCAR_POR_CANTON = true; // más cobertura, pero gasta más créditos de Serper
  const SIN_CLASIFICAR = 'Sin clasificar';
  const SE = Services.SearchEngine;
  const AI = Services.AIService;
  const norm = v => AI._normalizeContactText(v);
  const has = (text, phrase) => !!phrase && ` ${text} `.includes(` ${phrase} `);
  const coreName = v => norm(String(v || '').replace(/\([^)]*\)/g, ''))
    .replace(/\b(sociedad anonima|s a|sa|srl|s r l|limitada|ltda|de costa rica|costa rica)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();

  // 1) Cantones completos de Alajuela
  Config.PROVINCES_CANTONS['Alajuela'].push('San Mateo', 'Sarchí', 'Upala', 'Los Chiles', 'Guatuso', 'Río Cuarto');
  Config.SUBSECTORS.push(SIN_CLASIFICAR);

  // 2) Ubicación: no adivina; si no la reconoce, la deja vacía
  const ALIAS = { 'ciudad quesada': 'San Carlos', 'guapiles': 'Pococí', 'el coyol': 'Alajuela', 'moin': 'Limón' };
  SE.inferLocationFromAddress = address => {
    const parts = String(address || '').split(',').map(p =>
      norm(p).replace(/\b(provincia de|province)\b|\d+/g, '').trim()).reverse();
    const provinces = Object.keys(Config.PROVINCES_CANTONS);
    let provincia = '';
    for (const part of parts) {
      provincia = provinces.find(p => norm(p) === part) || '';
      if (provincia) break;
    }
    const options = (provincia ? [provincia] : provinces)
      .flatMap(p => Config.PROVINCES_CANTONS[p].map(c => ({ p, c, key: norm(c) })))
      .concat(Object.entries(ALIAS).map(([key, c]) => ({
        key, c, p: provinces.find(p => Config.PROVINCES_CANTONS[p].includes(c))
      })).filter(o => !provincia || o.p === provincia));
    let found = null;
    for (const part of parts) {
      const hits = options.filter(o => has(part, o.key));
      found = hits.find(o => o.c !== o.p) || found || hits[0] || null;
      if (found && found.c !== found.p) break;
    }
    return { provincia: provincia || found?.p || '', canton: found?.c || '' };
  };

  // 3) Teléfonos: no recorta números largos (cédulas, URLs)
  SE.extractCRPhones = text => [...new Set(
    (String(text || '').match(/(?<![\d-])(?:\+?506[\s.-]?)?[245678]\d{3}[\s.-]?\d{4}(?![\d-])/g) || [])
      .map(m => m.trim()))];

  // 4) Contactos: exige el nombre completo de la empresa, no una sola palabra
  AI._contactCompanyMatches = (result, companyName) =>
    has(norm(`${result.title} ${result.snippet} ${result.url}`), coreName(companyName));

  // 5) Duplicados: ignora tildes, puntuación y "S.A."
  const originalAdd = Store.addCompany.bind(Store);
  Store.addCompany = record => {
    const key = coreName(record.empresa);
    if (key && Store.companies.some(c => coreName(c.empresa) === key)) return false;
    return originalAdd(record);
  };

  // 6) Subsector según nombre y categoría
  const RULES = [
    ['Centros de Distribución (CEDIS) y Logística', /cedis|distribu|logisti|bodega|almacen|warehouse|puerto|transporte/],
    ['Agroindustria', /agro|empacad|pina|banano|frut|finca|agricol/],
    ['Alimentos y Bebidas', /aliment|bebida|lacteo|carnic|food/],
    ['Farmacéutica y Química', /farma|quimic|laborator/],
    ['Construcción', /construc|concreto|cemento|ferreter/],
    ['Manufactura', /manufact|fabrica|industri|metal|plastic|medic|planta/]
  ];
  const classify = text => RULES.find(([, re]) => re.test(norm(text)))?.[0] || SIN_CLASIFICAR;

  // 7) Descubrimiento de empresas
  AI.discoverCompanies = async ({ province, canton, subsector, keyword = '' }) => {
    const terms = keyword.trim() ? [keyword.trim()]
      : subsector !== 'Todos' ? (Config.SUBSECTOR_SEARCH_TERMS[subsector] || [subsector])
      : ['planta industrial manufactura', 'centro de distribucion bodega', 'empacadora agroindustria'];
    const zones = canton !== 'Todos' ? [canton]
      : (BUSCAR_POR_CANTON && province !== 'Todas') ? Config.PROVINCES_CANTONS[province] : [''];
    const where = zone => [zone, province !== 'Todas' ? province : '', 'Costa Rica'].filter(Boolean).join(', ');
    const errors = new Set();
    let added = 0, skipped = 0, outside = 0;

    const save = data => {
      const loc = SE.inferLocationFromAddress(data.direccion);
      if ((province !== 'Todas' && loc.provincia && loc.provincia !== province) ||
          (canton !== 'Todos' && loc.canton && loc.canton !== canton)) { outside++; return; }
      const unconfirmed = !loc.provincia || !loc.canton;
      const ok = Store.addCompany({
        ...data,
        provincia: loc.provincia || (province !== 'Todas' ? province : ''),
        canton: loc.canton,
        subsector: subsector !== 'Todos' ? subsector : classify(`${data.empresa} ${data.categoria || ''}`),
        estado: 'Nuevo',
        productoInteres: Config.PRODUCTS_SERVICES_LABEL,
        notas: [data.categoria, unconfirmed ? 'Ubicación por confirmar' : ''].filter(Boolean).join(' · ')
      });
      ok ? added++ : skipped++;
    };

    const useMaps = !!Store.aiSettings.serperApiKey?.trim();
    if (useMaps) {
      for (const zone of zones) {
        for (const term of terms) {
          try {
            (await SE.serperPlaces(`${term} ${where(zone)}`)).forEach(p => p.title && save({
              empresa: p.title.trim(), direccion: p.address, telefono: p.phone, web: p.website,
              categoria: p.category, fuentes: p.mapsUrl ? [{ title: 'Google Maps', url: p.mapsUrl }] : []
            }));
          } catch (err) { errors.add(err.message); }
        }
      }
    }

    // Web + Gemini: cada empresa con su propia fuente y datos comprobados contra ella
    if (Store.aiSettings.apiKey?.trim()) {
      try {
        const place = where(canton !== 'Todos' ? canton : '');
        const results = [];
        for (const q of [`${terms[0]} empresas ${place}`, `empresas zona franca ${place}`]) {
          results.push(...await SE.webSearch(q, 8));
        }
        const context = results.map((r, i) => `[${i}] ${r.title} (${r.url})\n${r.snippet}`).join('\n\n');
        const { text } = await AI.extractJSONWithGemini(
          `Usando ÚNICAMENTE estos resultados, lista empresas con operación física en ${place} (no directorios, noticias ni portales).\n${context}\n\nDevuelve solo un arreglo JSON: [{"empresa":"","fuente":0,"direccion":"","telefono":"","web":""}]. "fuente" es el número del resultado. Deja "" lo que no aparezca.`);
        AI._extractJson(text, true).forEach(item => {
          const src = results[item?.fuente];
          if (!item?.empresa || !src) return;
          const raw = `${src.title} ${src.snippet} ${src.url}`;
          const evidence = norm(raw);
          if (!has(evidence, coreName(item.empresa))) return;
          const digits = v => String(v || '').replace(/\D/g, '');
          const phone = SE.extractCRPhones(raw).find(p => digits(p) === digits(item.telefono)) || '';
          save({
            empresa: String(item.empresa).trim(),
            direccion: has(evidence, norm(item.direccion)) ? item.direccion : '',
            telefono: phone,
            web: item.web && raw.includes(item.web) ? SE.safeUrl(item.web) : '',
            fuentes: [{ title: src.title, url: src.url }]
          });
        });
      } catch (err) { errors.add(err.message); }
    } else if (!useMaps) {
      throw new Error('Para buscar empresas configure una clave de Serper (Maps) o de Gemini.');
    }

    if (!added && !skipped && errors.size) throw new Error([...errors].join(' | '));
    return {
      added, skipped,
      engineUsed: useMaps ? 'Google Maps + Web' : 'Web + Gemini',
      searchWarning: [outside ? `${outside} resultados fuera de la zona descartados.` : '', ...errors].filter(Boolean).join(' ')
    };
  };
})();
