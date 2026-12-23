/* Provintec Prospect Finder — Buscador de contactos (Paso 2)
 *
 * Estrategia:
 *  1. Un "pool" de perfiles de LinkedIn que mencionan la empresa en Costa Rica.
 *  2. Consultas por rol sólo para los roles que el pool no cubrió con buena confianza.
 *  3. Sitio web oficial (inicio + páginas de contacto/proveedores) para buzones
 *     departamentales (compras@, mantenimiento@...) y teléfonos.
 *  4. Cada persona se valida: nombre plausible, empresa en el titular/experiencia,
 *     cargo del rol, nivel jerárquico, Costa Rica, y no es estudiante/reclutador/ex-empleado.
 *  5. Gemini (opcional) sólo extrae personas del texto del sitio oficial; todo lo que
 *     devuelva se verifica contra la evidencia.
 *
 * Depende de: Config, Filters, Store, Services.SearchEngine, Services.AIService.
 */
'use strict';

const ContactFinder = {
  ROLE_FIELDS: ['nombre', 'cargo', 'telefono', 'correo', 'linkedin', 'perfil', 'confianza', 'origen', 'noContactar'],
  MIN_SCORE: 9,

  emptyContact() {
    return { nombre: '', cargo: '', telefono: '', correo: '', linkedin: '', perfil: '', confianza: '', origen: '', noContactar: '', candidatos: [] };
  },

  /** Cadena OR para búsquedas manuales en Google/LinkedIn. */
  searchTermsFor(role) {
    return role.queryTitles.map(t => `"${t}"`).join(' OR ');
  },

  /** Nombre de empresa apto para consultas: sin paréntesis, sufijos legales ni "- Planta X". */
  displayName(name) {
    let n = String(name || '').replace(/\([^)]*\)/g, ' ').split(/\s+[-–—|]\s+/)[0];
    const suffix = /[\s,]+(S\.?\s?A\.?|S\.?\s?R\.?\s?L\.?|Ltda\.?|Limitada|Sociedad An[oó]nima|Inc\.?|Corp\.?|LLC|R\.?\s?L\.?|de Costa Rica|Costa Rica|C\.?R\.?)\s*$/i;
    for (let i = 0; i < 4 && suffix.test(n); i++) n = n.replace(suffix, '');
    return n.replace(/\s+/g, ' ').trim() || String(name || '').trim();
  },

  // ---------------- Búsqueda ----------------

  /** Búsqueda unificada Serper → Tavily, restringida opcionalmente a un sitio. */
  async search({ q, tavilyQ, site = '', num = 10 }) {
    const se = Services.SearchEngine;
    const exclude = Config.NOISE_FILTERS.JOB_DOMAINS.slice(0, 12);
    if (Store.aiSettings.serperApiKey?.trim()) {
      try {
        const results = await se.serperSearch(`${site ? `site:${site} ` : ''}${q}`, num);
        return { results, provider: 'Serper', warning: '' };
      } catch (err) {
        const results = await se.tavilySearch(tavilyQ || q, num, {
          includeDomains: site ? [site.split('/')[0]] : [],
          excludeDomains: site ? [] : exclude
        });
        return { results, provider: 'Tavily', warning: `Serper no disponible (${err.message}); se usó Tavily.` };
      }
    }
    const results = await se.tavilySearch(tavilyQ || q, num, {
      includeDomains: site ? [site.split('/')[0]] : [],
      excludeDomains: site ? [] : exclude
    });
    return { results, provider: 'Tavily', warning: '' };
  },

  // ---------------- Análisis de perfiles ----------------

  _isPlausibleName(name, profile) {
    const candidate = String(name || '').replace(/\s+/g, ' ').trim();
    if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'.-]*(?:\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'.-]*){1,4}$/.test(candidate)) return false;
    if (candidate.length < 5 || candidate.length > 60) return false;
    const words = Filters.words(candidate).split(' ');
    const banned = new Set([
      ...Config.ROLE_DEFINITIONS.flatMap(r => r.titles.flatMap(t => Filters.words(t).split(' '))),
      ...Config.SENIORITY_LEVELS.flatMap(l => l.terms.flatMap(t => Filters.words(t).split(' '))),
      'costa', 'rica', 'linkedin', 'perfil', 'profile', 'empresa', 'company', 'grupo', 'group', 'zona', 'franca',
      'departamento', 'area', 'equipo', 'team', 'contacto', 'contact', 'oficina', 'planta', 'sede', 'servicio',
      'cliente', 'clientes', 'ventas', 'sales', 'jobs', 'empleo', 'universidad', 'university', 'ingenieria'
    ].filter(w => w.length > 2));
    if (words.some(w => banned.has(w))) return false;
    if (profile && Filters.companyMatchLevel(candidate, profile) >= 2) return false;
    return true;
  },

  /** Convierte un resultado de LinkedIn en { nombre, headline, experiencia, linkedin, texto }. */
  _parseLinkedIn(result) {
    const url = Services.SearchEngine.safeUrl(result.url);
    if (!/linkedin\.com\/in\//i.test(url)) return null;
    const rawTitle = String(result.title || '').replace(/\s*[|·-]?\s*LinkedIn.*$/i, '').trim();
    const parts = rawTitle.split(/\s+[-–—|]\s+/).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return null;
    const snippet = String(result.snippet || '');
    // Serper suele incluir "Experiencia: Empresa · Educación: ... · Ubicación: ..."
    const exp = (snippet.match(/(?:Experiencia|Experience)\s*:\s*([^·\n]+)/i) || [])[1] || '';
    const loc = (snippet.match(/(?:Ubicaci[oó]n|Location)\s*:\s*([^·\n]+)/i) || [])[1] || '';
    // Quita títulos académicos/profesionales: "Ing. Diego Araya, MBA" → "Diego Araya"
    const nombre = parts[0]
      .replace(/^(?:(?:ing|lic|licda|dr|dra|msc|mba|arq|bach|mag|ph\.?d)\.?\s+)+/i, '')
      .replace(/,?\s+(?:MBA|MSc|M\.Sc\.|PMP|CSP|PhD|Ing\.?|Lic\.?)(?:\s*,?\s*(?:MBA|MSc|PMP|CSP|PhD))*\.?$/i, '')
      .replace(/,.*$/, '')
      .trim();
    return {
      nombre,
      headline: parts.slice(1).join(' - '),
      experiencia: exp.trim(),
      ubicacion: loc.trim(),
      linkedin: url.split('?')[0],
      snippet
    };
  },

  _seniority(text) {
    for (const level of Config.SENIORITY_LEVELS) {
      if (Filters.firstPhrase(text, level.terms)) return level.score;
    }
    return 0;
  },

  /** Puntúa a una persona para un rol. Devuelve null si no califica. */
  _scorePerson(person, role, profile) {
    const headline = person.headline;
    const all = `${person.headline} ${person.experiencia} ${person.ubicacion} ${person.snippet}`;

    if (Filters.firstPhrase(`${headline} ${person.snippet.slice(0, 160)}`, Config.CONTACT_REJECT_TERMS)) return null;
    if (Filters.firstPhrase(all, role.exclude)) return null;

    // Empresa: en el titular/experiencia (actual) pesa más que en el snippet.
    const coHead = Math.max(
      Filters.companyMatchLevel(headline, profile),
      Filters.companyMatchLevel(person.experiencia, profile)
    );
    const coAny = coHead || Filters.companyMatchLevel(person.snippet, profile);
    if (!coAny) return null;
    // "Ex Gerente de X" / "Former ... at X" en el titular.
    if (/\b(ex|former|anteriormente|previously)\b/i.test(Filters.words(headline))) return null;

    // Rol
    const roleHead = Filters.firstPhrase(headline, role.titles);
    const roleSnippet = roleHead ? '' : Filters.firstPhrase(person.snippet.slice(0, 220), role.titles);
    if (!roleHead && !roleSnippet) return null;

    // País
    const cr = Filters.costaRicaSignal(`${person.ubicacion} ${all}`);
    if (cr < 0) return null;

    const seniority = this._seniority(roleHead ? headline : person.snippet.slice(0, 220));
    let score = 0;
    score += roleHead ? 6 : 2;
    score += coHead ? 5 : 2;
    score += coAny === 3 ? 1 : 0;
    score += seniority * 1.5;
    score += cr > 0 ? 2 : 0;

    return {
      score,
      confianza: score >= 17 ? 'alta' : score >= 13 ? 'media' : 'baja',
      cargo: (roleHead ? headline : roleSnippet).slice(0, 120)
    };
  },

  /** Extrae candidatos (persona+rol+puntaje) de una lista de resultados. */
  _collectCandidates(results, profile, roles, blocked = new Set()) {
    const out = [];
    for (const r of results) {
      if (Filters.isJobSite(r.url)) continue;
      const person = this._parseLinkedIn(r);
      if (!person || blocked.has(person.linkedin) || !this._isPlausibleName(person.nombre, profile)) continue;
      for (const role of roles) {
        const s = this._scorePerson(person, role, profile);
        if (s && s.score >= this.MIN_SCORE) {
          out.push({ roleKey: role.key, ...s, nombre: person.nombre, linkedin: person.linkedin, headlineHasRole: !!Filters.firstPhrase(person.headline, role.titles), fuente: r });
        }
      }
    }
    return out;
  },

  /**
   * Asignación: mejor candidato por rol. Una misma persona sólo ocupa un segundo
   * rol si su titular nombra explícitamente ambos cargos.
   */
  _assign(candidates) {
    const byRole = {};
    const usedBy = new Map();
    const dedup = new Map();
    for (const c of candidates) {
      const k = `${c.roleKey}|${c.linkedin}`;
      if (!dedup.has(k) || dedup.get(k).score < c.score) dedup.set(k, c);
    }
    const sorted = [...dedup.values()].sort((a, b) => b.score - a.score);
    for (const c of sorted) {
      if (byRole[c.roleKey]) continue;
      const prev = usedBy.get(c.linkedin);
      if (prev && !(prev.headlineHasRole && c.headlineHasRole)) continue;
      byRole[c.roleKey] = c;
      if (!prev) usedBy.set(c.linkedin, c);
    }
    const alternatives = {};
    for (const c of sorted) {
      if (byRole[c.roleKey]?.linkedin === c.linkedin) continue;
      (alternatives[c.roleKey] ||= []).length < 3 && alternatives[c.roleKey].push({
        nombre: c.nombre, cargo: c.cargo, linkedin: c.linkedin, confianza: c.confianza
      });
    }
    return { byRole, alternatives };
  },

  // ---------------- Sitio web oficial ----------------

  async _fetchSitePages(company, profile, warnings) {
    const se = Services.SearchEngine;
    const home = se.safeUrl(company.web);
    if (!home || !profile.host) return [];
    const urls = new Set([home]);
    try {
      const { results } = await this.search({
        q: '(contacto OR contáctenos OR nosotros OR equipo OR proveedores OR compras)',
        tavilyQ: `${this.displayName(company.empresa)} contacto proveedores compras`,
        site: profile.host,
        num: 6
      });
      results
        .filter(r => Filters.hostOf(r.url).endsWith(profile.host) && !Filters.isJobSite(r.url))
        .sort((a, b) => (/proveedor|compras/i.test(b.url) ? 1 : 0) - (/proveedor|compras/i.test(a.url) ? 1 : 0))
        .slice(0, 2)
        .forEach(r => urls.add(r.url));
    } catch (err) {
      warnings.push(`Páginas del sitio: ${err.message}`);
    }
    const pages = await Promise.all([...urls].map(async url => ({ url, text: await se.fetchWebpageText(url) })));
    return pages.filter(p => p.text);
  },

  _roleForEmail(email) {
    const local = email.split('@')[0].toLowerCase();
    return Config.ROLE_DEFINITIONS.find(role =>
      role.emailPrefixes.some(p => local === p || local.startsWith(`${p}.`) || local.startsWith(`${p}_`) || local.startsWith(`${p}-`) || local.startsWith(p))
    ) || null;
  },

  /** Correos/teléfonos del sitio clasificados por rol (por buzón o por línea que nombra el cargo). */
  _siteContacts(pages, profile) {
    const se = Services.SearchEngine;
    const general = { emails: [], phones: [] };
    const byRole = {};
    const ownDomain = email => {
      const domain = email.split('@')[1] || '';
      return profile.host && (domain === profile.host || domain.endsWith(`.${profile.host}`) || (profile.domain && domain.includes(profile.domain)));
    };
    for (const page of pages) {
      const emails = se.extractEmails(page.text);
      // En el sitio oficial se aceptan los correos del dominio propio; si no hay ninguno, los demás.
      const accepted = emails.some(ownDomain) ? emails.filter(ownDomain) : emails;
      for (const email of accepted) {
        const role = this._roleForEmail(email);
        if (role) {
          (byRole[role.key] ||= { emails: [], phones: [], fuente: page.url }).emails.push(email);
        } else {
          general.emails.push(email);
        }
      }
      general.phones.push(...se.extractCRPhones(page.text));

      // Líneas que nombran un cargo: "Compras: 2222-3333 · compras@x.com"
      const lines = page.text.split(/\n+/);
      lines.forEach((line, i) => {
        if (line.length > 300) return;
        for (const role of Config.ROLE_DEFINITIONS) {
          if (!Filters.firstPhrase(line, role.titles) || Filters.firstPhrase(line, role.exclude)) continue;
          const window = [line, lines[i + 1] || ''].join(' ');
          const phones = se.extractCRPhones(window);
          const mails = se.extractEmails(window).filter(e => !emails.length || accepted.includes(e));
          if (phones.length || mails.length) {
            const bucket = (byRole[role.key] ||= { emails: [], phones: [], fuente: page.url });
            bucket.phones.push(...phones);
            bucket.emails.push(...mails);
          }
        }
      });
    }
    const uniq = a => [...new Set(a)];
    Object.values(byRole).forEach(b => { b.emails = uniq(b.emails); b.phones = uniq(b.phones); });
    return { general: { emails: uniq(general.emails), phones: uniq(general.phones) }, byRole };
  },

  /** Gemini (opcional): personas nombradas en el sitio oficial, verificadas contra el texto. */
  async _sitePeopleWithAI(company, pages, profile, warnings) {
    if (!Store.aiSettings.apiKey?.trim() || !pages.length) return {};
    const text = pages.map(p => `=== ${p.url} ===\n${p.text.slice(0, 4500)}`).join('\n\n').slice(0, 12000);
    const roleList = Config.ROLE_DEFINITIONS.map(r => `"${r.key}" (${r.label})`).join(', ');
    const prompt = `Este es el texto real del sitio web oficial de "${company.empresa}" (Costa Rica):
${text}

Identifica SOLO personas nombradas explícitamente en el texto con un cargo que corresponda a alguno de estos roles: ${roleList}.
Devuelve ÚNICAMENTE un objeto JSON cuyas claves sean los roles encontrados, con esta forma:
{ "<rol>": { "nombre": "", "cargo": "", "correo": "", "telefono": "" } }
REGLAS: copia el nombre y el cargo tal como aparecen; no inventes ni completes datos; si no hay nadie para un rol, omítelo. Si no hay ninguna persona, devuelve {}.`;
    try {
      const { text: raw } = await Services.AIService.extractJSONWithGemini(prompt, false);
      const parsed = Services.AIService._extractJson(raw, false);
      const evidence = Filters.words(text);
      const out = {};
      for (const role of Config.ROLE_DEFINITIONS) {
        const p = parsed?.[role.key];
        if (!p?.nombre) continue;
        const nombre = String(p.nombre).trim();
        const cargo = String(p.cargo || '').trim();
        if (!this._isPlausibleName(nombre, profile)) continue;
        if (!evidence.includes(Filters.words(nombre))) continue;
        if (!Filters.firstPhrase(cargo, role.titles) || Filters.firstPhrase(cargo, role.exclude)) continue;
        const correo = String(p.correo || '').trim().toLowerCase();
        const tel = String(p.telefono || '').replace(/\D/g, '');
        out[role.key] = {
          nombre,
          cargo,
          correo: correo && text.toLowerCase().includes(correo) ? correo : '',
          telefono: tel.length >= 8 && text.replace(/\D/g, '').includes(tel) ? String(p.telefono).trim() : '',
          fuente: pages[0].url
        };
      }
      return out;
    } catch (err) {
      warnings.push(`Extractor IA: ${err.message || String(err)}`);
      return {};
    }
  },

  // ---------------- Orquestación ----------------

  async find(company) {
    const se = Services.SearchEngine;
    const roles = Config.ROLE_DEFINITIONS;
    const display = this.displayName(company.empresa);
    const profile = Filters.companyProfile(company.empresa, company.web);
    const warnings = [];
    const sources = [];
    const blocked = Store.blockedProfilesFor(company.empresa);
    let okSearches = 0;
    let failedSearches = 0;

    const run = async params => {
      try {
        const r = await this.search(params);
        okSearches++;
        if (r.warning) warnings.push(r.warning);
        return r.results || [];
      } catch (err) {
        failedSearches++;
        warnings.push(err.message || String(err));
        return [];
      }
    };

    // 1) Pool de LinkedIn + sitio web + contacto general, en paralelo.
    const [pool, pages, generalResults] = await Promise.all([
      run({ q: `"${display}" "Costa Rica"`, tavilyQ: `${display} Costa Rica LinkedIn`, site: 'linkedin.com/in', num: 20 }),
      this._fetchSitePages(company, profile, warnings),
      run({
        q: `"${display}" Costa Rica (teléfono OR correo OR contacto) -empleo -empleos -vacante -vacantes`,
        tavilyQ: `${display} Costa Rica teléfono correo contacto`,
        num: 8
      })
    ]);

    let candidates = this._collectCandidates(pool, profile, roles, blocked);
    let { byRole } = this._assign(candidates);

    // 2) Consultas por rol sólo donde falta un candidato de confianza media/alta.
    const missing = roles.filter(role => !byRole[role.key] || byRole[role.key].confianza === 'baja');
    const roleResults = await Promise.all(missing.map(role => run({
      q: `"${display}" (${this.searchTermsFor(role)}) Costa Rica`,
      tavilyQ: `${display} ${role.queryTitles.slice(0, 3).join(' ')} Costa Rica`,
      site: 'linkedin.com/in',
      num: 10
    }).then(results => ({ role, results }))));
    roleResults.forEach(({ role, results }) => {
      candidates.push(...this._collectCandidates(results, profile, [role], blocked));
    });
    const assigned = this._assign(candidates);
    byRole = assigned.byRole;

    if (!okSearches && !pages.length) {
      throw new Error(`Fallaron las búsquedas de contactos para ${company.empresa}: ${[...new Set(warnings)].join(' | ')}`);
    }

    // 3) Sitio oficial: buzones por rol, teléfonos y personas (IA verificada).
    const site = this._siteContacts(pages, profile);
    const sitePeople = await this._sitePeopleWithAI(company, pages, profile, warnings);

    // 4) Contacto general desde resultados web que son claramente de la empresa.
    const ownGeneral = generalResults.filter(r =>
      !Filters.isJobPosting(r) &&
      (Filters.hostOf(r.url).endsWith(profile.host || '#') || Filters.companyMatchLevel(r.title, profile) === 3)
    );
    const genEmails = ownGeneral.flatMap(r => se.extractEmails(r.snippet))
      .filter(e => !profile.host || e.endsWith(profile.host) || (profile.domain && e.includes(profile.domain)));
    const genPhones = ownGeneral
      .filter(r => Filters.hostOf(r.url).endsWith(profile.host || '#'))
      .flatMap(r => se.extractCRPhones(r.snippet));

    // 5) Construir la ficha por rol.
    const contacts = {};
    for (const role of roles) {
      const li = byRole[role.key];
      const sp = sitePeople[role.key];
      const box = site.byRole[role.key];
      const c = this.emptyContact();
      if (li) {
        Object.assign(c, { nombre: li.nombre, cargo: li.cargo, linkedin: li.linkedin, confianza: li.confianza });
        sources.push({ title: `${role.shortLabel}: ${li.nombre}`, url: li.linkedin });
      } else if (sp) {
        Object.assign(c, { nombre: sp.nombre, cargo: sp.cargo, perfil: sp.fuente, confianza: 'alta' });
      }
      c.correo = (sp?.correo) || box?.emails[0] || '';
      c.telefono = (sp?.telefono) || box?.phones[0] || '';
      if (!c.nombre && (c.correo || c.telefono)) {
        c.cargo = `Buzón / línea de ${role.shortLabel}`;
        c.confianza = 'media';
      }
      if (box?.fuente && !c.perfil && !c.linkedin) c.perfil = box.fuente;
      c.origen = c.nombre || c.correo || c.telefono ? 'auto' : '';
      c.candidatos = assigned.alternatives[role.key] || [];
      contacts[role.key] = c;
    }
    pages.forEach(p => sources.push({ title: p.url === company.web ? 'Sitio Web Oficial' : `Sitio: ${p.url}`, url: p.url }));
    ownGeneral.slice(0, 3).forEach(r => sources.push({ title: r.title, url: r.url }));

    // 6) Fusionar con lo guardado: lo manual se respeta; lo automático se reemplaza si hay algo mejor.
    const merged = {};
    for (const role of roles) {
      const prev = { ...this.emptyContact(), ...(company.encargados?.[role.key] || {}) };
      const next = contacts[role.key];
      // Un contacto automático cuyo perfil fue descartado no se conserva.
      if (prev.origen !== 'manual' && prev.linkedin && blocked.has(prev.linkedin.split('?')[0])) {
        Object.assign(prev, this.emptyContact());
      }
      if (prev.origen === 'manual') {
        merged[role.key] = {
          ...prev,
          correo: prev.correo || next.correo,
          telefono: prev.telefono || next.telefono,
          candidatos: next.nombre && Filters.words(next.nombre) !== Filters.words(prev.nombre)
            ? [{ nombre: next.nombre, cargo: next.cargo, linkedin: next.linkedin, confianza: next.confianza }, ...next.candidatos].slice(0, 3)
            : next.candidatos
        };
      } else if (next.nombre || (!prev.nombre && (next.correo || next.telefono))) {
        merged[role.key] = next;
      } else if (prev.nombre || prev.correo || prev.telefono) {
        // Nada nuevo: se conserva lo anterior, marcado para revisión si no tenía nivel de confianza.
        merged[role.key] = { ...prev, confianza: prev.confianza || 'sin verificar', candidatos: next.candidatos };
      } else {
        merged[role.key] = next;
      }
      // La marca "No contactar" la pone el asesor y sobrevive a nuevas búsquedas.
      merged[role.key].noContactar = company.encargados?.[role.key]?.noContactar || '';
    }

    const pick = (...vals) => vals.find(v => v && String(v).trim()) || '';
    const uniqueSources = [];
    const seen = new Set();
    for (const s of [...sources, ...(company.fuentes || [])]) {
      const url = se.safeUrl(s.url);
      if (url && !seen.has(url) && !Filters.isJobSite(url)) {
        seen.add(url);
        uniqueSources.push({ title: s.title || url, url });
      }
    }

    Store.updateCompany(company.id, {
      correo: pick(company.correo, site.general.emails[0], genEmails[0]),
      telefono: pick(company.telefono, site.general.phones[0], genPhones[0]),
      encargados: merged,
      fuentes: uniqueSources.slice(0, 15),
      contactsFetchedAt: new Date().toLocaleString('es-CR')
    });

    if (failedSearches && okSearches) warnings.push(`${failedSearches} consulta(s) no respondieron.`);
    return {
      contactsFound: roles.filter(r => merged[r.key].nombre).length,
      decisoresFound: roles.filter(r => r.decisor && (merged[r.key].nombre || merged[r.key].correo)).length,
      sourceCount: uniqueSources.length,
      searchWarnings: [...new Set(warnings)]
    };
  }
};
