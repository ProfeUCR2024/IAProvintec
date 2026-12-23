/* Provintec Prospect Finder — Store
 * Estado de la app y persistencia en localStorage. Depende de: Config.
 */
'use strict';

/**
 * 2. CAPA: STORE
 */
const Store = {
  companies: [],
  schema: [],
  aiSettings: {
    serperApiKey: 'bad3631176ad356cde04e894ad06040e459da651',
    tavilyApiKey: 'tvly-2jvMrE-uLVkQAKeLbSQRIKRr8DvROiY7gKfPaxPgTTz64hUPw',
    apiKey: '',
    model: 'gemini-3.5-flash-lite',
    useSearch: true,
    availableModels: []
  },
  filters: {
    province: 'Todas',
    canton: 'Todos',
    subsector: 'Todos',
    state: 'Todos',
    search: ''
  },
  sort: {
    key: 'empresa',
    dir: 'asc'
  },
  pagination: {
    page: 1,
    pageSize: 10
  },
  activeCompanyId: null,

  init() {
    this.schema = this._loadJSON(Config.STORAGE_KEYS.SCHEMA, Config.DEFAULT_SCHEMA);
    this.companies = this._loadJSON(Config.STORAGE_KEYS.COMPANIES, Config.SEED_COMPANIES);
    const savedAI = this._loadJSON(Config.STORAGE_KEYS.AI_SETTINGS, {});
    this.aiSettings = {
      ...this.aiSettings,
      ...savedAI,
      serperApiKey: savedAI.serperApiKey || this.aiSettings.serperApiKey
    };
    this.companies = this.companies.map(c => this._normalizeCompany(c));
    this.saveAll();
  },
  _normalizeCompany(c) {
    return {
      ...c,
      estado: c.estado || 'Nuevo',
      direccion: c.direccion || '',
      fuentes: Array.isArray(c.fuentes) ? c.fuentes : [],
      encargados: Object.fromEntries(Config.ROLE_DEFINITIONS.map(role => {
        const e = c.encargados?.[role.key] || {};
        return [role.key, {
          ...Object.fromEntries(ContactFinder.ROLE_FIELDS.map(f => [f, String(e[f] || '')])),
          candidatos: Array.isArray(e.candidatos) ? e.candidatos.slice(0, 3) : []
        }];
      }))
    };
  },

  _loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return structuredClone(fallback);
      const parsed = JSON.parse(raw);
      return parsed ?? structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  },

  saveAll() {
    try {
      localStorage.setItem(Config.STORAGE_KEYS.COMPANIES, JSON.stringify(this.companies));
      localStorage.setItem(Config.STORAGE_KEYS.SCHEMA, JSON.stringify(this.schema));
      localStorage.setItem(Config.STORAGE_KEYS.AI_SETTINGS, JSON.stringify(this.aiSettings));
    } catch (err) {
      console.error('Error persistiendo en localStorage:', err);
    }
  },

  countFilledRoles(company) {
    let count = 0;
    Config.ROLE_DEFINITIONS.forEach(r => {
      const e = company.encargados?.[r.key];
      if (e && (e.nombre?.trim() || e.telefono?.trim() || e.correo?.trim() || e.linkedin?.trim())) {
        count++;
      }
    });
    return count;
  },

  addCompany(record) {
    const cleanName = (record.empresa || '').trim().toLowerCase();
    if (!cleanName) return false;
    const exists = this.companies.some(c => (c.empresa || '').trim().toLowerCase() === cleanName);
    if (exists) return false;

    const newComp = this._normalizeCompany({
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...record
    });
    this.companies.unshift(newComp);
    this.saveAll();
    return newComp;
  },

  updateCompany(id, patch) {
    const idx = this.companies.findIndex(c => c.id === id);
    if (idx === -1) return false;
    this.companies[idx] = this._normalizeCompany({ ...this.companies[idx], ...patch });
    this.saveAll();
    return true;
  },

  deleteCompany(id) {
    this.companies = this.companies.filter(c => c.id !== id);
    this.saveAll();
  },

  restoreSeeds() {
    this.companies = structuredClone(Config.SEED_COMPANIES).map(c => this._normalizeCompany(c));
    this.saveAll();
  },

  getById(id) {
    return this.companies.find(c => c.id === id) || null;
  },

  getFiltered() {
    const { province, canton, subsector, state, search } = this.filters;
    const q = search.trim().toLowerCase();

    return this.companies.filter(c => {
      if (province !== 'Todas' && c.provincia !== province) return false;
      if (canton !== 'Todos' && c.canton !== canton) return false;
      if (subsector !== 'Todos' && c.subsector !== subsector) return false;
      if (state !== 'Todos' && (c.estado || 'Nuevo') !== state) return false;
      if (q) {
        const baseText = Object.entries(c)
          .filter(([k]) => k !== 'encargados' && k !== 'fuentes')
          .map(([, v]) => String(v ?? ''))
          .join(' ');
        const contactsText = Config.ROLE_DEFINITIONS
          .map(r => Object.values(c.encargados?.[r.key] || {}).join(' '))
          .join(' ');
        if (!(baseText + ' ' + contactsText).toLowerCase().includes(q)) return false;
      }
      return true;
    });
  },

  getSortedFiltered() {
    const list = this.getFiltered();
    const { key, dir } = this.sort;
    const factor = dir === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
      if (key === '_rolesCount') {
        return (this.countFilledRoles(a) - this.countFilledRoles(b)) * factor;
      }
      const av = String(a[key] ?? '').toLowerCase();
      const bv = String(b[key] ?? '').toLowerCase();
      return av.localeCompare(bv, 'es') * factor;
    });
  },

  getPaginated() {
    const sorted = this.getSortedFiltered();
    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / this.pagination.pageSize));
    if (this.pagination.page > totalPages) this.pagination.page = totalPages;
    const start = (this.pagination.page - 1) * this.pagination.pageSize;
    return {
      items: sorted.slice(start, start + this.pagination.pageSize),
      total,
      totalPages,
      page: this.pagination.page
    };
  }
};
