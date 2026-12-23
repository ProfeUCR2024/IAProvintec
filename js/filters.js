/* Provintec Prospect Finder — Filtros de calidad
 * Normalización de texto, detección de ruido (ofertas laborales, noticias, redes)
 * y coincidencia estricta de nombres de empresa. Depende de: Config.
 */
'use strict';

const Filters = {
  /** Minúsculas, sin tildes, sólo letras/números separados por un espacio. */
  norm(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9@.]+/g, ' ')
      .replace(/(?<![a-z0-9])\.|\.(?![a-z0-9])/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  },

  /** Igual que norm pero sin puntos ni arrobas: para buscar frases completas. */
  words(value) {
    return this.norm(value).replace(/[@.]/g, ' ').replace(/\s+/g, ' ').trim();
  },

  /** ¿El texto contiene la frase como palabras completas? */
  hasPhrase(text, phrase) {
    const t = ` ${this.words(text)} `;
    const p = this.words(phrase);
    return !!p && t.includes(` ${p} `);
  },

  /** Devuelve la primera frase de la lista contenida en el texto (o ''). */
  firstPhrase(text, phrases) {
    const t = ` ${this.words(text)} `;
    for (const phrase of phrases || []) {
      const p = this.words(phrase);
      if (p && t.includes(` ${p} `)) return phrase;
    }
    return '';
  },

  hostOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    } catch {
      return '';
    }
  },

  /** Base del dominio: "https://www.dospinos.com/contacto" → "dospinos". */
  domainBase(url) {
    const host = this.hostOf(url);
    if (!host) return '';
    const parts = host.split('.');
    const generic = new Set(['com', 'co', 'cr', 'net', 'org', 'ac', 'go', 'fi', 'ed', 'sa', 'info', 'biz']);
    while (parts.length > 1 && generic.has(parts[parts.length - 1])) parts.pop();
    return parts[parts.length - 1] || '';
  },

  _hostMatches(host, domains) {
    return domains.some(d => host === d || host.endsWith(`.${d}`));
  },

  // ---------------- Ruido ----------------

  isJobSite(url) {
    const host = this.hostOf(url);
    if (!host) return false;
    const F = Config.NOISE_FILTERS;
    if (this._hostMatches(host, F.JOB_DOMAINS)) return true;
    const lowerUrl = String(url).toLowerCase();
    return F.JOB_URL_PATTERNS.some(p => lowerUrl.includes(p));
  },

  isNewsOrSocial(url) {
    const host = this.hostOf(url);
    return !!host && this._hostMatches(host, Config.NOISE_FILTERS.NEWS_SOCIAL_DOMAINS);
  },

  /** ¿El resultado (título/snippet/url) es una oferta laboral o publicación de empleo? */
  isJobPosting(result) {
    if (!result) return false;
    const F = Config.NOISE_FILTERS;
    if (result.url && this.isJobSite(result.url)) return true;
    if (this.firstPhrase(result.title, F.JOB_TITLE_TERMS)) return true;
    return !!this.firstPhrase(result.snippet, F.JOB_SNIPPET_TERMS);
  },

  /**
   * Motivo por el que un resultado web NO sirve como empresa prospecto ('' si sirve).
   * allowDirectories: los directorios (AZOFRAS, PROCOMER) se aceptan como evidencia, no como empresa.
   */
  companyNoiseReason(result, { allowDirectories = false } = {}) {
    if (!result) return 'vacío';
    if (this.isJobPosting(result)) return 'oferta laboral';
    if (result.url && this.isNewsOrSocial(result.url)) return 'noticia o red social';
    if (!allowDirectories && this.firstPhrase(result.title, Config.NOISE_FILTERS.DIRECTORY_NAMES)) return 'directorio';
    return '';
  },

  /** ¿Una categoría de Google Maps queda fuera del perfil de cliente? */
  isExcludedMapCategory(category) {
    return !!this.firstPhrase(category, Config.NOISE_FILTERS.EXCLUDED_MAP_CATEGORIES);
  },

  /** ¿El nombre parece un título genérico o una oferta, no una empresa? */
  isBadCompanyName(name) {
    const n = this.words(name);
    if (!n || n.length < 3) return true;
    const F = Config.NOISE_FILTERS;
    if (F.GENERIC_PAGE_TITLES.some(t => this.words(t) === n)) return true;
    if (this.firstPhrase(name, F.JOB_TITLE_TERMS)) return true;
    if (this.firstPhrase(name, F.DIRECTORY_NAMES)) return true;
    // Títulos-listado: "10 empresas de...", "Las mejores fábricas..."
    if (/^(\d+\s|las?\s+mejores|top\s|lista\s|empresas\s+de|fabricas\s+de)/.test(n)) return true;
    return false;
  },

  /**
   * Elige el segmento del título de página que mejor representa el nombre de la empresa.
   * "Inicio - Grupo XYZ | Soluciones" → "Grupo XYZ".
   */
  companyNameFromTitle(title, url) {
    const segments = String(title || '')
      .split(/\s+[-–—|:·]\s+|\s*\|\s*/)
      .map(s => s.trim())
      .filter(Boolean);
    const base = this.domainBase(url);
    const valid = segments.filter(s => !this.isBadCompanyName(s) && s.length <= 70);
    if (!valid.length) return '';
    if (base) {
      const byDomain = valid.find(s => this.words(s).replace(/\s/g, '').includes(base) || base.includes(this.words(s).replace(/\s/g, '')));
      if (byDomain) return byDomain;
    }
    return valid[0];
  },

  // ---------------- Coincidencia de empresa ----------------

  LEGAL_SUFFIXES: [
    'sociedad anonima', 's a', 'sa', 's r l', 'srl', 'ltda', 'limitada', 'inc', 'corp', 'llc', 'r l', 'rl',
    'de costa rica', 'costa rica', 'cr', 'c r', 'centroamerica', 'central america', 'latam'
  ],

  GENERIC_COMPANY_WORDS: new Set([
    'alimentos', 'company', 'compania', 'corporacion', 'corporation', 'empresa', 'grupo', 'group', 'industrial',
    'industria', 'industrias', 'servicios', 'internacional', 'international', 'comercial', 'distribuidora',
    'productos', 'planta', 'zona', 'franca', 'logistica', 'logistics', 'manufacturing', 'manufactura', 'de', 'del',
    'la', 'el', 'los', 'las', 'y', 'and', 'the', 'cooperativa', 'coope', 'medical', 'medica', 'sistemas', 'tecnologia'
  ]),

  /**
   * Construye las variantes del nombre que se aceptan como evidencia de la empresa.
   * Devuelve { full, core, compact, domain, distinctive, strongTokens }.
   */
  companyProfile(name, web = '') {
    let raw = String(name || '').replace(/\([^)]*\)/g, ' ');
    // "Dos Pinos - Planta El Coyol" → "Dos Pinos"
    raw = raw.split(/\s+[-–—|]\s+/)[0];
    const full = this.words(raw);
    let core = ` ${full} `;
    for (const suffix of this.LEGAL_SUFFIXES) {
      core = core.replace(new RegExp(` ${suffix} `, 'g'), ' ');
    }
    core = core.replace(/\s+/g, ' ').trim() || full;
    const tokens = core.split(' ').filter(Boolean);
    const distinctive = tokens.filter(t => t.length >= 3 && !this.GENERIC_COMPANY_WORDS.has(t));
    const domain = this.domainBase(web);
    return {
      full,
      core,
      compact: core.replace(/\s/g, ''),
      domain: domain && domain.length >= 4 ? domain : '',
      distinctive,
      host: this.hostOf(web)
    };
  },

  /**
   * Nivel de coincidencia de la empresa en un texto:
   *  3 = nombre completo/núcleo como frase o dominio propio
   *  2 = todas las palabras distintivas presentes (nombre de varias palabras)
   *  0 = no coincide
   */
  companyMatchLevel(text, profile) {
    if (!profile || !text) return 0;
    const w = ` ${this.words(text)} `;
    const compactText = w.replace(/\s/g, '');
    if (profile.core && w.includes(` ${profile.core} `)) {
      // Un núcleo de una sola palabra genérica/corta no basta.
      if (profile.core.includes(' ') || profile.core.length >= 5 || profile.distinctive.length) return 3;
    }
    if (profile.full && w.includes(` ${profile.full} `)) return 3;
    if (profile.compact.length >= 6 && compactText.includes(profile.compact)) return 3;
    if (profile.domain && (String(text).toLowerCase().includes(profile.host) || w.includes(` ${profile.domain} `))) return 3;
    if (profile.distinctive.length >= 2 && profile.distinctive.every(t => w.includes(` ${t} `))) return 2;
    return 0;
  },

  /** ¿El texto ubica a la persona/empresa en Costa Rica? 1 = sí, -1 = otro país, 0 = sin dato. */
  costaRicaSignal(text) {
    const w = ` ${this.words(text)} `;
    if (w.includes(' costa rica ') || /\+?\s?506\b/.test(String(text))) return 1;
    const places = Object.entries(Config.PROVINCES_CANTONS).flatMap(([p, cs]) => [p, ...cs]);
    // Cantones con nombres ambiguos ("Flores", "Belén") sólo cuentan acompañados de la provincia.
    const ambiguous = new Set(['flores', 'belen', 'liberia', 'santa ana', 'san isidro', 'san rafael', 'osa', 'paraiso']);
    if (places.some(pl => !ambiguous.has(this.words(pl)) && w.includes(` ${this.words(pl)} `))) return 1;
    if (Config.FOREIGN_COUNTRIES.some(c => w.includes(` ${c} `))) return -1;
    return 0;
  }
};
