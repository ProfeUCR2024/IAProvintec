/* Provintec Prospect Finder — Mensajería (lógica, sin interfaz)
 * Plantillas con variables, destino por canal, canal sugerido y registro de envíos.
 * En la fase 3 se agregan los "adaptadores" que abren Outlook, LinkedIn y WhatsApp;
 * en la versión de escritorio, el envío automático por Microsoft Graph.
 * Depende de: Config, Store.
 */
'use strict';

const Messaging = {
  channel(key) {
    return Config.CHANNELS.find(c => c.key === key) || Config.CHANNELS[0];
  },

  // ---------------- Destinos ----------------

  /** Dígitos nacionales (8) de un teléfono de Costa Rica, o ''. */
  crDigits(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    const national = digits.length === 11 && digits.startsWith('506') ? digits.slice(3) : digits;
    return national.length === 8 ? national : '';
  },

  /** En Costa Rica los celulares empiezan con 6, 7 u 8; los fijos con 2 o 4. */
  isMobileCR(phone) {
    return /^[678]/.test(this.crDigits(phone));
  },

  /**
   * Destino de un canal para un contacto: { ok, value, label, reason }.
   * El correo cae al correo general de la empresa si el contacto no tiene uno propio.
   */
  destinationFor(channelKey, contact, company) {
    if (channelKey === 'correo') {
      if (contact?.correo) return { ok: true, value: contact.correo, label: contact.correo };
      if (company?.correo) return { ok: true, value: company.correo, label: `${company.correo} (correo general)`, generic: true };
      return { ok: false, reason: 'Sin correo del contacto ni de la empresa.' };
    }
    if (channelKey === 'linkedin') {
      if (/linkedin\.com\/in\//i.test(contact?.linkedin || '')) return { ok: true, value: contact.linkedin, label: 'Perfil de LinkedIn' };
      return { ok: false, reason: 'Sin perfil de LinkedIn.' };
    }
    if (channelKey === 'whatsapp') {
      if (contact?.telefono && this.isMobileCR(contact.telefono)) {
        return { ok: true, value: `506${this.crDigits(contact.telefono)}`, label: contact.telefono };
      }
      if (contact?.telefono) return { ok: false, reason: `${contact.telefono} parece un teléfono fijo.` };
      return { ok: false, reason: 'Sin número celular del contacto.' };
    }
    return { ok: false, reason: 'Canal desconocido.' };
  },

  /**
   * Canal sugerido según la prioridad correo → LinkedIn → WhatsApp, aplicada primero a los
   * canales que llegan directo a la persona. El correo general de la empresa queda de último.
   */
  suggestChannel(contact, company) {
    const dests = Config.CHANNELS.map(c => ({ key: c.key, d: this.destinationFor(c.key, contact, company) }));
    const direct = dests.find(x => x.d.ok && !x.d.generic);
    const any = dests.find(x => x.d.ok);
    return (direct || any || { key: Config.CHANNELS[0].key }).key;
  },

  // ---------------- Plantillas ----------------

  templatesFor(channelKey, roleKey) {
    const list = Store.templates.filter(t => t.canal === channelKey);
    // Primero las específicas del rol, luego las generales.
    const specific = list.filter(t => t.roles?.includes(roleKey));
    const general = list.filter(t => !t.roles?.length);
    return [...specific, ...general];
  },

  buildContext(company, roleKey, contact) {
    const role = Config.ROLE_DEFINITIONS.find(r => r.key === roleKey);
    const me = Store.userProfile;
    const nombre = String(contact?.nombre || '').trim();
    const producto = String(company?.productoInteres || Config.PRODUCTS_SERVICES_LABEL).trim();
    const co = Config.COMPANY_INFO;
    const firma = [
      me.nombre,
      me.cargo,
      co.nombre,
      [me.whatsapp && `WhatsApp: ${me.whatsapp}`, me.correo].filter(Boolean).join(' · '),
      [co.web, co.linkedin && `LinkedIn: ${co.linkedin}`].filter(Boolean).join(' · ')
    ].filter(Boolean).join('\n');
    return {
      saludo: nombre ? `Estimado(a) ${nombre}:` : `Estimados señores de ${company?.empresa || 'su empresa'}:`,
      nombre,
      primerNombre: nombre.split(/\s+/)[0] || '',
      cargo: contact?.cargo || role?.label || '',
      empresa: company?.empresa || '',
      canton: company?.canton || '',
      provincia: company?.provincia || '',
      producto: producto.charAt(0).toLowerCase() + producto.slice(1),
      asesor: me.nombre || '',
      asesorCargo: me.cargo || '',
      asesorWhatsApp: me.whatsapp || '',
      asesorTelefono: me.whatsapp || '', // alias para plantillas creadas en v0.4.0
      asesorCorreo: me.correo || '',
      asesorLinkedin: me.linkedin || '',
      linkedinProvintec: co.linkedin || '',
      webProvintec: co.web || '',
      firma
    };
  },

  /** Reemplaza {variables}. Devuelve { text, missing } con las variables que quedaron vacías. */
  render(text, ctx) {
    const missing = new Set();
    const out = String(text || '').replace(/\{(\w+)\}/g, (match, key) => {
      if (!(key in ctx)) return match;
      if (!String(ctx[key] || '').trim()) missing.add(key);
      return ctx[key] || '';
    });
    const cleaned = out
      .replace(/[ \t]+([,.:;])/g, '$1')    // "Hola ," → "Hola,"
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { text: cleaned, missing: [...missing] };
  },

  // ---------------- Historial ----------------

  activitiesFor(company, roleKey = null) {
    const list = company?.actividades || [];
    return (roleKey ? list.filter(a => a.rol === roleKey) : list)
      .slice()
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  },

  /** Última actividad con este contacto dentro de los días de advertencia, o null. */
  recentContact(company, roleKey) {
    const last = this.activitiesFor(company, roleKey)[0];
    if (!last) return null;
    const days = (Date.now() - new Date(last.fecha).getTime()) / 86400000;
    return days <= Config.RECONTACT_DAYS ? { ...last, days: Math.floor(days) } : null;
  },

  formatDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? String(iso || '') : d.toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' });
  }
};
