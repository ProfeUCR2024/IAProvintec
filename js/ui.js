/* Provintec Prospect Finder — UI
 * Renderizado, eventos y modales. Depende de: Config, Store, Services.
 */
'use strict';

/**
 * 4. CAPA: UI
 */
const UI = {
  isBatchRunning: false,

  init() {
    const versionEl = document.getElementById('appVersion');
    if (versionEl) versionEl.textContent = Config.APP_VERSION;
    document.getElementById('deleteReason').innerHTML = Config.DISCARD_REASONS
      .map(r => `<option value="${r.key}">${this.escape(r.label)}</option>`).join('');
    this.populateFilters();
    this.updateEngineIndicators();
    this.updateAdvisorIndicator();
    this.renderAll();
  },

  escape(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /**
   * Aviso flotante. options.action = { label, onClick } agrega un botón (ej. "Deshacer").
   */
  toast(message, type = 'info', options = {}) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    const colors = {
      success: 'bg-emerald-900 text-emerald-50 border-emerald-700',
      error: 'bg-red-900 text-red-50 border-red-700',
      warning: 'bg-amber-900 text-amber-50 border-amber-700',
      info: 'bg-ink text-white border-slate-700'
    };
    const icons = {
      success: 'fa-circle-check text-emerald-400',
      error: 'fa-triangle-exclamation text-red-400',
      warning: 'fa-circle-exclamation text-amber-400',
      info: 'fa-circle-info text-brand'
    };
    el.className = `pointer-events-auto animate-toast rounded-xl border shadow-xl px-4 py-3 text-xs sm:text-sm font-medium flex items-start gap-2.5 ${colors[type] || colors.info}`;
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info} mt-0.5"></i><span class="flex-1">${this.escape(message)}</span>`;
    if (options.action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shrink-0 px-2.5 py-0.5 rounded-md bg-white/15 hover:bg-white/25 font-bold text-xs uppercase tracking-wide cursor-pointer';
      btn.textContent = options.action.label;
      btn.onclick = () => {
        el.remove();
        options.action.onClick();
      };
      el.appendChild(btn);
    }
    container.appendChild(el);
    setTimeout(() => el.remove(), options.duration || (options.action ? 9000 : 5000));
  },

  updateEngineIndicators() {
    const dot = document.getElementById('aiStatusDot');
    const badge = document.getElementById('activeEngineBadge');
    const hasSerper = !!Store.aiSettings.serperApiKey?.trim();
    const hasTavily = !!Store.aiSettings.tavilyApiKey?.trim();
    const hasGemini = !!Store.aiSettings.apiKey?.trim();

    if (hasSerper) {
      dot.className = 'fa-solid fa-circle text-[8px] text-emerald-300';
      badge.className = 'hidden md:inline-flex items-center px-2 py-1 border text-[10px] font-bold uppercase tracking-wider border-emerald-200 bg-emerald-50 text-emerald-800';
      badge.textContent = hasGemini
        ? 'Motor: Serper + Tavily (respaldo) + Gemini'
        : 'Motor: Serper + Tavily (respaldo)';
    } else if (hasTavily) {
      dot.className = 'fa-solid fa-circle text-[8px] text-white';
      badge.className = 'hidden md:inline-flex items-center px-2 py-1 border text-[10px] font-bold uppercase tracking-wider border-slate-200 bg-mist text-steel';
      badge.textContent = hasGemini ? 'Motor: Tavily + Gemini' : 'Motor: Tavily';
    } else {
      dot.className = 'fa-solid fa-circle text-[8px] text-amber-300';
      badge.className = 'hidden md:inline-flex items-center px-2 py-1 border text-[10px] font-bold uppercase tracking-wider border-amber-200 bg-amber-50 text-amber-800';
      badge.textContent = 'Motor: Tavily sin clave (configura Serper para Maps)';
    }
  },

  populateFilters() {
    document.getElementById('filterProvince').innerHTML =
      `<option value="Todas">Todas las provincias</option>` +
      Object.keys(Config.PROVINCES_CANTONS).map(p => `<option value="${p}">${p}</option>`).join('');

    document.getElementById('filterSubsector').innerHTML =
      `<option value="Todos">Todos los subsectores</option>` +
      Config.SUBSECTORS.map(s => `<option value="${s}">${s}</option>`).join('');

    document.getElementById('filterState').innerHTML =
      `<option value="Todos">Todos los estados</option>` +
      Config.LEAD_STATES.map(st => `<option value="${st}">${st}</option>`).join('');

    this.refreshCantonOptions();
  },

  refreshCantonOptions() {
    const prov = document.getElementById('filterProvince').value;
    const list = prov === 'Todas'
      ? [...new Set(Object.values(Config.PROVINCES_CANTONS).flat())].sort()
      : (Config.PROVINCES_CANTONS[prov] || []);
    document.getElementById('filterCanton').innerHTML =
      `<option value="Todos">Todos los cantones</option>` +
      list.map(c => `<option value="${c}">${c}</option>`).join('');
  },

  onProvinceFilterChange() {
    Store.filters.province = document.getElementById('filterProvince').value;
    Store.filters.canton = 'Todos';
    this.refreshCantonOptions();
    Store.pagination.page = 1;
    this.renderAll();
  },

  onFilterChange() {
    Store.filters.canton = document.getElementById('filterCanton').value;
    Store.filters.subsector = document.getElementById('filterSubsector').value;
    Store.filters.state = document.getElementById('filterState').value;
    Store.filters.search = document.getElementById('filterSearch').value;
    Store.pagination.page = 1;
    this.renderAll();
  },

  resetFilters() {
    document.getElementById('filterProvince').value = 'Todas';
    document.getElementById('filterSubsector').value = 'Todos';
    document.getElementById('filterState').value = 'Todos';
    document.getElementById('filterSearch').value = '';
    document.getElementById('discoverKeywordInput').value = '';
    Store.filters = { province: 'Todas', canton: 'Todos', subsector: 'Todos', state: 'Todos', search: '' };
    this.refreshCantonOptions();
    Store.pagination.page = 1;
    this.renderAll();
  },

  restoreInitialData() {
    if (confirm('¿Restaurar las empresas iniciales de ejemplo? Esto reemplazará los registros actuales.')) {
      Store.restoreSeeds();
      Store.pagination.page = 1;
      this.renderAll();
      this.toast('Base inicial restaurada.', 'info');
    }
  },

  onSort(key) {
    if (Store.sort.key === key) {
      Store.sort.dir = Store.sort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      Store.sort.key = key;
      Store.sort.dir = 'asc';
    }
    this.renderAll();
  },

  onPageSizeChange() {
    Store.pagination.pageSize = parseInt(document.getElementById('pageSizeSelect').value, 10) || 10;
    Store.pagination.page = 1;
    this.renderAll();
  },

  changePage(delta) {
    Store.pagination.page += delta;
    this.renderAll();
  },

  getStateBadge(estado) {
    const map = {
      'Nuevo': 'bg-slate-100 text-slate-700 border-slate-200',
      'Contactado': 'bg-sky-100 text-sky-800 border-sky-200',
      'Reunión': 'bg-amber-100 text-amber-800 border-amber-200',
      'Cotizado': 'bg-indigo-100 text-indigo-800 border-indigo-200',
      'Cerrado': 'bg-emerald-100 text-emerald-800 border-emerald-200',
      'Descartado': 'bg-red-100 text-red-700 border-red-200'
    };
    return map[estado] || map['Nuevo'];
  },

  renderKPIs(filteredCount) {
    document.getElementById('kpiTotal').textContent = Store.companies.length;
    document.getElementById('kpiFiltered').textContent = filteredCount;
    document.getElementById('kpiCedis').textContent = Store.companies.filter(c =>
      (c.subsector || '').toLowerCase().includes('cedis') ||
      (c.empresa || '').toLowerCase().includes('cedis')
    ).length;
    document.getElementById('kpiWithContacts').textContent = Store.companies.filter(c =>
      Store.countFilledRoles(c) > 0
    ).length;
  },

  renderAll() {
    const visibleFields = Store.schema.filter(f => f.visible);
    const { items, total, totalPages, page } = Store.getPaginated();

    this.renderKPIs(total);
    document.getElementById('resultsSummary').textContent =
      `Mostrando ${items.length} de ${total} empresas filtradas (${Store.companies.length} en total)`;

    const sortIcon = key => {
      if (Store.sort.key !== key) return 'fa-sort text-slate-500';
      return Store.sort.dir === 'asc' ? 'fa-sort-up text-brand' : 'fa-sort-down text-brand';
    };

    // Selección: se descartan ids que ya no existen.
    const existingIds = new Set(Store.companies.map(c => c.id));
    [...Store.selectedIds].forEach(id => { if (!existingIds.has(id)) Store.selectedIds.delete(id); });
    const pageAllSelected = items.length > 0 && items.every(c => Store.selectedIds.has(c.id));
    this.renderSelectionState();

    document.getElementById('tableHead').innerHTML = `
      <tr>
        <th class="pl-4 pr-1 py-3 w-8">
          <input type="checkbox" ${pageAllSelected ? 'checked' : ''} onchange="UI.toggleSelectPage(this.checked)" title="Seleccionar las empresas de esta página" aria-label="Seleccionar página" class="accent-brand w-4 h-4 cursor-pointer" />
        </th>
        ${visibleFields.map(f => `
          <th onclick="UI.onSort('${f.key}')" class="px-4 py-3 font-semibold whitespace-nowrap cursor-pointer hover:bg-slate-800 transition select-none">
            <span class="inline-flex items-center gap-1.5">${this.escape(f.label)} <i class="fa-solid ${sortIcon(f.key)}"></i></span>
          </th>
        `).join('')}
        <th onclick="UI.onSort('_rolesCount')" class="px-4 py-3 font-semibold whitespace-nowrap text-center cursor-pointer hover:bg-slate-800 transition select-none">
          <span class="inline-flex items-center gap-1.5">Contactos <i class="fa-solid ${sortIcon('_rolesCount')}"></i></span>
        </th>
        <th class="px-4 py-3 font-semibold whitespace-nowrap text-center">Paso 2 · Ficha</th>
        <th class="px-4 py-3 font-semibold whitespace-nowrap text-center">Acciones</th>
      </tr>
    `;

    const tbody = document.getElementById('tableBody');
    const empty = document.getElementById('emptyState');

    if (!items.length) {
      tbody.innerHTML = '';
      empty.classList.remove('hidden');
    } else {
      empty.classList.add('hidden');
      tbody.innerHTML = items.map(c => {
        const filled = Store.countFilledRoles(c);
        const roleBadgeClass = filled === Config.ROLE_DEFINITIONS.length
          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
          : filled > 0
            ? 'bg-amber-100 text-amber-800 border-amber-200'
            : 'bg-slate-100 text-slate-500 border-slate-200';

        const tds = visibleFields.map(f => {
          const val = c[f.key] ?? '';
          if (f.key === 'empresa') {
            const safeWeb = Services.SearchEngine.safeUrl(c.web);
            return `<td class="px-4 py-3 font-bold text-ink whitespace-nowrap">
              <button onclick="UI.openDetailModal('${c.id}')" class="hover:text-brand text-left transition cursor-pointer">
                ${this.escape(val)}
              </button>
              ${safeWeb ? `<a href="${this.escape(safeWeb)}" target="_blank" rel="noopener" class="ml-1.5 text-slate-400 hover:text-brand text-xs" title="Sitio web"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : ''}
            </td>`;
          }
          if (f.key === 'estado') {
            return `<td class="px-4 py-3 whitespace-nowrap">
              <span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${this.getStateBadge(val || 'Nuevo')}">
                ${this.escape(val || 'Nuevo')}
              </span>
            </td>`;
          }
          if (f.key === 'subsector') {
            const isCedis = String(val).toLowerCase().includes('cedis');
            return `<td class="px-4 py-3 whitespace-nowrap">
              <span class="text-xs font-medium ${isCedis ? 'bg-brand-50 text-brand-dark border border-brand-100 px-2 py-0.5' : 'text-slate-700'}">
                ${this.escape(val)}
              </span>
            </td>`;
          }
          return `<td class="px-4 py-3 text-xs sm:text-sm text-slate-700 max-w-[240px] truncate" title="${this.escape(val)}">${this.escape(val || '—')}</td>`;
        }).join('');

        const selected = Store.selectedIds.has(c.id);
        return `
          <tr class="${selected ? 'bg-brand-50' : 'hover:bg-mist'} transition">
            <td class="pl-4 pr-1 py-3">
              <input type="checkbox" ${selected ? 'checked' : ''} onchange="UI.toggleSelect('${c.id}', this.checked)" aria-label="Seleccionar ${this.escape(c.empresa)}" class="accent-brand w-4 h-4 cursor-pointer" />
            </td>
            ${tds}
            <td class="px-4 py-3 whitespace-nowrap text-center">
              <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${roleBadgeClass}">
                <i class="fa-solid fa-user-tie text-[10px]"></i> ${filled}/${Config.ROLE_DEFINITIONS.length}
              </span>
            </td>
            <td class="px-4 py-3 whitespace-nowrap text-center">
              <button onclick="UI.openDetailModal('${c.id}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-steel hover:bg-ink text-white text-xs font-bold shadow-sm transition cursor-pointer">
                <i class="fa-solid fa-address-card text-brand"></i>
                Ficha
              </button>
            </td>
            <td class="px-4 py-3 whitespace-nowrap text-center">
              <div class="inline-flex items-center gap-1">
                <button onclick="UI.openCompanyModal('${c.id}')" title="Editar empresa" class="p-2 rounded-lg text-slate-500 hover:text-brand hover:bg-amber-50 transition cursor-pointer">
                  <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button onclick="UI.handleDeleteCompany('${c.id}')" title="Eliminar empresa" class="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    this.renderCardList(items);
    const mobileSelect = document.getElementById('mobileSelectPage');
    if (mobileSelect) mobileSelect.checked = pageAllSelected;
    const mobileSort = document.getElementById('mobileSort');
    if (mobileSort) {
      const value = `${Store.sort.key}:${Store.sort.dir}`;
      if (![...mobileSort.options].some(o => o.value === value)) {
        mobileSort.add(new Option('Columna de la tabla', value));
      }
      mobileSort.value = value;
    }
    this.updateFiltersCount();

    document.getElementById('pageInfo').textContent = `Página ${page} de ${totalPages}`;
    document.getElementById('btnPrevPage').disabled = page <= 1;
    document.getElementById('btnNextPage').disabled = page >= totalPages;
  },

  // -------- Diseño responsivo --------

  /** Lista de tarjetas que reemplaza a la tabla en pantallas pequeñas. */
  renderCardList(items) {
    const list = document.getElementById('cardList');
    if (!list) return;
    const totalRoles = Config.ROLE_DEFINITIONS.length;
    list.innerHTML = items.map(c => {
      const selected = Store.selectedIds.has(c.id);
      const filled = Store.countFilledRoles(c);
      const phoneDigits = String(c.telefono || '').replace(/[^\d+]/g, '');
      const place = [c.canton, c.provincia].filter(Boolean).join(', ');
      return `
        <article class="px-4 py-3.5 flex gap-3 ${selected ? 'bg-brand-50' : 'bg-white'}">
          <input type="checkbox" ${selected ? 'checked' : ''} onchange="UI.toggleSelect('${c.id}', this.checked)" aria-label="Seleccionar ${this.escape(c.empresa)}" class="mt-1 w-5 h-5 shrink-0 accent-brand" />
          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between gap-2">
              <button type="button" onclick="UI.openDetailModal('${c.id}')" class="text-left font-bold text-ink leading-snug break-words">${this.escape(c.empresa)}</button>
              <span class="shrink-0 inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${this.getStateBadge(c.estado || 'Nuevo')}">${this.escape(c.estado || 'Nuevo')}</span>
            </div>
            <p class="text-xs text-steel mt-0.5 truncate">${this.escape([c.subsector, place].filter(Boolean).join(' · '))}</p>
            ${c.telefono ? `<a href="tel:${this.escape(phoneDigits)}" class="inline-flex items-center gap-1.5 text-xs text-steel mt-1 py-0.5"><i class="fa-solid fa-phone text-[10px] text-brand"></i>${this.escape(c.telefono)}</a>` : ''}
            <div class="flex items-center justify-between gap-2 mt-2.5">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${filled === totalRoles ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : filled ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-slate-100 text-slate-500 border-slate-200'}">
                <i class="fa-solid fa-user-tie text-[10px]"></i> ${filled}/${totalRoles}
              </span>
              <div class="flex items-center gap-1">
                <button type="button" onclick="UI.openDetailModal('${c.id}')" class="btn btn-sm btn-secondary"><i class="fa-solid fa-address-card"></i> Ficha</button>
                <button type="button" onclick="UI.openCompanyModal('${c.id}')" class="btn-icon" title="Editar" aria-label="Editar ${this.escape(c.empresa)}"><i class="fa-solid fa-pen-to-square"></i></button>
                <button type="button" onclick="UI.handleDeleteCompany('${c.id}')" class="btn-icon hover:text-brand" title="Eliminar" aria-label="Eliminar ${this.escape(c.empresa)}"><i class="fa-solid fa-trash-can"></i></button>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');
  },

  toggleMenu(force) {
    const menu = document.getElementById('mainMenu');
    const open = typeof force === 'boolean' ? force : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !open);
    menu.classList.toggle('flex', open);
    document.getElementById('menuToggle').setAttribute('aria-expanded', String(open));
  },

  closeMenu() {
    if (window.matchMedia('(min-width: 1024px)').matches) return;
    this.toggleMenu(false);
  },

  /** En celular los filtros de provincia, cantón, subsector y estado se pliegan. */
  toggleFilters() {
    const items = document.querySelectorAll('.js-filter');
    const show = [...items].some(el => el.classList.contains('hidden'));
    items.forEach(el => el.classList.toggle('hidden', !show));
  },

  updateFiltersCount() {
    const el = document.getElementById('filtersCount');
    if (!el) return;
    const f = Store.filters;
    const n = [f.province !== 'Todas', f.canton !== 'Todos', f.subsector !== 'Todos', f.state !== 'Todos'].filter(Boolean).length;
    el.textContent = n ? ` (${n})` : '';
  },

  onMobileSort(value) {
    const [key, dir] = value.split(':');
    Store.sort = { key, dir: dir || 'asc' };
    Store.pagination.page = 1;
    this.renderAll();
  },

  // -------- Paso 1: Descubrimiento Real de Empresas --------
  async handleDiscoverCompanies() {
    const btn = document.getElementById('btnAISearchCompanies');
    const keyword = document.getElementById('discoverKeywordInput').value;
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Buscando en Maps/Web...`;

    try {
      const res = await Services.AIService.discoverCompanies({
        ...Store.filters,
        keyword
      });
      Store.pagination.page = 1;
      this.renderAll();
      const message = `[${res.engineUsed || 'Búsqueda'}] ${res.added} empresas reales agregadas (${res.skipped} ya existían${res.filtered ? `; ${res.filtered} descartadas: ${res.filteredSummary}` : ''}).`;
      this.toast(res.searchWarning ? `${message} ${res.searchWarning}` : message, res.searchWarning ? 'warning' : 'success');
    } catch (err) {
      this.toast(err.message || 'Error al buscar empresas reales.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-magnifying-glass-location"></i> Buscar empresas reales`;
    }
  },

  async handleSearchCompany() {
    const input = document.getElementById('companySearchInput');
    const btn = document.getElementById('btnSearchCompany');
    const companyName = input.value.trim();
    if (!companyName) {
      this.toast('Escribe el nombre de la empresa que deseas buscar.', 'warning');
      input.focus();
      return;
    }

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Buscando empresa...`;
    try {
      const result = await Services.AIService.searchCompany({
        companyName,
        province: Store.filters.province,
        canton: Store.filters.canton,
        subsector: Store.filters.subsector
      });
      Store.pagination.page = 1;
      this.renderAll();
      if (result.added) {
        this.toast(`[${result.engineUsed}] ${result.companyName} agregada a la lista.`, 'success');
      } else {
        this.toast(`${result.companyName} ya existe en la lista.`, 'warning');
      }
    } catch (err) {
      this.toast(err.message || 'Error al buscar la empresa.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-building-circle-check"></i> Buscar empresa`;
    }
  },

  // -------- Paso 2: Búsqueda por Lote --------
  async handleBatchFindContacts() {
    if (this.isBatchRunning) return;
    const targets = Store.getSortedFiltered();
    if (!targets.length) {
      this.toast('No hay empresas visibles para procesar.', 'warning');
      return;
    }

    if (!confirm(`Se consultarán buscadores web, LinkedIn y sitios oficiales para ${targets.length} empresas visibles. ¿Deseas continuar?`)) {
      return;
    }

    this.isBatchRunning = true;
    const btn = document.getElementById('btnBatchContacts');
    const bar = document.getElementById('batchProgressBar');
    const fill = document.getElementById('batchProgressFill');
    const countEl = document.getElementById('batchProgressCount');
    const textEl = document.getElementById('batchProgressText');

    btn.disabled = true;
    bar.classList.remove('hidden');

    let done = 0;
    let errors = 0;
    let partialSearches = 0;
    let contactsFound = 0;
    let decisoresFound = 0;
    const searchWarnings = new Set();
    for (const comp of targets) {
      textEl.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin mr-1.5"></i>Buscando en la web y LinkedIn de <strong>${this.escape(comp.empresa)}</strong>...`;
      countEl.textContent = `${done} / ${targets.length}`;
      fill.style.width = `${Math.round((done / targets.length) * 100)}%`;

      try {
        const result = await Services.AIService.findContactsForCompany(comp);
        contactsFound += result.contactsFound;
        if (result.decisoresFound) decisoresFound++;
        if (result.searchWarnings.length) {
          partialSearches++;
          result.searchWarnings.forEach(warning => searchWarnings.add(warning));
        }
      } catch (err) {
        errors++;
        console.error(`Error con ${comp.empresa}:`, err);
      }
      done++;
      this.renderAll();
      // Pequeña pausa anti-429 entre empresas
      if (done < targets.length) {
        await new Promise(r => setTimeout(r, 900));
      }
    }

    fill.style.width = '100%';
    countEl.textContent = `${done} / ${targets.length}`;
    this.toast(
      `Lote finalizado: ${done - errors} empresas consultadas, ${contactsFound} contactos con nombre (${decisoresFound} empresas con decisor)${partialSearches ? `, ${partialSearches} con avisos del motor: ${[...searchWarnings].join(' ')}` : ''}${errors ? `, ${errors} con error` : ''}.`,
      errors || partialSearches ? 'warning' : 'success'
    );

    setTimeout(() => {
      bar.classList.add('hidden');
      fill.style.width = '0%';
    }, 1800);

    btn.disabled = false;
    this.isBatchRunning = false;
  },

  // -------- Modal: Ficha de Empresa y 3 Encargados --------
  openDetailModal(companyId) {
    const company = Store.getById(companyId);
    if (!company) return;
    Store.activeCompanyId = companyId;
    this.renderDetailModal(company);
    document.getElementById('detailModal').classList.remove('hidden');
  },

  renderDetailModal(company) {
    document.getElementById('detailCompanyName').textContent = company.empresa;
    document.getElementById('detailCompanyMeta').textContent = `${company.subsector || ''} · ${company.canton || ''}, ${company.provincia || ''}`;
    document.getElementById('detailStateBadge').textContent = company.estado || 'Nuevo';
    document.getElementById('detailPhone').textContent = company.telefono || '—';
    document.getElementById('detailEmail').textContent = company.correo || '—';
    document.getElementById('detailProduct').textContent = company.productoInteres || '—';

    const addrWrap = document.getElementById('detailAddressWrap');
    if (company.direccion) {
      document.getElementById('detailAddress').textContent = company.direccion;
      addrWrap.classList.remove('hidden');
    } else {
      addrWrap.classList.add('hidden');
    }

    const notesWrap = document.getElementById('detailNotesWrap');
    if (company.notas) {
      document.getElementById('detailNotes').textContent = company.notas;
      notesWrap.classList.remove('hidden');
    } else {
      notesWrap.classList.add('hidden');
    }

    const sourcesWrap = document.getElementById('detailSourcesWrap');
    const sourcesList = document.getElementById('detailSourcesList');
    if (Array.isArray(company.fuentes) && company.fuentes.length) {
      sourcesList.innerHTML = company.fuentes
        .filter(s => Services.SearchEngine.safeUrl(s.url))
        .map(s => `<a href="${this.escape(s.url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-brand-50 text-slate-700 hover:text-brand border border-slate-200 text-[11px] max-w-[230px] truncate" title="${this.escape(s.title)}">
          <i class="fa-solid fa-link text-[9px] text-slate-400"></i>${this.escape(s.title || s.url)}
        </a>`)
        .join('');
      sourcesWrap.classList.remove('hidden');
    } else {
      sourcesWrap.classList.add('hidden');
    }

    const webLink = document.getElementById('detailWebLink');
    const safeWeb = Services.SearchEngine.safeUrl(company.web);
    if (safeWeb) {
      webLink.href = safeWeb;
      webLink.classList.remove('hidden');
    } else {
      webLink.classList.add('hidden');
    }

    this.renderActivity(company);

    document.getElementById('detailContactsUpdated').textContent = company.contactsFetchedAt
      ? `Última búsqueda real: ${company.contactsFetchedAt}`
      : 'Sin consulta aún';

    const colorStyles = {
      amber: { border: 'border-amber-200', header: 'bg-amber-50 text-amber-900', icon: 'bg-amber-500 text-ink' },
      sky: { border: 'border-sky-200', header: 'bg-sky-50 text-sky-900', icon: 'bg-sky-600 text-white' },
      emerald: { border: 'border-emerald-200', header: 'bg-emerald-50 text-emerald-900', icon: 'bg-emerald-600 text-white' },
      violet: { border: 'border-violet-200', header: 'bg-violet-50 text-violet-900', icon: 'bg-violet-600 text-white' },
      rose: { border: 'border-rose-200', header: 'bg-rose-50 text-rose-900', icon: 'bg-rose-600 text-white' }
    };
    const confidenceBadge = {
      alta: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      media: 'bg-amber-100 text-amber-800 border-amber-200',
      baja: 'bg-orange-100 text-orange-800 border-orange-200',
      'sin verificar': 'bg-slate-100 text-slate-600 border-slate-200'
    };

    document.getElementById('contactsCardsGrid').innerHTML = Config.ROLE_DEFINITIONS.map(role => {
      const st = colorStyles[role.color] || colorStyles.amber;
      const person = { ...ContactFinder.emptyContact(), ...(company.encargados?.[role.key] || {}) };
      const conf = person.origen === 'manual' ? 'manual' : person.confianza;
      const confClass = conf === 'manual' ? 'bg-sky-100 text-sky-800 border-sky-200' : confidenceBadge[conf] || '';
      const candidates = (person.candidatos || []).filter(c => c?.nombre);
      const gUrl = Services.AIService.buildGoogleRoleUrl(company.empresa, role);
      const lUrl = Services.AIService.buildLinkedInRoleUrl(company.empresa, role);
      const directLinkedIn = Services.SearchEngine.safeUrl(person.linkedin);
      const directProfile = Services.SearchEngine.safeUrl(person.perfil);

      return `
        <div class="bg-white rounded-xl border ${st.border} shadow-sm overflow-hidden flex flex-col">
          <div class="px-4 py-3 ${st.header} flex items-center justify-between gap-2 border-b ${st.border}">
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-lg ${st.icon} flex items-center justify-center shrink-0">
                <i class="fa-solid ${role.icon} text-sm"></i>
              </div>
              <div>
                <h5 class="text-xs font-extrabold leading-tight">${role.label}</h5>
                <div class="flex items-center gap-1 mt-0.5">
                  ${role.decisor ? `<span class="px-1.5 py-px rounded text-[9px] font-bold bg-ink text-white">DECISOR</span>` : ''}
                  ${conf ? `<span class="px-1.5 py-px rounded border text-[9px] font-bold uppercase ${confClass}" title="Confianza de la coincidencia">${this.escape(conf)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
            ${directLinkedIn ? `<a href="${this.escape(directLinkedIn)}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold hover:bg-sky-700 shrink-0" title="Abrir perfil real encontrado"><i class="fa-brands fa-linkedin mr-1"></i>Perfil</a>` : ''}
            ${directProfile ? `<a href="${this.escape(directProfile)}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700 shrink-0" title="Abrir fuente del perfil"><i class="fa-solid fa-arrow-up-right-from-square mr-1"></i>Fuente</a>` : ''}
            ${person.nombre || person.correo || person.telefono || person.linkedin ? `<button type="button" onclick="UI.clearRoleContact('${role.key}')" class="w-6 h-6 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" title="Contacto equivocado: limpiar${person.linkedin ? ' y no volver a sugerir este perfil' : ''}"><i class="fa-solid fa-user-xmark text-xs"></i></button>` : ''}
            </div>
          </div>

          <div class="p-4 space-y-3 flex-1">
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Nombre</label>
              <input id="role_${role.key}_nombre" type="text" value="${this.escape(person.nombre)}" placeholder="Nombre del contacto" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Cargo</label>
              <input id="role_${role.key}_cargo" type="text" value="${this.escape(person.cargo)}" placeholder="Cargo según la fuente" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Teléfono</label>
              <input id="role_${role.key}_telefono" type="text" value="${this.escape(person.telefono)}" placeholder="Ej: 2222-3333 / 8888-9999" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Correo electrónico</label>
              <input id="role_${role.key}_correo" type="email" value="${this.escape(person.correo)}" placeholder="correo@empresa.com" class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">URL LinkedIn (Directa)</label>
              <input id="role_${role.key}_linkedin" type="url" value="${this.escape(person.linkedin || '')}" placeholder="https://www.linkedin.com/in/..." class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1">Perfil o fuente directa</label>
              <input id="role_${role.key}_perfil" type="url" value="${this.escape(person.perfil || '')}" placeholder="https://..." class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
            ${candidates.length ? `
            <div class="pt-2 border-t border-dashed border-slate-200">
              <p class="text-[10px] font-bold text-slate-500 uppercase mb-1">Otros posibles</p>
              <ul class="space-y-1">
                ${candidates.map((c, i) => `
                  <li class="flex items-center gap-1.5 text-[11px]">
                    <button type="button" onclick="UI.useCandidate('${role.key}', ${i})" class="px-1.5 py-px rounded bg-slate-100 hover:bg-brand-50 text-slate-700 font-bold border border-slate-200" title="Usar este contacto">Usar</button>
                    <button type="button" onclick="UI.discardCandidate('${role.key}', ${i})" class="w-5 h-5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50" title="Descartar este perfil para esta empresa"><i class="fa-solid fa-xmark text-[10px]"></i></button>
                    <a href="${this.escape(Services.SearchEngine.safeUrl(c.linkedin) || '#')}" target="_blank" rel="noopener" class="truncate text-brand hover:underline" title="${this.escape(c.cargo || '')}">${this.escape(c.nombre)}</a>
                    <span class="text-slate-400 truncate">${this.escape((c.cargo || '').slice(0, 40))}</span>
                  </li>`).join('')}
              </ul>
            </div>` : ''}
          </div>

          <div class="px-4 pt-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
            <button type="button" onclick="UI.openComposer('${role.key}')" ${person.noContactar ? 'disabled' : ''} class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand hover:bg-brand-dark text-white text-xs font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              <i class="fa-solid fa-paper-plane"></i> Redactar mensaje
            </button>
            <label class="inline-flex items-center gap-1 text-[11px] font-semibold ${person.noContactar ? 'text-red-700' : 'text-slate-500'} cursor-pointer" title="El contacto pidió no recibir mensajes">
              <input type="checkbox" ${person.noContactar ? 'checked' : ''} onchange="UI.toggleNoContact('${role.key}', this.checked)" class="accent-red-600" /> No contactar
            </label>
          </div>
          <div class="px-4 py-2.5 bg-slate-50 flex items-center gap-2">
            <a href="${gUrl}" target="_blank" rel="noopener" class="flex-1 text-center py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition">
              <i class="fa-brands fa-google text-red-500 mr-1"></i>Google
            </a>
            <a href="${lUrl}" target="_blank" rel="noopener" class="flex-1 text-center py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold border border-sky-200 transition">
              <i class="fa-brands fa-linkedin mr-1"></i>Buscar LinkedIn
            </a>
          </div>
        </div>
      `;
    }).join('');
  },

  async handleFetchContactsForActiveCompany() {
    const company = Store.getById(Store.activeCompanyId);
    if (!company) return;

    const btn = document.getElementById('btnFetchContactsInside');
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Buscando…`;

    try {
      const result = await Services.AIService.findContactsForCompany(company);
      const refreshed = Store.getById(company.id);
      this.renderDetailModal(refreshed);
      this.renderAll();
      const message = `Búsqueda completada: ${result.contactsFound}/${Config.ROLE_DEFINITIONS.length} contactos con nombre verificado.`;
      this.toast(
        result.searchWarnings.length
          ? `${message} ${result.searchWarnings.join(' ')}`
          : message,
        result.searchWarnings.length ? 'warning' : result.contactsFound ? 'success' : 'info'
      );
    } catch (err) {
      this.toast(err.message || 'Error consultando encargados.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i> <span class="sm:hidden">Buscar contactos</span><span class="hidden sm:inline">Buscar decisores y encargados</span>`;
    }
  },

  saveActiveCompanyContacts() {
    const company = Store.getById(Store.activeCompanyId);
    if (!company) return;

    const updatedEncargados = {};
    Config.ROLE_DEFINITIONS.forEach(role => {
      const prev = { ...ContactFinder.emptyContact(), ...(company.encargados?.[role.key] || {}) };
      const val = field => document.getElementById(`role_${role.key}_${field}`).value.trim();
      const next = {
        nombre: val('nombre'),
        cargo: val('cargo'),
        telefono: val('telefono'),
        correo: val('correo'),
        linkedin: Services.SearchEngine.safeUrl(val('linkedin')),
        perfil: Services.SearchEngine.safeUrl(val('perfil'))
      };
      const changed = Object.keys(next).some(k => next[k] !== (prev[k] || ''));
      updatedEncargados[role.key] = {
        ...prev,
        ...next,
        // Lo editado a mano no se sobrescribe en búsquedas futuras.
        origen: changed ? 'manual' : prev.origen,
        confianza: changed ? '' : prev.confianza
      };
    });

    Store.updateCompany(company.id, { encargados: updatedEncargados });
    this.renderAll();
    this.toast(`Ficha de encargados guardada para ${company.empresa}.`, 'success');
  },

  /** Pasa un candidato alternativo a los campos de la ficha (se guarda con "Guardar"). */
  useCandidate(roleKey, idx) {
    const company = Store.getById(Store.activeCompanyId);
    const c = company?.encargados?.[roleKey]?.candidatos?.[idx];
    if (!c) return;
    const set = (field, value) => { document.getElementById(`role_${roleKey}_${field}`).value = value || ''; };
    set('nombre', c.nombre);
    set('cargo', c.cargo);
    set('linkedin', c.linkedin);
    set('telefono', '');
    set('correo', '');
    set('perfil', '');
    this.toast(`${c.nombre} cargado en la ficha. Presiona Guardar para confirmar.`, 'info');
  },

  editActiveCompany() {
    const id = Store.activeCompanyId;
    this.closeModal('detailModal');
    if (id) this.openCompanyModal(id);
  },

  // -------- Modales Auxiliares --------
  closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  },

  openAIModal() {
    document.getElementById('serperApiKeyInput').value = Store.aiSettings.serperApiKey || '';
    document.getElementById('tavilyApiKeyInput').value = Store.aiSettings.tavilyApiKey || '';
    document.getElementById('aiApiKeyInput').value = Store.aiSettings.apiKey || '';

    const modelSelect = document.getElementById('aiModelSelect');
    if (Array.isArray(Store.aiSettings.availableModels) && Store.aiSettings.availableModels.length) {
      modelSelect.innerHTML = Store.aiSettings.availableModels
        .map(m => `<option value="${this.escape(m)}">${this.escape(m)}</option>`)
        .join('');
    }
    modelSelect.value = Store.aiSettings.model || 'gemini-3.5-flash-lite';
    document.getElementById('aiUseSearchCheckbox').checked = !!Store.aiSettings.useSearch;
    document.getElementById('aiTestResult').classList.add('hidden');
    document.getElementById('aiModal').classList.remove('hidden');
  },

  toggleApiKeyVisibility() {
    const inp = document.getElementById('aiApiKeyInput');
    const eye = document.getElementById('eyeIcon');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    eye.className = inp.type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
  },

  async handleTestAI() {
    const btn = document.getElementById('btnTestAI');
    const box = document.getElementById('aiTestResult');
    const settings = {
      serperApiKey: document.getElementById('serperApiKeyInput').value.trim(),
      tavilyApiKey: document.getElementById('tavilyApiKeyInput').value.trim(),
      apiKey: document.getElementById('aiApiKeyInput').value.trim()
    };

    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin mr-1"></i>Probando...`;
    box.classList.add('hidden');

    try {
      const checks = await Services.AIService.testConnections(settings);
      box.className = 'rounded-lg p-3 text-xs font-medium border bg-emerald-50 text-emerald-800 border-emerald-200';
      box.innerHTML = `<i class="fa-solid fa-circle-check mr-1"></i>${checks.map(c => this.escape(c)).join(' &nbsp;|&nbsp; ')}`;
    } catch (err) {
      box.className = 'rounded-lg p-3 text-xs font-medium border bg-red-50 text-red-800 border-red-200';
      box.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1"></i>${this.escape(err.message)}`;
    } finally {
      box.classList.remove('hidden');
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-plug mr-1"></i>Probar conexiones`;
    }
  },

  saveAISettings() {
    Store.aiSettings.serperApiKey = document.getElementById('serperApiKeyInput').value.trim();
    Store.aiSettings.tavilyApiKey = document.getElementById('tavilyApiKeyInput').value.trim();
    Store.aiSettings.apiKey = document.getElementById('aiApiKeyInput').value.trim();
    Store.aiSettings.model = document.getElementById('aiModelSelect').value;
    Store.aiSettings.useSearch = document.getElementById('aiUseSearchCheckbox').checked;
    Store.saveAll();
    this.updateEngineIndicators();
    this.closeModal('aiModal');
    this.toast('Configuración de búsqueda e IA guardada.', 'success');
  },

  openCompanyModal(id = null) {
    const existing = id ? Store.getById(id) : null;
    document.getElementById('editCompanyId').value = existing ? existing.id : '';
    document.getElementById('companyModalTitle').innerHTML = existing
      ? `<i class="fa-solid fa-pen-to-square text-brand"></i> Editar Empresa`
      : `<i class="fa-solid fa-building-circle-arrow-right text-brand"></i> Nueva Empresa`;

    document.getElementById('companyFormFields').innerHTML = Store.schema.map(f => {
      const val = existing ? (existing[f.key] ?? '') : (f.key === 'estado' ? 'Nuevo' : '');
      const req = f.required ? 'required' : '';
      let fieldHtml = '';

      if (f.type === 'select_province') {
        const opts = Object.keys(Config.PROVINCES_CANTONS);
        fieldHtml = `<select name="${f.key}" ${req} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand">
          ${opts.map(p => `<option value="${p}" ${val === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>`;
      } else if (f.type === 'select_subsector') {
        const opts = [...Config.SUBSECTORS];
        if (val && !opts.includes(val)) opts.unshift(val);
        fieldHtml = `<select name="${f.key}" ${req} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand">
          ${opts.map(s => `<option value="${this.escape(s)}" ${val === s ? 'selected' : ''}>${this.escape(s)}</option>`).join('')}
        </select>`;
      } else if (f.type === 'select_state') {
        fieldHtml = `<select name="${f.key}" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand">
          ${Config.LEAD_STATES.map(st => `<option value="${st}" ${val === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>`;
      } else if (f.type === 'textarea') {
        fieldHtml = `<textarea name="${f.key}" rows="2" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand">${this.escape(val)}</textarea>`;
      } else {
        const typeAttr = ['date', 'number', 'email', 'url'].includes(f.type) ? f.type : 'text';
        fieldHtml = `<input type="${typeAttr}" name="${f.key}" value="${this.escape(val)}" ${req} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand" />`;
      }

      return `<div class="${f.type === 'textarea' ? 'sm:col-span-2' : ''}">
        <label class="block text-xs font-semibold text-slate-600 mb-1">${this.escape(f.label)} ${f.required ? '<span class="text-red-500">*</span>' : ''}</label>
        ${fieldHtml}
      </div>`;
    }).join('');

    document.getElementById('companyModal').classList.remove('hidden');
  },

  handleSaveCompany(e) {
    e.preventDefault();
    const fd = new FormData(document.getElementById('companyForm'));
    const editId = document.getElementById('editCompanyId').value;
    const record = {};
    Store.schema.forEach(f => {
      record[f.key] = String(fd.get(f.key) ?? '').trim();
    });

    if (editId) {
      Store.updateCompany(editId, record);
      this.toast('Empresa actualizada.', 'success');
    } else {
      const created = Store.addCompany(record);
      if (!created) {
        this.toast('Ya existe una empresa con ese nombre.', 'warning');
        return;
      }
      this.toast('Empresa agregada correctamente.', 'success');
    }

    this.closeModal('companyModal');
    this.renderAll();
  },

  handleDeleteCompany(id) {
    this.openDeleteModal([id]);
  },

  // -------- Selección múltiple --------
  renderSelectionState() {
    const n = Store.selectedIds.size;
    document.getElementById('bulkBar').classList.toggle('hidden', n === 0);
    document.getElementById('bulkCount').textContent = n;
    document.getElementById('blocklistCount').textContent = Store.blocklist.length;
  },

  toggleSelect(id, checked) {
    if (checked) Store.selectedIds.add(id); else Store.selectedIds.delete(id);
    this.renderAll();
  },

  toggleSelectPage(checked) {
    Store.getPaginated().items.forEach(c => {
      if (checked) Store.selectedIds.add(c.id); else Store.selectedIds.delete(c.id);
    });
    this.renderAll();
  },

  clearSelection() {
    Store.selectedIds.clear();
    this.renderAll();
  },

  // -------- Eliminar con motivo, descarte y deshacer --------
  openDeleteModal(ids) {
    const targets = ids.map(id => Store.getById(id)).filter(Boolean);
    if (!targets.length) return;
    this._pendingDeleteIds = targets.map(c => c.id);
    const n = targets.length;
    document.getElementById('deleteModalTitle').innerHTML =
      `<i class="fa-solid fa-trash-can text-red-400"></i> Eliminar ${n === 1 ? 'empresa' : `${n} empresas`}`;
    document.getElementById('deleteModalList').innerHTML = targets.slice(0, 8)
      .map(c => `<li class="truncate"><i class="fa-solid fa-building text-slate-400 text-xs mr-1.5"></i>${this.escape(c.empresa)}</li>`)
      .join('') + (n > 8 ? `<li class="text-slate-500 text-xs">… y ${n - 8} más</li>` : '');
    document.getElementById('deleteReason').value = Config.DISCARD_REASONS[0].key;
    document.getElementById('deleteConfirmBtn').textContent = n === 1 ? 'Eliminar' : `Eliminar ${n}`;
    this.onDeleteReasonChange();
    document.getElementById('deleteModal').classList.remove('hidden');
  },

  onDeleteReasonChange() {
    const reason = Config.DISCARD_REASONS.find(r => r.key === document.getElementById('deleteReason').value);
    const box = document.getElementById('deleteBlock');
    // Un duplicado no se bloquea: bloquearía también a la empresa que se conserva.
    box.checked = !!reason?.block;
    box.disabled = !reason?.block;
  },

  confirmDelete() {
    const ids = this._pendingDeleteIds || [];
    const reason = Config.DISCARD_REASONS.find(r => r.key === document.getElementById('deleteReason').value);
    const bloquear = document.getElementById('deleteBlock').checked;
    const receipt = Store.removeCompanies(ids, { motivo: reason?.label || '', bloquear });
    this.closeModal('deleteModal');
    if (!receipt) return;
    if (!Store.activeCompanyId) this.closeModal('detailModal');
    this.renderAll();
    const n = receipt.removed.length;
    const label = n === 1 ? `"${receipt.removed[0].company.empresa}" eliminada` : `${n} empresas eliminadas`;
    this.toast(`${label}${bloquear ? ' y descartada(s) de futuras búsquedas' : ''}.`, 'info', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          Store.restoreRemoval(receipt);
          this.renderAll();
          this.toast(n === 1 ? 'Empresa restaurada.' : `${n} empresas restauradas.`, 'success');
        }
      }
    });
  },

  // -------- Contactos equivocados dentro de la ficha --------
  /** Vacía un rol. Si venía de LinkedIn, ese perfil no se vuelve a sugerir para esta empresa. */
  clearRoleContact(roleKey) {
    const company = Store.getById(Store.activeCompanyId);
    if (!company) return;
    const prev = { ...ContactFinder.emptyContact(), ...(company.encargados?.[roleKey] || {}) };
    const block = prev.linkedin ? Store.blockProfile(company, { linkedin: prev.linkedin, nombre: prev.nombre, roleKey }) : null;
    Store.updateCompany(company.id, {
      encargados: { ...company.encargados, [roleKey]: { ...ContactFinder.emptyContact(), candidatos: prev.candidatos } }
    });
    this.renderDetailModal(Store.getById(company.id));
    this.renderAll();
    const role = Config.ROLE_DEFINITIONS.find(r => r.key === roleKey);
    this.toast(`${role?.shortLabel || 'Contacto'} limpiado${block ? '; ese perfil no se volverá a sugerir' : ''}.`, 'info', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          if (block) Store.unblock(block.id);
          const current = Store.getById(company.id);
          if (!current) return;
          Store.updateCompany(company.id, { encargados: { ...current.encargados, [roleKey]: prev } });
          if (Store.activeCompanyId === company.id) this.renderDetailModal(Store.getById(company.id));
          this.renderAll();
        }
      }
    });
  },

  /** Quita un candidato alternativo y lo descarta para esta empresa. */
  discardCandidate(roleKey, idx) {
    const company = Store.getById(Store.activeCompanyId);
    const contact = company?.encargados?.[roleKey];
    const cand = contact?.candidatos?.[idx];
    if (!cand) return;
    const block = Store.blockProfile(company, { linkedin: cand.linkedin, nombre: cand.nombre, roleKey });
    const candidatos = contact.candidatos.filter((_, i) => i !== idx);
    Store.updateCompany(company.id, { encargados: { ...company.encargados, [roleKey]: { ...contact, candidatos } } });
    this.renderDetailModal(Store.getById(company.id));
    this.toast(`${cand.nombre} descartado para ${company.empresa}.`, 'info', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          if (block) Store.unblock(block.id);
          const current = Store.getById(company.id);
          if (!current) return;
          const c = current.encargados[roleKey];
          const restored = [...c.candidatos];
          restored.splice(idx, 0, cand);
          Store.updateCompany(company.id, { encargados: { ...current.encargados, [roleKey]: { ...c, candidatos: restored } } });
          if (Store.activeCompanyId === company.id) this.renderDetailModal(Store.getById(company.id));
        }
      }
    });
  },

  // -------- Lista de descartados --------
  openBlocklistModal() {
    this.renderBlocklist();
    document.getElementById('blocklistModal').classList.remove('hidden');
  },

  renderBlocklist() {
    const body = document.getElementById('blocklistBody');
    const list = [...Store.blocklist].reverse();
    if (!list.length) {
      body.innerHTML = `<p class="text-sm text-slate-500 text-center py-8">No hay nada descartado.</p>`;
      return;
    }
    const roleLabel = key => Config.ROLE_DEFINITIONS.find(r => r.key === key)?.shortLabel || '';
    body.innerHTML = `<ul class="divide-y divide-slate-100">${list.map(b => `
      <li class="py-2.5 flex items-start gap-3">
        <span class="shrink-0 mt-0.5 px-1.5 py-px rounded text-[10px] font-bold uppercase ${b.tipo === 'perfil' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-700'}">${b.tipo === 'perfil' ? 'Contacto' : 'Empresa'}</span>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-slate-800 truncate">
            ${b.tipo === 'perfil'
              ? `${this.escape(b.nombre || b.linkedin)} <span class="font-normal text-slate-500">· ${this.escape(roleLabel(b.rol))} en ${this.escape(b.empresa)}</span>`
              : this.escape(b.empresa)}
          </p>
          <p class="text-[11px] text-slate-500 truncate">${this.escape(b.motivo || 'Sin motivo')} · ${this.escape(b.fecha || '')}${b.dominio ? ` · ${this.escape(b.dominio)}` : ''}</p>
        </div>
        <button onclick="UI.handleUnblock('${b.id}')" class="shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold text-sky-700 hover:bg-sky-50 border border-sky-200 cursor-pointer">Restaurar</button>
      </li>`).join('')}</ul>`;
  },

  handleUnblock(blockId) {
    Store.unblock(blockId);
    this.renderBlocklist();
    this.renderSelectionState();
    this.toast('Restaurado: puede volver a aparecer en las búsquedas.', 'success');
  },

  handleClearBlocklist() {
    if (!Store.blocklist.length) return;
    if (!confirm(`¿Vaciar la lista de descartados (${Store.blocklist.length})? Todo podrá volver a aparecer en las búsquedas.`)) return;
    Store.clearBlocklist();
    this.renderBlocklist();
    this.renderSelectionState();
  },

  openFieldsModal() {
    this.renderFieldsList();
    document.getElementById('fieldsModal').classList.remove('hidden');
  },

  renderFieldsList() {
    document.getElementById('fieldsList').innerHTML = Store.schema.map((f, idx) => `
      <label class="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-mist cursor-pointer">
        <div class="flex items-center gap-2">
          <input type="checkbox" ${f.visible ? 'checked' : ''} ${f.locked ? 'disabled' : ''} onchange="UI.toggleField(${idx})" class="w-4 h-4 accent-brand rounded" />
          <span class="text-sm font-medium text-slate-800">${this.escape(f.label)}</span>
        </div>
        ${f.custom ? `<button type="button" onclick="UI.removeCustomField(event, ${idx})" class="text-slate-400 hover:text-red-500 text-xs cursor-pointer"><i class="fa-solid fa-trash"></i></button>` : ''}
      </label>
    `).join('');
  },

  toggleField(idx) {
    Store.schema[idx].visible = !Store.schema[idx].visible;
    Store.saveAll();
    this.renderAll();
  },

  handleAddCustomField() {
    const label = document.getElementById('newFieldLabel').value.trim();
    const type = document.getElementById('newFieldType').value;
    if (!label) return;

    const key = 'custom_' + label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_');
    if (Store.schema.some(f => f.key === key)) {
      this.toast('Ya existe un campo con ese nombre.', 'warning');
      return;
    }

    Store.schema.push({ key, label, type, visible: true, custom: true });
    document.getElementById('newFieldLabel').value = '';
    Store.saveAll();
    this.renderFieldsList();
    this.renderAll();
    this.toast(`Campo "${label}" agregado.`, 'success');
  },

  removeCustomField(e, idx) {
    e.preventDefault();
    e.stopPropagation();
    const f = Store.schema[idx];
    if (confirm(`¿Eliminar el campo "${f.label}"?`)) {
      Store.schema.splice(idx, 1);
      Store.saveAll();
      this.renderFieldsList();
      this.renderAll();
    }
  }
};
