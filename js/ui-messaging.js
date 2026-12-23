/* Provintec Prospect Finder — UI de mensajería
 * Redactar mensaje, historial de contactos, "No contactar" y editor de plantillas.
 * Extiende el objeto UI. Depende de: Config, Store, Messaging, ContactFinder, UI.
 */
'use strict';

Object.assign(UI, {
  _compose: null,

  // ==================== Redactar mensaje ====================

  /** Contacto del rol tomando lo que esté escrito en la ficha (aunque no se haya guardado). */
  _composeContact(company, roleKey) {
    const saved = { ...ContactFinder.emptyContact(), ...(company.encargados?.[roleKey] || {}) };
    const read = field => document.getElementById(`role_${roleKey}_${field}`)?.value?.trim();
    ['nombre', 'cargo', 'telefono', 'correo', 'linkedin'].forEach(f => {
      const v = read(f);
      if (v !== undefined) saved[f] = v;
    });
    return saved;
  },

  openComposer(roleKey) {
    const company = Store.getById(Store.activeCompanyId);
    if (!company) return;
    // Sin datos del asesor no se puede firmar: se piden primero y luego se abre el mensaje.
    const missing = Store.missingProfileFields();
    if (missing.length) {
      this.openAdvisorModal({
        notice: `Antes de redactar, completa: ${missing.join(', ')}.`,
        onSaved: () => this.openComposer(roleKey)
      });
      return;
    }
    const contact = this._composeContact(company, roleKey);
    this._compose = {
      companyId: company.id,
      roleKey,
      contact,
      channel: Messaging.suggestChannel(contact, company),
      templateId: ''
    };
    this.renderComposer({ resetTemplate: true });
    document.getElementById('composerModal').classList.remove('hidden');
  },

  renderComposer({ resetTemplate = false } = {}) {
    const st = this._compose;
    const company = Store.getById(st.companyId);
    const role = Config.ROLE_DEFINITIONS.find(r => r.key === st.roleKey);
    const ch = Messaging.channel(st.channel);
    const dest = Messaging.destinationFor(st.channel, st.contact, company);

    document.getElementById('composerWho').textContent =
      `${st.contact.nombre || 'Sin nombre'} · ${st.contact.cargo || role.label} · ${company.empresa}`;

    // Canales
    document.getElementById('composerChannels').innerHTML = Config.CHANNELS.map((c, i) => {
      const d = Messaging.destinationFor(c.key, st.contact, company);
      const active = c.key === st.channel;
      return `
        <button type="button" onclick="UI.onComposerChannel('${c.key}')" class="text-left rounded-lg border px-3 py-2 transition cursor-pointer ${active ? 'border-brand bg-brand-50 ring-2 ring-brand/40' : 'border-slate-200 hover:bg-slate-50'}">
          <span class="flex items-center gap-1.5 text-sm font-bold ${d.ok ? 'text-slate-800' : 'text-slate-400'}">
            <i class="${c.icon}"></i> ${i + 1}. ${c.label}
            <i class="fa-solid ${d.ok ? 'fa-circle-check text-emerald-500' : 'fa-circle-xmark text-slate-300'} text-xs ml-auto"></i>
          </span>
          <span class="block text-[10px] truncate ${d.ok ? 'text-slate-500' : 'text-slate-400'}" title="${this.escape(d.ok ? d.label : d.reason)}">${this.escape(d.ok ? d.label : d.reason)}</span>
        </button>`;
    }).join('');

    // Plantillas del canal y rol
    const templates = Messaging.templatesFor(st.channel, st.roleKey);
    if (resetTemplate || !templates.some(t => t.id === st.templateId)) {
      st.templateId = templates[0]?.id || '';
    }
    document.getElementById('composerTemplate').innerHTML = templates.length
      ? templates.map(t => `<option value="${t.id}" ${t.id === st.templateId ? 'selected' : ''}>${this.escape(t.nombre)}${t.roles?.length ? '' : ' (general)'}</option>`).join('')
      : '<option value="">No hay plantillas para este canal</option>';
    document.getElementById('composerSubjectWrap').classList.toggle('hidden', !ch.hasSubject);
    if (resetTemplate) this._applyComposerTemplate();

    // Alertas
    const alerts = [];
    if (st.contact.noContactar) {
      alerts.push(['red', 'fa-ban', 'Este contacto está marcado como "No contactar". No se puede registrar un envío.']);
    }
    if (!dest.ok) alerts.push(['slate', 'fa-circle-info', `${ch.label}: ${dest.reason} Puedes copiar el mensaje igualmente.`]);
    if (dest.generic) alerts.push(['amber', 'fa-envelope', 'Se usará el correo general de la empresa: el mensaje puede no llegar a esta persona.']);
    const recent = Messaging.recentContact(company, st.roleKey);
    if (recent) {
      alerts.push(['amber', 'fa-clock', `Ya le escribiste por ${Messaging.channel(recent.canal).label} ${recent.days === 0 ? 'hoy' : `hace ${recent.days} día(s)`}.`]);
    }
    if (st.missing?.length) {
      alerts.push(['amber', 'fa-triangle-exclamation', `Faltan datos para: ${st.missing.map(m => `{${m}}`).join(', ')}. Revisa el texto antes de enviarlo.`]);
    }
    const palette = {
      red: 'bg-red-50 border-red-200 text-red-800',
      amber: 'bg-amber-50 border-amber-200 text-amber-900',
      slate: 'bg-slate-50 border-slate-200 text-slate-700'
    };
    document.getElementById('composerAlerts').innerHTML = alerts.map(([color, icon, text]) =>
      `<div class="rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${palette[color]}"><i class="fa-solid ${icon} mt-0.5"></i><span>${this.escape(text)}</span></div>`
    ).join('');
    document.getElementById('composerRegisterBtn').disabled = !!st.contact.noContactar;

    // Historial con este contacto
    const history = Messaging.activitiesFor(company, st.roleKey).slice(0, 3);
    document.getElementById('composerHistory').innerHTML = history.length ? `
      <p class="text-[11px] font-bold text-slate-500 uppercase mb-1">Últimos contactos con este rol</p>
      <ul class="text-xs text-slate-600 space-y-1">${history.map(a => `
        <li><i class="${Messaging.channel(a.canal).icon} text-slate-400 mr-1"></i>${this.escape(Messaging.formatDate(a.fecha))} · ${this.escape(a.asunto || a.cuerpo.slice(0, 70))}</li>`).join('')}
      </ul>` : '';

    this.updateComposerCounter();
  },

  _applyComposerTemplate() {
    const st = this._compose;
    const company = Store.getById(st.companyId);
    const tpl = Store.templates.find(t => t.id === st.templateId);
    const ctx = Messaging.buildContext(company, st.roleKey, st.contact);
    const subject = Messaging.render(tpl?.asunto || '', ctx);
    const body = Messaging.render(tpl?.cuerpo || '', ctx);
    // {saludo} y {firma} nunca quedan vacíos; el resto se avisa.
    st.missing = [...new Set([...subject.missing, ...body.missing])];
    document.getElementById('composerSubject').value = subject.text;
    document.getElementById('composerBody').value = body.text;
  },

  onComposerChannel(key) {
    this._compose.channel = key;
    this.renderComposer({ resetTemplate: true });
  },

  onComposerTemplate(id) {
    this._compose.templateId = id;
    this._applyComposerTemplate();
    this.renderComposer();
  },

  updateComposerCounter() {
    const ch = Messaging.channel(this._compose?.channel);
    const len = document.getElementById('composerBody').value.length;
    const counter = document.getElementById('composerCounter');
    counter.textContent = ch.maxLength ? `${len} / ${ch.maxLength}` : `${len} caracteres`;
    counter.className = `text-[11px] ${ch.maxLength && len > ch.maxLength ? 'text-red-600 font-bold' : 'text-slate-500'}`;
    document.getElementById('composerLengthNote').textContent = ch.lengthNote || '';
  },

  _composerText() {
    const ch = Messaging.channel(this._compose.channel);
    const subject = document.getElementById('composerSubject').value.trim();
    const body = document.getElementById('composerBody').value.trim();
    return { subject: ch.hasSubject ? subject : '', body };
  },

  async copyComposer() {
    const { subject, body } = this._composerText();
    const text = subject ? `Asunto: ${subject}\n\n${body}` : body;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Respaldo para navegadores que bloquean el portapapeles en archivos locales.
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    this.toast('Mensaje copiado al portapapeles.', 'success');
  },

  registerComposer() {
    const st = this._compose;
    if (st.contact.noContactar) return;
    const company = Store.getById(st.companyId);
    const { subject, body } = this._composerText();
    if (!body) {
      this.toast('El mensaje está vacío.', 'warning');
      return;
    }
    const ch = Messaging.channel(st.channel);
    if (ch.maxLength && body.length > ch.maxLength &&
      !confirm(`El mensaje tiene ${body.length} caracteres y ${ch.label} admite unos ${ch.maxLength}. ¿Registrarlo de todas formas?`)) {
      return;
    }
    const dest = Messaging.destinationFor(st.channel, st.contact, company);
    const result = Store.addActivity(company.id, {
      tipo: 'mensaje',
      canal: st.channel,
      rol: st.roleKey,
      contacto: st.contact.nombre || '',
      destino: dest.ok ? dest.value : '',
      plantillaId: st.templateId,
      asunto: subject,
      cuerpo: body,
      estado: 'registrado'
    });
    this.closeModal('composerModal');
    if (Store.activeCompanyId === company.id) this.renderDetailModal(Store.getById(company.id));
    this.renderAll();
    const movedState = result.prevEstado === 'Nuevo';
    this.toast(`Envío por ${ch.label} registrado${movedState ? '; estado cambiado a "Contactado"' : ''}.`, 'success', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          const receipt = Store.removeActivity(company.id, result.entry.id);
          if (movedState && receipt) Store.updateCompany(company.id, { estado: result.prevEstado });
          if (Store.activeCompanyId === company.id) this.renderDetailModal(Store.getById(company.id));
          this.renderAll();
        }
      }
    });
  },

  // ==================== Historial y "No contactar" ====================

  renderActivity(company) {
    const box = document.getElementById('detailActivity');
    if (!box) return;
    const list = Messaging.activitiesFor(company);
    if (!list.length) {
      box.innerHTML = `<p class="text-xs text-slate-500 px-4 py-3">Aún no hay contactos registrados. Usa <strong>Redactar mensaje</strong> en la tarjeta de un contacto.</p>`;
      return;
    }
    const roleLabel = key => Config.ROLE_DEFINITIONS.find(r => r.key === key)?.shortLabel || '';
    box.innerHTML = `<ul class="divide-y divide-slate-100">${list.map(a => `
      <li class="px-4 py-2.5 flex items-start gap-3">
        <i class="${Messaging.channel(a.canal).icon} text-slate-500 mt-1"></i>
        <div class="flex-1 min-w-0">
          <p class="text-xs font-semibold text-slate-800 truncate">${this.escape(a.contacto || roleLabel(a.rol))} <span class="font-normal text-slate-500">· ${this.escape(roleLabel(a.rol))} · ${this.escape(Messaging.formatDate(a.fecha))}</span></p>
          <p class="text-[11px] text-slate-600 truncate" title="${this.escape(a.cuerpo)}">${this.escape(a.asunto ? `${a.asunto} — ` : '')}${this.escape(a.cuerpo.slice(0, 140))}</p>
        </div>
        <button type="button" onclick="UI.deleteActivity('${a.id}')" class="w-6 h-6 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" title="Eliminar del historial"><i class="fa-solid fa-trash-can text-[11px]"></i></button>
      </li>`).join('')}</ul>`;
  },

  deleteActivity(activityId) {
    const companyId = Store.activeCompanyId;
    const receipt = Store.removeActivity(companyId, activityId);
    if (!receipt) return;
    this.renderDetailModal(Store.getById(companyId));
    this.toast('Registro eliminado del historial.', 'info', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          Store.restoreActivity(companyId, receipt);
          if (Store.activeCompanyId === companyId) this.renderDetailModal(Store.getById(companyId));
        }
      }
    });
  },

  toggleNoContact(roleKey, checked) {
    const company = Store.getById(Store.activeCompanyId);
    if (!company) return;
    const current = company.encargados[roleKey];
    Store.updateCompany(company.id, {
      encargados: { ...company.encargados, [roleKey]: { ...current, noContactar: checked ? 'si' : '' } }
    });
    this.renderDetailModal(Store.getById(company.id));
    const role = Config.ROLE_DEFINITIONS.find(r => r.key === roleKey);
    this.toast(checked
      ? `${current.nombre || role.shortLabel}: marcado como "No contactar".`
      : `${current.nombre || role.shortLabel}: se puede contactar de nuevo.`, 'info');
  },

  // ==================== Plantillas y firma ====================

  // ==================== Info asesor ====================

  _advisorAfterSave: null,

  openAdvisorModal({ notice = '', onSaved = null } = {}) {
    const me = Store.userProfile;
    const co = Config.COMPANY_INFO;
    this._advisorAfterSave = onSaved;
    document.getElementById('advNombre').value = me.nombre || '';
    document.getElementById('advCargo').value = me.cargo || '';
    document.getElementById('advWhatsapp').value = me.whatsapp || '';
    document.getElementById('advCorreo').value = me.correo || '';
    document.getElementById('advLinkedin').value = me.linkedin || '';
    const noticeEl = document.getElementById('advisorNotice');
    noticeEl.textContent = notice;
    noticeEl.classList.toggle('hidden', !notice);
    const link = (url, text) => `<a href="${this.escape(url)}" target="_blank" rel="noopener" class="text-brand hover:underline">${this.escape(text)}</a>`;
    document.getElementById('advisorCompany').innerHTML = [
      `<p><i class="fa-solid fa-building w-4 text-slate-400"></i> ${this.escape(co.nombre)}</p>`,
      co.web ? `<p><i class="fa-solid fa-globe w-4 text-slate-400"></i> ${link(co.web, co.web.replace(/^https?:\/\//, ''))}</p>` : '',
      co.linkedin ? `<p><i class="fa-brands fa-linkedin w-4 text-slate-400"></i> ${link(co.linkedin, co.linkedin.replace(/^https?:\/\/(www\.)?/, ''))}</p>` : '',
      co.telefono ? `<p><i class="fa-solid fa-phone w-4 text-slate-400"></i> ${this.escape(co.telefono)}</p>` : ''
    ].join('');
    ['advNombre', 'advCargo', 'advWhatsapp', 'advCorreo'].forEach(id => {
      document.getElementById(id).oninput = () => this._renderSignaturePreview();
    });
    this._renderSignaturePreview();
    document.getElementById('advisorModal').classList.remove('hidden');
    document.getElementById(Store.missingProfileFields().length ? 'advNombre' : 'advCargo').focus();
  },

  _advisorForm() {
    return {
      nombre: document.getElementById('advNombre').value.trim().replace(/\s+/g, ' '),
      cargo: document.getElementById('advCargo').value.trim(),
      whatsapp: document.getElementById('advWhatsapp').value.trim(),
      correo: document.getElementById('advCorreo').value.trim().toLowerCase(),
      linkedin: Services.SearchEngine.safeUrl(document.getElementById('advLinkedin').value.trim())
    };
  },

  _renderSignaturePreview() {
    const form = this._advisorForm();
    const real = Store.userProfile;
    Store.userProfile = { ...real, ...form };
    const { firma } = Messaging.buildContext({ empresa: '' }, '', {});
    Store.userProfile = real;
    document.getElementById('advisorSignature').textContent = firma || '—';
  },

  closeAdvisorModal() {
    this._advisorAfterSave = null;
    this.closeModal('advisorModal');
  },

  saveAdvisor() {
    const form = this._advisorForm();
    const errors = [];
    if (!form.nombre || form.nombre.split(' ').length < 2) errors.push('escribe tu nombre y apellido');
    if (!form.cargo) errors.push('indica tu cargo');
    if (!Messaging.isMobileCR(form.whatsapp)) errors.push('el WhatsApp debe ser un celular de Costa Rica (8 dígitos, empieza con 6, 7 u 8)');
    if (form.correo && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(form.correo)) errors.push('revisa el correo');
    const rawLinkedin = document.getElementById('advLinkedin').value.trim();
    if (rawLinkedin && !/linkedin\.com\/in\//i.test(form.linkedin)) errors.push('el LinkedIn debe ser un perfil (linkedin.com/in/...)');
    if (errors.length) {
      const noticeEl = document.getElementById('advisorNotice');
      noticeEl.textContent = `Para guardar: ${errors.join('; ')}.`;
      noticeEl.classList.remove('hidden');
      return;
    }
    // Formato uniforme del WhatsApp: 8888-8888
    const d = Messaging.crDigits(form.whatsapp);
    form.whatsapp = `${d.slice(0, 4)}-${d.slice(4)}`;
    Store.saveUserProfile(form);
    const next = this._advisorAfterSave;
    this._advisorAfterSave = null;
    this.closeModal('advisorModal');
    this.updateAdvisorIndicator();
    this.toast('Info asesor guardada.', 'success');
    if (next) next();
  },

  updateAdvisorIndicator() {
    const dot = document.getElementById('advisorStatusDot');
    if (!dot) return;
    const complete = !Store.missingProfileFields().length;
    dot.className = `fa-solid fa-circle text-[8px] ${complete ? 'text-emerald-400' : 'text-amber-400'}`;
    dot.parentElement.title = complete ? 'Info asesor completa' : `Falta: ${Store.missingProfileFields().join(', ')}`;
  },

  openTemplatesModal() {
    document.getElementById('tplCanal').innerHTML = Config.CHANNELS
      .map(c => `<option value="${c.key}">${c.label}</option>`).join('');
    document.getElementById('tplVariables').innerHTML = Config.TEMPLATE_VARIABLES.map(v =>
      `<button type="button" onmousedown="event.preventDefault()" onclick="UI.insertTemplateVariable('${v.key}')" title="${this.escape(v.label)}" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-brand-50 border border-slate-200 text-[11px] font-mono text-slate-700 cursor-pointer">{${v.key}}</button>`
    ).join('');
    this.renderTemplatesList();
    this.editTemplate(Store.templates[0]?.id || null);
    document.getElementById('templatesModal').classList.remove('hidden');
  },

  renderTemplatesList() {
    const activeId = document.getElementById('tplId').value;
    const roleLabel = key => Config.ROLE_DEFINITIONS.find(r => r.key === key)?.shortLabel || key;
    document.getElementById('templatesList').innerHTML = Config.CHANNELS.map(ch => {
      const list = Store.templates.filter(t => t.canal === ch.key);
      return `
        <div>
          <p class="text-[11px] font-bold text-slate-500 uppercase mb-1"><i class="${ch.icon} mr-1"></i>${ch.label}</p>
          ${list.length ? `<ul class="space-y-1">${list.map(t => `
            <li>
              <button type="button" onclick="UI.editTemplate('${t.id}')" class="w-full text-left px-3 py-1.5 rounded-lg border text-xs transition cursor-pointer ${t.id === activeId ? 'border-brand bg-brand-50 font-bold' : 'border-slate-200 hover:bg-slate-50'}">
                <span class="block truncate">${this.escape(t.nombre)}</span>
                <span class="block text-[10px] text-slate-500 truncate">${t.roles?.length ? t.roles.map(roleLabel).join(', ') : 'Todos los roles'}</span>
              </button>
            </li>`).join('')}</ul>` : '<p class="text-[11px] text-slate-400">Sin plantillas.</p>'}
        </div>`;
    }).join('');
  },

  editTemplate(id) {
    const t = Store.templates.find(x => x.id === id) || { id: '', nombre: '', canal: 'correo', roles: [], asunto: '', cuerpo: '' };
    document.getElementById('tplId').value = t.id;
    document.getElementById('tplNombre').value = t.nombre;
    document.getElementById('tplCanal').value = t.canal;
    document.getElementById('tplAsunto').value = t.asunto || '';
    document.getElementById('tplCuerpo').value = t.cuerpo || '';
    document.getElementById('tplRoles').innerHTML = Config.ROLE_DEFINITIONS.map(r => `
      <label class="inline-flex items-center gap-1 cursor-pointer">
        <input type="checkbox" value="${r.key}" ${t.roles?.includes(r.key) ? 'checked' : ''} class="accent-brand" /> ${this.escape(r.shortLabel)}
      </label>`).join('');
    document.getElementById('tplDeleteBtn').classList.toggle('invisible', !t.id);
    this.onTemplateChannelChange();
    this.renderTemplatesList();
  },

  onTemplateChannelChange() {
    const ch = Messaging.channel(document.getElementById('tplCanal').value);
    document.getElementById('tplAsuntoWrap').classList.toggle('hidden', !ch.hasSubject);
  },

  _templateFromForm() {
    return {
      id: document.getElementById('tplId').value,
      nombre: document.getElementById('tplNombre').value,
      canal: document.getElementById('tplCanal').value,
      roles: [...document.querySelectorAll('#tplRoles input:checked')].map(i => i.value),
      asunto: document.getElementById('tplAsunto').value,
      cuerpo: document.getElementById('tplCuerpo').value
    };
  },

  newTemplate() {
    this.editTemplate(null);
    document.getElementById('tplNombre').focus();
  },

  saveTemplate() {
    const tpl = this._templateFromForm();
    if (!tpl.cuerpo.trim()) {
      this.toast('La plantilla necesita un mensaje.', 'warning');
      return;
    }
    const saved = Store.saveTemplate(tpl);
    this.editTemplate(saved.id);
    this.toast(`Plantilla "${saved.nombre}" guardada.`, 'success');
  },

  duplicateTemplate() {
    const tpl = this._templateFromForm();
    const saved = Store.saveTemplate({ ...tpl, id: '', nombre: `${tpl.nombre || 'Plantilla'} (copia)` });
    this.editTemplate(saved.id);
    this.toast('Plantilla duplicada.', 'success');
  },

  deleteTemplate() {
    const id = document.getElementById('tplId').value;
    const tpl = Store.templates.find(t => t.id === id);
    if (!tpl) return;
    const idx = Store.templates.indexOf(tpl);
    Store.deleteTemplate(id);
    this.editTemplate(Store.templates[0]?.id || null);
    this.toast(`Plantilla "${tpl.nombre}" eliminada.`, 'info', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          Store.templates.splice(Math.min(idx, Store.templates.length), 0, tpl);
          Store.saveAll();
          if (!document.getElementById('templatesModal').classList.contains('hidden')) this.editTemplate(tpl.id);
        }
      }
    });
  },

  restoreDefaultTemplates() {
    if (!confirm('¿Restaurar las plantillas originales? Se perderán las plantillas creadas o editadas.')) return;
    Store.restoreDefaultTemplates();
    this.editTemplate(Store.templates[0]?.id || null);
    this.toast('Plantillas originales restauradas.', 'info');
  },

  /** Inserta {variable} donde esté el cursor (asunto o mensaje). */
  insertTemplateVariable(key) {
    const active = document.activeElement;
    const target = active?.id === 'tplAsunto' ? active : document.getElementById('tplCuerpo');
    const token = `{${key}}`;
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? target.value.length;
    target.value = target.value.slice(0, start) + token + target.value.slice(end);
    target.focus();
    target.setSelectionRange(start + token.length, start + token.length);
  }
});
