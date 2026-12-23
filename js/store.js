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
  /** Lista de descartados: empresas y perfiles que no deben volver a aparecer en búsquedas. */
  blocklist: [],
  /** Plantillas de mensajes (editables). */
  templates: [],
  /** Datos del asesor para firmar los mensajes. */
  userProfile: { nombre: '', cargo: 'Asesor Técnico Comercial', whatsapp: '', correo: '', linkedin: '' },
  /** Selección múltiple de la tabla (estado de UI, no se persiste). */
  selectedIds: new Set(),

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
    const savedBlocklist = this._loadJSON(Config.STORAGE_KEYS.BLOCKLIST, []);
    this.blocklist = Array.isArray(savedBlocklist) ? savedBlocklist : [];
    const savedTemplates = this._loadJSON(Config.STORAGE_KEYS.TEMPLATES, null);
    this.templates = Array.isArray(savedTemplates) && savedTemplates.length
      ? savedTemplates
      : structuredClone(Config.DEFAULT_TEMPLATES);
    const savedProfile = this._loadJSON(Config.STORAGE_KEYS.USER_PROFILE, {});
    // v0.4.0 guardaba "telefono": pasa a "whatsapp".
    if (savedProfile.telefono && !savedProfile.whatsapp) savedProfile.whatsapp = savedProfile.telefono;
    delete savedProfile.telefono;
    this.userProfile = { ...this.userProfile, ...savedProfile };
    this.saveAll();
  },
  _normalizeCompany(c) {
    return {
      ...c,
      estado: c.estado || 'Nuevo',
      direccion: c.direccion || '',
      fuentes: Array.isArray(c.fuentes) ? c.fuentes : [],
      actividades: Array.isArray(c.actividades) ? c.actividades : [],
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
      localStorage.setItem(Config.STORAGE_KEYS.BLOCKLIST, JSON.stringify(this.blocklist));
      localStorage.setItem(Config.STORAGE_KEYS.TEMPLATES, JSON.stringify(this.templates));
      localStorage.setItem(Config.STORAGE_KEYS.USER_PROFILE, JSON.stringify(this.userProfile));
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
    return this.removeCompanies([id]);
  },

  // ---------------- Eliminación, descartes y deshacer ----------------

  _newId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  },

  /** Entrada de lista de descartados para una empresa (nombre exacto, dominio propio y URLs de origen). */
  _blockEntryForCompany(company, motivo) {
    const web = String(company.web || '');
    const host = Filters.hostOf(web);
    // Nunca se bloquea un dominio compartido (redes, portales, Google Maps).
    const ownHost = host && !Filters.isNewsOrSocial(web) && !Filters.isJobSite(web) &&
      !/(^|\.)(google\.[a-z.]+|goo\.gl|wa\.me|linktr\.ee|sites\.google\.com)$/.test(host) ? host : '';
    const urls = (company.fuentes || [])
      .map(f => f.url)
      .filter(u => u && !/google\.[a-z.]+\/(maps|\?cid)|maps\.google/i.test(u));
    return {
      id: this._newId('b'),
      tipo: 'empresa',
      empresa: company.empresa,
      nombre: Filters.words(company.empresa),
      dominio: ownHost,
      urls: [...new Set(urls)].slice(0, 10),
      motivo,
      fecha: new Date().toLocaleString('es-CR')
    };
  },

  /**
   * Elimina empresas. Si `bloquear`, quedan en la lista de descartados para no volver a aparecer.
   * Devuelve un "recibo" que permite deshacer con restoreRemoval().
   */
  removeCompanies(ids, { motivo = '', bloquear = false } = {}) {
    const idSet = new Set(ids);
    const removed = [];
    this.companies.forEach((c, index) => {
      if (idSet.has(c.id)) removed.push({ company: c, index });
    });
    if (!removed.length) return null;
    const blockEntries = bloquear ? removed.map(r => this._blockEntryForCompany(r.company, motivo)) : [];
    this.companies = this.companies.filter(c => !idSet.has(c.id));
    this.blocklist.push(...blockEntries);
    ids.forEach(id => this.selectedIds.delete(id));
    if (idSet.has(this.activeCompanyId)) this.activeCompanyId = null;
    this.saveAll();
    return { removed, blockIds: blockEntries.map(b => b.id) };
  },

  /** Deshace removeCompanies(): reinserta en su posición original y quita los descartes creados. */
  restoreRemoval(receipt) {
    if (!receipt) return;
    [...receipt.removed]
      .sort((a, b) => a.index - b.index)
      .forEach(({ company, index }) => {
        if (!this.companies.some(c => c.id === company.id)) {
          this.companies.splice(Math.min(index, this.companies.length), 0, company);
        }
      });
    const blockIds = new Set(receipt.blockIds || []);
    this.blocklist = this.blocklist.filter(b => !blockIds.has(b.id));
    this.saveAll();
  },

  /** ¿Una empresa (o resultado web) fue descartada antes? */
  isCompanyBlocked({ empresa = '', web = '', url = '' } = {}) {
    const name = Filters.words(empresa);
    const host = Filters.hostOf(web);
    return this.blocklist.some(b => b.tipo === 'empresa' && (
      (name && b.nombre === name) ||
      (host && b.dominio && host === b.dominio) ||
      (url && (b.urls || []).includes(url)) ||
      (web && (b.urls || []).includes(web))
    ));
  },

  /** Descarta un perfil de LinkedIn como contacto de una empresa (no se vuelve a sugerir para ella). */
  blockProfile(company, { linkedin = '', nombre = '', roleKey = '', motivo = 'Contacto equivocado' }) {
    const url = String(linkedin || '').split('?')[0];
    if (!url) return null;
    const entry = {
      id: this._newId('b'),
      tipo: 'perfil',
      empresa: company.empresa,
      empresaNombre: Filters.words(company.empresa),
      linkedin: url,
      nombre,
      rol: roleKey,
      motivo,
      fecha: new Date().toLocaleString('es-CR')
    };
    this.blocklist.push(entry);
    this.saveAll();
    return entry;
  },

  /** Perfiles descartados para una empresa. */
  blockedProfilesFor(companyName) {
    const name = Filters.words(companyName);
    return new Set(this.blocklist
      .filter(b => b.tipo === 'perfil' && b.empresaNombre === name)
      .map(b => b.linkedin));
  },

  unblock(blockId) {
    this.blocklist = this.blocklist.filter(b => b.id !== blockId);
    this.saveAll();
  },

  // ---------------- Plantillas ----------------

  saveTemplate(tpl) {
    const clean = {
      id: tpl.id || this._newId('tpl'),
      nombre: String(tpl.nombre || '').trim() || 'Plantilla sin nombre',
      canal: tpl.canal,
      roles: Array.isArray(tpl.roles) ? tpl.roles : [],
      asunto: String(tpl.asunto || ''),
      cuerpo: String(tpl.cuerpo || '')
    };
    const idx = this.templates.findIndex(t => t.id === clean.id);
    if (idx === -1) this.templates.push(clean); else this.templates[idx] = clean;
    this.saveAll();
    return clean;
  },

  deleteTemplate(id) {
    this.templates = this.templates.filter(t => t.id !== id);
    this.saveAll();
  },

  restoreDefaultTemplates() {
    this.templates = structuredClone(Config.DEFAULT_TEMPLATES);
    this.saveAll();
  },

  /** Campos de Info asesor que faltan para poder armar mensajes. */
  missingProfileFields() {
    const p = this.userProfile;
    return [
      !p.nombre?.trim() && 'nombre completo',
      !p.cargo?.trim() && 'cargo',
      !p.whatsapp?.trim() && 'WhatsApp'
    ].filter(Boolean);
  },

  saveUserProfile(profile) {
    this.userProfile = { ...this.userProfile, ...profile };
    this.saveAll();
  },

  // ---------------- Actividades (registro de mensajes) ----------------

  addActivity(companyId, activity) {
    const company = this.getById(companyId);
    if (!company) return null;
    const entry = { id: this._newId('a'), fecha: new Date().toISOString(), ...activity };
    const prevEstado = company.estado || 'Nuevo';
    const patch = { actividades: [...company.actividades, entry] };
    // El primer mensaje mueve el prospecto de "Nuevo" a "Contactado".
    if (prevEstado === 'Nuevo') patch.estado = 'Contactado';
    this.updateCompany(companyId, patch);
    return { entry, prevEstado };
  },

  removeActivity(companyId, activityId) {
    const company = this.getById(companyId);
    if (!company) return null;
    const idx = company.actividades.findIndex(a => a.id === activityId);
    if (idx === -1) return null;
    const removed = company.actividades[idx];
    this.updateCompany(companyId, { actividades: company.actividades.filter(a => a.id !== activityId) });
    return { removed, idx };
  },

  restoreActivity(companyId, receipt, prevEstado) {
    const company = this.getById(companyId);
    if (!company || !receipt) return;
    const list = [...company.actividades];
    list.splice(Math.min(receipt.idx, list.length), 0, receipt.removed);
    this.updateCompany(companyId, { actividades: list, ...(prevEstado ? { estado: prevEstado } : {}) });
  },

  clearBlocklist() {
    this.blocklist = [];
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
