/* Provintec Prospect Finder — Services
 * Motores de búsqueda, extractor IA y exportación/importación Excel. Depende de: Config, Store, XLSX.
 */
'use strict';

/**
 * 3. CAPA: SERVICES (Búsqueda Real Multi-Motor + Extractor IA sin alucinaciones + Exportación)
 */
const Services = {
  SearchEngine: {
    safeUrl(url) {
      if (!url || typeof url !== 'string') return '';
      const trimmed = url.trim();
      return /^https?:\/\//i.test(trimmed) ? trimmed : '';
    },

    extractEmails(text) {
      if (!text) return [];
      const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
      const blacklist = [
        'sentry', 'wixpress', 'example.com', 'domain.com', 'email.com', '.png', '.jpg', '.jpeg', '.gif', '.svg',
        '.webp', 'schema.org', 'noreply', 'no-reply', 'donotreply', 'tudominio', 'yourdomain', 'correo.com',
        'sudominio', '@2x', 'jina.ai', 'godaddy', 'wordpress', 'cloudflare'
      ];
      return [...new Set(
        matches
          .map(m => m.toLowerCase())
          .filter(m => !blacklist.some(b => m.includes(b)))
      )];
    },

    extractCRPhones(text) {
      if (!text) return [];
      // Teléfonos de 8 dígitos que no formen parte de una cifra más larga (IDs, montos, URLs).
      const matches = text.match(/(?<![\d/=#-])(?:\(?\+?506\)?[\s.-]?)?[245678]\d{3}[\s.-]?\d{4}(?![\d/])/g) || [];
      const seen = new Set();
      return matches
        .map(m => m.trim())
        .filter(m => {
          const digits = m.replace(/\D/g, '').slice(-8);
          if (seen.has(digits) || /^(\d)\1{7}$/.test(digits)) return false;
          seen.add(digits);
          return true;
        });
    },

    parseLinkedInPerson(result) {
      if (!result?.url || !result.url.includes('linkedin.com/in/')) return null;
      // Título típico de Google en LinkedIn: "Juan Pérez - Gerente de Mantenimiento - FIFCO | LinkedIn"
      const rawTitle = (result.title || '').replace(/\s*\|\s*LinkedIn.*$/i, '').trim();
      const parts = rawTitle.split(/\s+[-–—]\s+/);
      const candidateName = (parts[0] || '').trim();
      if (!candidateName || candidateName.length < 4 || candidateName.length > 55) return null;
      if (/linkedin|profiles|jobs|empleo/i.test(candidateName)) return null;
      return {
        nombre: candidateName,
        titulo: parts.slice(1).join(' - '),
        linkedin: this.safeUrl(result.url),
        snippet: result.snippet || ''
      };
    },

    async serperPlaces(query) {
      const key = Store.aiSettings.serperApiKey?.trim();
      if (!key) throw new Error('NO_SERPER_KEY');
      const res = await fetch('https://google.serper.dev/places', {
        method: 'POST',
        headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query, gl: 'cr', hl: 'es', num: 20 })
      });
      if (!res.ok) {
        throw new Error(`Serper Places HTTP ${res.status}. Verifica tu Serper API Key.`);
      }
      const data = await res.json();
      return (data.places || []).map(p => ({
        title: p.title || '',
        address: p.address || '',
        phone: p.phoneNumber || '',
        website: this.safeUrl(p.website || ''),
        category: p.category || '',
        mapsUrl: p.cid ? `https://maps.google.com/?cid=${p.cid}` : ''
      }));
    },

    async serperSearch(query, num = 8) {
      const key = Store.aiSettings.serperApiKey?.trim();
      if (!key) throw new Error('NO_SERPER_KEY');
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query, gl: 'cr', hl: 'es', num })
      });
      if (!res.ok) {
        throw new Error(`Serper Search HTTP ${res.status}. Verifica tu Serper API Key.`);
      }
      const data = await res.json();
      return (data.organic || []).map(r => ({
        title: r.title || '',
        url: this.safeUrl(r.link || ''),
        snippet: r.snippet || ''
      }));
    },

    async tavilySearch(query, maxResults = 8, options = {}) {
      const key = Store.aiSettings.tavilyApiKey?.trim();
      const includeDomains = [...new Set([
        ...(options.includeDomains || []),
        ...[...query.matchAll(/\bsite:([a-z0-9.-]+)(?:\/[^\s]*)?/gi)].map(match => match[1])
      ])];
      const excludeDomains = options.excludeDomains || [];
      const tavilyQuery = query
        .replace(/\bsite:\S+\s*/gi, '')
        .replace(/(^|\s)-\S+/g, ' ')
        .replace(/[()"]/g, '')
        .replace(/\s+OR\s+/gi, ', ')
        .replace(/\s+/g, ' ')
        .trim();
      const headers = { 'Content-Type': 'application/json' };
      if (key) {
        headers['Authorization'] = `Bearer ${key}`;
      } else {
        headers['X-Tavily-Access-Mode'] = 'keyless';
      }

      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          query: tavilyQuery,
          ...(includeDomains.length ? { include_domains: includeDomains } : {}),
          ...(excludeDomains.length ? { exclude_domains: excludeDomains } : {}),
          max_results: maxResults,
          search_depth: 'basic'
        })
      });

      if (!res.ok) {
        if (res.status === 429) {
          throw new Error('Tavily rechazó la solicitud por límite de uso. Verifica los créditos y el estado de tu API Key en Tavily.');
        }
        if (res.status === 401 || res.status === 403) {
          throw new Error(`Tavily Search HTTP ${res.status}. Verifica que la API Key sea válida y esté activa.`);
        }
        throw new Error(`Tavily Search HTTP ${res.status}.`);
      }

      const data = await res.json();
      return (data.results || []).map(r => ({
        title: r.title || '',
        url: this.safeUrl(r.url || ''),
        snippet: r.content || ''
      }));
    },

    async fetchWebpageText(url) {
      const clean = this.safeUrl(url);
      if (!clean) return '';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      try {
        const res = await fetch(`https://r.jina.ai/${clean}`, { signal: controller.signal });
        if (!res.ok) return '';
        const txt = await res.text();
        return txt.slice(0, 12000);
      } catch {
        return '';
      } finally {
        clearTimeout(timer);
      }
    },

    async webSearch(query, num = 8) {
      const tavilyQuery = query
        .replace(/\bsite:\S+\s*/gi, '')
        .replace(/[()"]/g, '')
        .replace(/\s+OR\s+/gi, ', ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!Store.aiSettings.serperApiKey?.trim()) {
        const results = await this.tavilySearch(tavilyQuery, num);
        results.searchProvider = 'Tavily';
        return results;
      }

      try {
        const results = await this.serperSearch(query, num);
        results.searchProvider = 'Serper';
        return results;
      } catch (serperError) {
        try {
          const results = await this.tavilySearch(tavilyQuery, num);
          results.searchProvider = 'Tavily';
          results.searchWarning = `Serper no disponible (${serperError.message || String(serperError)}); se usó Tavily.`;
          return results;
        } catch (tavilyError) {
          throw new Error(
            `No se pudo consultar Serper (${serperError.message || String(serperError)}) ni Tavily (${tavilyError.message || String(tavilyError)}).`
          );
        }
      }
    },

    inferLocationFromAddress(address, fallbackProvince, fallbackCanton) {
      const addr = (address || '').toLowerCase();
      let detectedProv = fallbackProvince !== 'Todas' ? fallbackProvince : '';
      let detectedCanton = fallbackCanton !== 'Todos' ? fallbackCanton : '';

      for (const [prov, cantons] of Object.entries(Config.PROVINCES_CANTONS)) {
        if (!detectedProv && addr.includes(prov.toLowerCase())) {
          detectedProv = prov;
        }
        for (const c of cantons) {
          if (addr.includes(c.toLowerCase())) {
            detectedCanton = c;
            if (!detectedProv) detectedProv = prov;
            break;
          }
        }
      }
      return {
        provincia: detectedProv || 'San José',
        canton: detectedCanton || ''
      };
    }
  },

  AIService: {
    buildGoogleRoleUrl(empresa, roleDef) {
      const q = `(${ContactFinder.searchTermsFor(roleDef)}) "${ContactFinder.displayName(empresa)}" Costa Rica -empleo -vacante`;
      return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    },

    buildLinkedInRoleUrl(empresa, roleDef) {
      const q = `site:linkedin.com/in/ (${ContactFinder.searchTermsFor(roleDef)}) "${ContactFinder.displayName(empresa)}" Costa Rica`;
      return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    },

    _extractJson(rawText, expectArray = true) {
      if (!rawText) throw new Error('La respuesta llegó vacía.');
      const cleaned = rawText
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .trim();

      try {
        const parsed = JSON.parse(cleaned);
        if (expectArray && Array.isArray(parsed)) return parsed;
        if (!expectArray && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch {
        const openChar = expectArray ? '[' : '{';
        const closeChar = expectArray ? ']' : '}';
        const start = cleaned.indexOf(openChar);
        const end = cleaned.lastIndexOf(closeChar);
        if (start !== -1 && end > start) {
          return JSON.parse(cleaned.slice(start, end + 1));
        }
      }
      throw new Error('No se pudo interpretar el JSON estructurado.');
    },

    async discoverModels(apiKey) {
      if (!apiKey) throw new Error('Ingresa una API Key de Google AI Studio primero.');
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Gemini API Key inválida o sin permisos (HTTP ${res.status}).`);
      }
      const data = await res.json();
      const allModels = (data.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map(m => m.name.replace(/^models\//, ''));

      if (!allModels.length) {
        throw new Error('Tu API Key no tiene modelos compatibles.');
      }

      const preferredOrder = [
        'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-4-neon',
        'gemini-helium',
        'gemini-3.6-flash',
        'gemini-3-flash',
        'gemini-2.5-flash',
        'gemini-2.0-flash'
      ];
      allModels.sort((a, b) => {
        const ia = preferredOrder.findIndex(p => a.startsWith(p));
        const ib = preferredOrder.findIndex(p => b.startsWith(p));
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b);
      });

      Store.aiSettings.availableModels = allModels;
      if (!allModels.includes(Store.aiSettings.model)) {
        Store.aiSettings.model = allModels[0];
      }
      Store.saveAll();
      return allModels;
    },

    async _callGeminiOnce(prompt, { apiKey, model, useSearch = false, timeoutMs = 26000 }) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1 }
      };

      if (useSearch) {
        payload.tools = [{ google_search: {} }];
      } else {
        payload.generationConfig.responseMimeType = 'application/json';
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        if (!res.ok) {
          const err = new Error(`Error en ${model} (HTTP ${res.status}).`);
          err.status = res.status;
          throw err;
        }

        const data = await res.json();
        // Leer TODOS los parts que no sean pensamiento interno (bug fix Gemini 2.5)
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const text = parts
          .filter(p => !p.thought && typeof p.text === 'string')
          .map(p => p.text)
          .join('\n')
          .trim();

        const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = chunks
          .map(ch => ({ title: ch?.web?.title || 'Fuente Google', url: Services.SearchEngine.safeUrl(ch?.web?.uri || '') }))
          .filter(s => s.url);

        if (!text) throw new Error('Gemini no devolvió contenido.');
        return { text, sources };
      } finally {
        clearTimeout(timer);
      }
    },

    async _callGeminiWithFallback(prompt, { apiKey, model, useSearch = false }) {
      let candidates = [
        model,
        ...(Store.aiSettings.availableModels || []).filter(candidate => candidate !== model)
      ].filter(Boolean).slice(0, 3);
      const attempted = new Set();
      let refreshed = false;
      let lastErr = null;
      for (let attempt = 0; attempt < 6; attempt++) {
        const candidate = candidates.find(name => !attempted.has(name));
        if (!candidate) break;
        attempted.add(candidate);
        try {
          const result = await this._callGeminiOnce(prompt, { apiKey, model: candidate, useSearch });
          if (candidate !== Store.aiSettings.model && Store.aiSettings.apiKey === apiKey) {
            Store.aiSettings.model = candidate;
            Store.saveAll();
          }
          return { ...result, model: candidate };
        } catch (err) {
          lastErr = err;
          if (err.status === 401 || err.status === 403) throw err;
          if (err.status === 404 && !refreshed) {
            refreshed = true;
            candidates = await this.discoverModels(apiKey);
          }
        }
      }
      throw lastErr || new Error('Gemini no respondió.');
    },

    async extractJSONWithGemini(prompt, strictGrounding = false) {
      const { apiKey } = Store.aiSettings;
      if (!apiKey) throw new Error('NO_API_KEY');

      if (!Array.isArray(Store.aiSettings.availableModels) || !Store.aiSettings.availableModels.length) {
        await this.discoverModels(apiKey);
      }

      // Mantiene el modelo configurado primero y no desactiva grounding al probar alternativas.
      return this._callGeminiWithFallback(prompt, {
        apiKey,
        model: Store.aiSettings.model,
        useSearch: strictGrounding
      });
    },

    async testConnections(settings) {
      const results = [];
      if (settings.serperApiKey) {
        await Services.SearchEngine.serperPlaces('FIFCO Costa Rica');
        results.push('Serper.dev (Google Maps + Search): OK');
      }
      if (settings.tavilyApiKey) {
        const r = await Services.SearchEngine.tavilySearch('Dos Pinos Costa Rica', 1);
        results.push(`Tavily Web Search: OK (${r.length} res)`);
      }
      if (settings.apiKey) {
        const models = await this.discoverModels(settings.apiKey);
        const geminiResult = await this._callGeminiWithFallback('{"ok": true}', {
          apiKey: settings.apiKey,
          model: models[0],
          useSearch: false
        });
        results.push(`Gemini (${geminiResult.model}): OK`);
      }
      if (!results.length) {
        const r = await Services.SearchEngine.tavilySearch('zona franca Costa Rica', 2);
        results.push(`Tavily sin clave: OK (${r.length} resultados reales)`);
      }
      return results;
    },

    /**
     * PASO 1: Descubre empresas reales en Costa Rica.
     * Google Maps (Serper) → búsqueda web con exclusiones → guías de zonas francas.
     * Se descartan ofertas laborales, reclutadoras, noticias, redes sociales y directorios.
     */
    async discoverCompanies({ province, canton, subsector, keyword = '' }) {
      const se = Services.SearchEngine;
      const locParts = [
        canton !== 'Todos' ? canton : '',
        province !== 'Todas' ? province : '',
        'Costa Rica'
      ].filter(Boolean).join(', ');

      const termCandidates = (keyword.trim()
        ? [keyword.trim()]
        : (subsector !== 'Todos'
            ? (Config.SUBSECTOR_SEARCH_TERMS[subsector] || [subsector])
            : ['planta de manufactura', 'centro de distribucion bodega', 'planta procesadora de alimentos'])
      ).slice(0, 3);
      const includeFreeZoneGuides = subsector === 'Todos' ||
        Config.FREE_ZONE_SUBSECTORS.includes(subsector) ||
        /\b(zonas?\s+francas?|free\s+zones?)\b/i.test(keyword);

      // Exclusiones de Google: cortas para no pasar el límite de 32 palabras.
      const NEG = '-empleo -empleos -vacante -vacantes -"oferta laboral" -"bolsa de trabajo" -site:computrabajo.com -site:indeed.com -site:elempleo.com -site:linkedin.com';
      const stats = { added: 0, skipped: 0, filtered: 0 };
      const filteredReasons = {};
      const reject = reason => {
        stats.filtered++;
        filteredReasons[reason] = (filteredReasons[reason] || 0) + 1;
      };
      const engines = new Set();
      const searchErrors = [];
      let placesError = null;

      const save = (record, { needsLocationCheck = false } = {}) => {
        const name = String(record.empresa || '').trim();
        if (Filters.isBadCompanyName(name)) return reject('nombre no válido');
        if (Store.isCompanyBlocked({ empresa: name, web: record.web, url: record.fuentes?.[0]?.url })) return reject('descartada antes');
        if (needsLocationCheck && Filters.costaRicaSignal(`${record.direccion} ${record._evidence || ''}`) < 0) return reject('fuera de Costa Rica');
        delete record._evidence;
        const ok = Store.addCompany({
          estado: 'Nuevo',
          asesor: '',
          productoInteres: Config.PRODUCTS_SERVICES_LABEL,
          ...record,
          empresa: name
        });
        if (ok) stats.added++; else stats.skipped++;
      };

      // 1) Google Maps vía Serper: fuente más limpia (empresas con dirección física).
      if (Store.aiSettings.serperApiKey?.trim()) {
        try {
          for (const term of termCandidates) {
            const places = await se.serperPlaces(`${term} ${locParts}`);
            if (places.length) engines.add('Google Maps (Serper)');
            for (const p of places) {
              if (!p.title) continue;
              if (Filters.isExcludedMapCategory(p.category)) { reject('categoría no objetivo'); continue; }
              if (Filters.isJobPosting({ title: p.title, url: p.website, snippet: '' })) { reject('oferta laboral'); continue; }
              const loc = se.inferLocationFromAddress(p.address, province, canton);
              save({
                empresa: p.title,
                provincia: loc.provincia,
                canton: loc.canton,
                subsector: subsector !== 'Todos' ? subsector : (p.category || Config.SUBSECTORS[0]),
                telefono: p.phone || '',
                correo: '',
                web: Filters.isNewsOrSocial(p.website) ? '' : (p.website || ''),
                direccion: p.address || '',
                notas: p.category ? `Categoría Google Maps: ${p.category}` : '',
                fuentes: p.mapsUrl ? [{ title: 'Google Maps', url: p.mapsUrl }] : []
              });
            }
          }
        } catch (err) {
          placesError = err;
        }
      }

      // 2) Búsqueda web (empresas que no están en Maps) + guías de zonas francas.
      const webQueries = [
        // Si Maps ya trajo empresas, la web genérica sólo añadiría ruido y consumo de créditos.
        ...(stats.added || stats.skipped ? [] : termCandidates.slice(0, 2).map(term => ({ q: `${term} empresa ${locParts} ${NEG}`, directory: false }))),
        ...(includeFreeZoneGuides
          ? Config.FREE_ZONE_GUIDE_SEARCHES.map(q => ({ q: `${q} ${locParts}`, directory: true }))
          : [])
      ];
      const webResults = [];
      const seenUrls = new Set();
      for (const { q, directory } of webQueries) {
        let results = [];
        try {
          if (Store.aiSettings.serperApiKey?.trim()) {
            results = await se.serperSearch(q, 10);
            engines.add('Google Search (Serper)');
          } else {
            results = await se.tavilySearch(q, 10, { excludeDomains: [...Config.NOISE_FILTERS.JOB_DOMAINS.slice(0, 15), 'linkedin.com', 'facebook.com'] });
            engines.add('Web Search (Tavily)');
          }
        } catch (err) {
          searchErrors.push(err.message);
          if (Store.aiSettings.serperApiKey?.trim()) {
            try {
              results = await se.tavilySearch(q, 10, { excludeDomains: Config.NOISE_FILTERS.JOB_DOMAINS.slice(0, 15) });
              engines.add('Web Search (Tavily)');
            } catch (err2) {
              searchErrors.push(`Tavily: ${err2.message}`);
            }
          }
        }
        for (const r of results) {
          if (!r.url || seenUrls.has(r.url)) continue;
          seenUrls.add(r.url);
          const reason = Filters.companyNoiseReason(r, { allowDirectories: directory });
          if (reason) { reject(reason); continue; }
          webResults.push({ ...r, directory });
        }
      }

      if (!engines.size && !stats.added) {
        const mapError = placesError ? `Google Maps: ${placesError.message}. ` : '';
        if (searchErrors.length) throw new Error(`${mapError}No se pudieron consultar las fuentes web: ${[...new Set(searchErrors)].join(' | ')}`);
        throw new Error('No se encontraron resultados web reales para esta zona/subsector.');
      }

      if (webResults.length && Store.aiSettings.apiKey?.trim()) {
        // Extracción con IA, anclada a la evidencia y verificada después.
        const context = webResults.map((r, i) => `[${i + 1}] ${r.title} (${r.url})\n${r.snippet}`).join('\n\n');
        const prompt = `Estos son resultados reales de búsqueda web sobre empresas en ${locParts}:
---
${context}
---
Extrae las EMPRESAS (empleadores con operación física: planta, manufactura, producción, bodega, centro de distribución, logística o manejo de carga) que podrían requerir ${Config.PRODUCTS_SERVICES_LABEL}.
EXCLUYE SIEMPRE: ofertas de empleo o vacantes (aunque mencionen una empresa), agencias de reclutamiento o staffing, portales de noticias, directorios, cámaras, portales gubernamentales, tiendas al detalle y restaurantes. Los directorios (AZOFRAS, PROCOMER) sirven sólo para identificar empresas listadas en ellos.
Devuelve ÚNICAMENTE un arreglo JSON con objetos: { "empresa", "provincia", "canton", "subsector", "telefono", "correo", "web", "direccion", "fuente" } donde "fuente" es el número [n] del resultado que la menciona.
Regla estricta: copia el nombre como aparece; si un dato no aparece en el resultado, deja "".`;
        try {
          const { text } = await this.extractJSONWithGemini(prompt, false);
          const items = this._extractJson(text, true);
          for (const item of items) {
            if (!item?.empresa) continue;
            const src = webResults[Number(item.fuente) - 1];
            const evidence = src ? `${src.title} ${src.snippet} ${src.url}` : context;
            // Anti-alucinación: el nombre debe aparecer en la evidencia citada.
            if (Filters.companyMatchLevel(evidence, Filters.companyProfile(item.empresa)) < 2) { reject('sin evidencia'); continue; }
            const web = se.safeUrl(item.web || '');
            const phone = String(item.telefono || '').replace(/\D/g, '');
            const loc = se.inferLocationFromAddress(item.direccion || '', province, canton);
            save({
              empresa: String(item.empresa),
              provincia: item.provincia || loc.provincia,
              canton: item.canton || loc.canton,
              subsector: subsector !== 'Todos' ? subsector : (item.subsector || Config.SUBSECTORS[0]),
              telefono: phone.length >= 8 && evidence.replace(/\D/g, '').includes(phone) ? String(item.telefono) : '',
              correo: item.correo && evidence.toLowerCase().includes(String(item.correo).toLowerCase()) ? String(item.correo).toLowerCase() : '',
              web: web && !Filters.isJobSite(web) && !Filters.isNewsOrSocial(web) && evidence.includes(Filters.hostOf(web)) ? web : '',
              direccion: item.direccion || '',
              notas: 'Extraída de búsqueda web real',
              fuentes: src ? [{ title: src.title, url: src.url }] : [],
              _evidence: evidence
            }, { needsLocationCheck: true });
          }
        } catch (err) {
          searchErrors.push(`Extractor IA: ${err.message}`);
        }
      } else {
        // Sin IA: sólo sitios propios de empresas (no directorios), nombre tomado del título.
        for (const r of webResults) {
          if (r.directory) continue;
          const name = Filters.companyNameFromTitle(r.title, r.url);
          if (!name) { reject('nombre no válido'); continue; }
          save({
            empresa: name,
            provincia: province !== 'Todas' ? province : 'San José',
            canton: canton !== 'Todos' ? canton : '',
            subsector: subsector !== 'Todos' ? subsector : Config.SUBSECTORS[0],
            telefono: se.extractCRPhones(r.snippet)[0] || '',
            correo: se.extractEmails(r.snippet)[0] || '',
            web: r.url,
            direccion: '',
            notas: 'Extraída de búsqueda web real',
            fuentes: [{ title: r.title, url: r.url }],
            _evidence: `${r.title} ${r.snippet}`
          }, { needsLocationCheck: true });
        }
      }

      const warnings = [];
      if (placesError) warnings.push(`Google Maps: ${placesError.message}`);
      if (searchErrors.length) warnings.push(...new Set(searchErrors));
      const filteredSummary = Object.entries(filteredReasons).map(([k, v]) => `${v} ${k}`).join(', ');
      return {
        added: stats.added,
        skipped: stats.skipped,
        filtered: stats.filtered,
        filteredSummary,
        engineUsed: [...engines].join(' + '),
        searchWarning: warnings.join(' | ')
      };
    },

    async searchCompany({ companyName, province, canton, subsector }) {
      const cleanName = companyName.trim();
      const normalizedQuery = cleanName
        .replace(/\([^)]*\)/g, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
      if (!normalizedQuery) {
        throw new Error('Escribe un nombre de empresa válido.');
      }
      const location = [
        canton !== 'Todos' ? canton : '',
        province !== 'Todas' ? province : '',
        'Costa Rica'
      ].filter(Boolean).join(', ');
      const matchesCompany = title => {
        const normalizedTitle = String(title || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
        return normalizedTitle &&
          (normalizedTitle.includes(normalizedQuery) || normalizedQuery.includes(normalizedTitle));
      };

      let result = null;
      let engineUsed = '';
      const searchErrors = [];
      let successfulSearches = 0;
      const searchForMatch = async (engine, search) => {
        try {
          const results = await search();
          successfulSearches++;
          const match = results.find(item =>
            matchesCompany(item.title) &&
            !Store.isCompanyBlocked({ empresa: item.title, web: item.website || '', url: item.url || '' }) &&
            !Filters.isJobPosting({ title: item.title, snippet: item.snippet || '', url: item.url || item.website || '' }) &&
            !Filters.isNewsOrSocial(item.url || '')
          );
          if (match) {
            result = match;
            engineUsed = engine;
          }
        } catch (err) {
          searchErrors.push(`${engine}: ${err.message}`);
        }
      };

      if (Store.aiSettings.serperApiKey?.trim()) {
        await searchForMatch(
          'Google Maps (Serper)',
          () => Services.SearchEngine.serperPlaces(`"${cleanName}" ${location}`)
        );
        if (!result) {
          await searchForMatch(
            'Google Search (Serper)',
            () => Services.SearchEngine.serperSearch(`"${cleanName}" ${location} empresa teléfono`, 10)
          );
        }
      }

      if (!result) {
        await searchForMatch(
          'Web Search (Tavily)',
          () => Services.SearchEngine.tavilySearch(`"${cleanName}" ${location} empresa teléfono`, 10)
        );
      }

      if (!result) {
        if (Store.isCompanyBlocked({ empresa: cleanName })) {
          throw new Error(`"${cleanName}" está en la lista de descartados. Restáurala desde "Descartados" si quieres volver a buscarla.`);
        }
        if (searchErrors.length && successfulSearches === 0) {
          throw new Error(`No se pudo completar la búsqueda de "${cleanName}". ${searchErrors.join(' | ')}`);
        }
        throw new Error(`No se encontró una coincidencia para "${cleanName}" en ${location}.`);
      }

      const address = result.address || result.snippet || '';
      const loc = Services.SearchEngine.inferLocationFromAddress(address, province, canton);
      const phones = Services.SearchEngine.extractCRPhones(result.snippet || '');
      const emails = Services.SearchEngine.extractEmails(result.snippet || '');
      const company = Store.addCompany({
        empresa: result.title.trim(),
        provincia: loc.provincia,
        canton: loc.canton,
        subsector: subsector !== 'Todos' ? subsector : (result.category || Config.SUBSECTORS[0]),
        telefono: result.phone || phones[0] || '',
        correo: emails[0] || '',
        web: Services.SearchEngine.safeUrl(result.website || result.url || ''),
        direccion: result.address || '',
        estado: 'Nuevo',
        asesor: '',
        productoInteres: Config.PRODUCTS_SERVICES_LABEL,
        notas: result.category ? `Categoría Google Maps: ${result.category}` : 'Encontrada mediante búsqueda por empresa.',
        fuentes: result.mapsUrl
          ? [{ title: 'Google Maps', url: result.mapsUrl }]
          : [{ title: result.title, url: result.url }].filter(source => source.url)
      });

      return { added: !!company, companyName: result.title, engineUsed };
    },

    /**
     * PASO 2: Busca decisores y encargados (ver js/contact-finder.js).
     */
    async findContactsForCompany(company) {
      return ContactFinder.find(company);
    }
  },

  ExportService: {
    _buildRows() {
      const companies = Store.getSortedFiltered();
      const visibleFields = Store.schema.filter(f => f.visible);

      return companies.map(c => {
        const row = {};
        visibleFields.forEach(f => {
          row[f.label] = c[f.key] ?? '';
        });
        row['Dirección'] = c.direccion || '';

        Config.ROLE_DEFINITIONS.forEach(role => {
          const e = c.encargados?.[role.key] || {};
          const L = role.shortLabel;
          row[`${L} - Nombre`] = e.nombre || '';
          row[`${L} - Cargo`] = e.cargo || '';
          row[`${L} - Teléfono`] = e.telefono || '';
          row[`${L} - Correo`] = e.correo || '';
          row[`${L} - LinkedIn`] = e.linkedin || Services.AIService.buildLinkedInRoleUrl(c.empresa, role);
          row[`${L} - Perfil`] = e.perfil || '';
          row[`${L} - Confianza`] = e.origen === 'manual' ? 'manual' : (e.confianza || '');
          row[`${L} - No contactar`] = e.noContactar ? 'Sí' : '';
        });

        const last = Messaging.activitiesFor(c)[0];
        row['Último contacto'] = last ? `${Messaging.formatDate(last.fecha)} · ${Messaging.channel(last.canal).label} · ${last.contacto || ''}`.trim() : '';
        row['Contactos registrados'] = (c.actividades || []).length;

        return row;
      });
    },

    exportExcel() {
      const rows = this._buildRows();
      if (!rows.length) {
        UI.toast('No hay empresas para exportar.', 'error');
        return;
      }
      const ws = XLSX.utils.json_to_sheet(rows);
      const headers = Object.keys(rows[0]);
      ws['!cols'] = headers.map(h => {
        const maxLen = Math.max(h.length, ...rows.map(r => String(r[h] ?? '').length));
        return { wch: Math.min(Math.max(maxLen + 2, 16), 44) };
      });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Prospectos Provintec');
      XLSX.writeFile(wb, `Provintec_Prospectos_${new Date().toISOString().slice(0, 10)}.xlsx`);
      UI.toast(`Excel descargado con ${rows.length} empresas.`, 'success');
    },

    exportCSV() {
      const rows = this._buildRows();
      if (!rows.length) {
        UI.toast('No hay empresas para exportar.', 'error');
        return;
      }
      const ws = XLSX.utils.json_to_sheet(rows);
      const csv = XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Provintec_Prospectos_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      UI.toast(`CSV descargado con ${rows.length} empresas.`, 'success');
    },

    importFile(event) {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = e => {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: 'array' });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

          if (!rows.length) {
            UI.toast('El archivo seleccionado está vacío.', 'error');
            return;
          }

          let added = 0;
          rows.forEach(r => {
            const empresa = r['Empresa'] || r['empresa'] || r['NOMBRE'] || '';
            if (!empresa) return;
            const rec = {
              direccion: String(r['Dirección'] || '').trim(),
              encargados: Object.fromEntries(Config.ROLE_DEFINITIONS.map(role => {
                const L = role.shortLabel;
                const get = field => String(r[`${L} - ${field}`] || '').trim();
                const nombre = get('Nombre');
                return [role.key, {
                  nombre,
                  cargo: get('Cargo'),
                  telefono: get('Teléfono'),
                  correo: get('Correo'),
                  // El Excel exporta un enlace de búsqueda cuando no hay perfil: no se importa como perfil.
                  linkedin: /linkedin\.com\/in\//i.test(get('LinkedIn')) ? Services.SearchEngine.safeUrl(get('LinkedIn')) : '',
                  perfil: Services.SearchEngine.safeUrl(get('Perfil')),
                  confianza: get('Confianza') === 'manual' ? '' : get('Confianza'),
                  origen: get('Confianza') === 'manual' ? 'manual' : (nombre ? 'auto' : ''),
                  noContactar: /^s[ií]/i.test(get('No contactar')) ? 'si' : ''
                }];
              }))
            };
            Store.schema.forEach(f => {
              rec[f.key] = String(r[f.label] ?? r[f.key] ?? '').trim();
            });
            if (!rec.empresa) rec.empresa = String(empresa).trim();
            if (!rec.estado) rec.estado = 'Nuevo';
            if (Store.addCompany(rec)) added++;
          });

          UI.renderAll();
          UI.toast(`Importación lista: ${added} nuevas empresas agregadas.`, 'success');
        } catch (err) {
          console.error(err);
          UI.toast('No se pudo leer el archivo.', 'error');
        } finally {
          event.target.value = '';
        }
      };
      reader.readAsArrayBuffer(file);
    }
  }
};
