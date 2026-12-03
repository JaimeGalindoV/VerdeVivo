const $ = selector => document.querySelector(selector);
const icons = {
  leaf: '<path d="M20 4C10 4 5 7 5 13a5 5 0 0 0 5 5c6 0 10-6 10-14Z"/><path d="M3 21c3-5 7-8 12-11"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  user: '<circle cx="12" cy="7" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  recycle: '<path d="m8 7 3-5 4 6m-4 0h4l2-3m2 7 3 5h-7m3-3-3 3 2 4M10 19H3l4-7m1 4-1-4-5 1"/>',
  foot: '<path d="M7 12c0-3 3-6 6-4s2 5 0 7-1 5-4 6c-3 1-5-3-2-9Z"/><circle cx="17" cy="5" r="2"/><path d="M12 3h.01M20 10h.01"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>'
};
function paintIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[el.dataset.icon]}</svg>`;
  });
}
const config = window.VERDE_VIVO || {};
const dialog = $('#dialog');
const content = $('#dialog-content');
const active = new Set();
const tips = [
  ['ropa', 'Lleva prendas y pares de calzado limpios, secos y en buen estado.'],
  ['papel', 'Mantén el papel seco. Aplana las cajas y separa el cartón manchado de grasa.'],
  ['plastico', 'Vacía y enjuaga los envases. Confirma qué tipos de plástico acepta el centro.'],
  ['electronico', 'Separa los cables y confirma si el centro recibe pilas y baterías.'],
  ['vidrio', 'Enjuaga los frascos y botellas. Pregunta antes de llevar espejos, focos o vidrio roto.']
];
const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? esc(url.href) : '';
  } catch {
    return '';
  }
}
let materials = [];
let centers = [];
let directoryAvailable = false;
let visible = 3;
let user = null;
let token = sessionStorage.getItem('verde-vivo-token');
let userSocket = null;
let userSocketToken = null;
const reportNotice = window.VerdeVivoRealtime.crearAviso(
  $('#report-notice'),
  $('#report-notice-close'),
  8000
);
let origin = {lat: 20.6767, lng: -103.3475};
let personalOrigin = false;
let googleScript;
let configPromise;

async function api(path, method = 'GET', data) {
  const headers = {Accept: 'application/json'};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api${path}`, {
    method, headers, body: data === undefined ? undefined : JSON.stringify(data)
  });
  if (response.status === 204) return;
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('El servicio no está disponible.');
  const json = await response.json();
  if (!response.ok) throw Error(typeof json.error === 'string' ? json.error : json.mensaje || json.message || 'No se pudo completar la operación.');
  return json;
}
function hideReportNotice() {
  reportNotice.ocultar();
}
function showReportNotice(message = 'Nuevo reporte recibido', isError = false) {
  $('#report-notice-message').textContent = message;
  $('#report-notice-link').hidden = isError || user?.rol !== 'admin';
  $('#report-notice-close').hidden = !isError && user?.rol !== 'admin';
  reportNotice.mostrar();
}
function syncUserSocket() {
  if (!user || !token || typeof window.io !== 'function') {
    userSocket?.disconnect();
    userSocket = null;
    userSocketToken = null;
    hideReportNotice();
    return;
  }

  if (userSocket && userSocketToken === token) return;

  userSocket?.disconnect();
  userSocketToken = token;
  userSocket = window.io({auth: {token, adminOnly: user.rol === 'admin'}});
  window.VerdeVivoRealtime.escucharReportes(userSocket, {
    creado: () => {
      if (user?.rol === 'admin') showReportNotice();
    },
    actualizado: async () => {
    const reportTarget = $('#my-reports');
    if (dialog.open && reportTarget) {
      await loadMyReports(reportTarget);
      if ($('#dialog-status')) status('El estado de uno de tus reportes cambió.');
    }
    }
  });
  userSocket.on('connect_error', error => {
    if (/administrador/i.test(error.message) && user?.rol === 'admin') {
      userSocket.disconnect();
      userSocket = null;
      userSocketToken = null;
      api('/auth/me').then(({usuario: actual}) => {
        user = actual;
        updateAccount();
        syncUserSocket();
      }).catch(() => {
        showReportNotice('Tu cuenta ya no tiene permisos de administración.', true);
      });
      return;
    }
    if (/token|usuario ya no existe/i.test(error.message)) {
      token = null;
      user = null;
      sessionStorage.removeItem('verde-vivo-token');
      updateAccount();
      showReportNotice('Tu sesión venció. Inicia sesión nuevamente.', true);
      userSocket.disconnect();
      userSocket = null;
      userSocketToken = null;
      return;
    }
    if (user?.rol === 'admin') {
      showReportNotice('Avisos desconectados; intentando reconectar…', true);
    }
  });
  userSocket.on('disconnect', reason => {
    if (reason !== 'io server disconnect' || !token) return;

    userSocket = null;
    userSocketToken = null;
    api('/auth/me').then(({usuario: actual}) => {
      user = actual;
      syncUserSocket();
    }).catch(() => {
      token = null;
      user = null;
      sessionStorage.removeItem('verde-vivo-token');
      updateAccount();
      showReportNotice('Tu sesión venció. Inicia sesión nuevamente.', true);
    });
  });
}
async function loadMyReports(target) {
  try {
    const {reportes, paginacion} = await api('/reportes/mios?pagina=1&limite=10');
    target.innerHTML = reportes.map(item =>
      `<article class="account-report"><strong>${esc(item.centro?.nombre || 'Centro')}</strong>
        <span class="report-status">${esc(item.estado)}</span><p>${esc(item.descripcion)}</p>
        ${item.respuestaAdmin ? `<p><strong>Respuesta:</strong> ${esc(item.respuestaAdmin)}</p>` : ''}</article>`
    ).join('') || '<p>Aún no has enviado reportes.</p>';
    if (paginacion.total > reportes.length) {
      target.insertAdjacentHTML('beforeend', `<p class="meta">Mostrando ${reportes.length} de ${paginacion.total} reportes.</p>`);
    }
  } catch (error) {
    target.textContent = error.message;
  }
}
async function loadPublicConfig() {
  if (config.GOOGLE_CLIENT_ID) return;
  configPromise ||= api('/config').then(({googleClientId}) => {
    config.GOOGLE_CLIENT_ID = googleClientId || '';
  }).catch(() => {
    configPromise = null;
  });
  await configPromise;
}
function distance(center) {
  const c = center.coordenadas;
  if (!c) return Infinity;
  const rad = degrees => degrees * Math.PI / 180;
  const a = Math.sin(rad(c.lat-origin.lat)/2)**2
    + Math.cos(rad(origin.lat))*Math.cos(rad(c.lat))*Math.sin(rad(c.lng-origin.lng)/2)**2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
function tags(center) {
  return center.materiales.map(m => `<span class="tag">${esc(m.nombre)}</span>`).join('');
}
function renderCenters() {
  if (!directoryAvailable) return;
  const query = normalize($('#search').value.trim());
  const filtered = centers.filter(center => normalize([center.nombre, center.municipio, center.direccion].join(' ')).includes(query)
    && [...active].every(id => center.materiales.some(m => String(m._id) === id)))
    .sort((a,b) => distance(a) - distance(b));
  $('#directory-status').textContent = [
    `${filtered.length} ${filtered.length === 1 ? 'centro encontrado' : 'centros encontrados'}`,
    personalOrigin ? 'Desde tu ubicación' : 'Desde el centro de Guadalajara'
  ].join(' · ');
  $('#centers').innerHTML = filtered.slice(0, visible).map(center => {
    const photo = safeUrl(center.foto);
    const km = distance(center);
    return `<article class="center">
      ${photo ? `<img class="center-photo" src="${photo}" alt="Foto del centro" loading="lazy">` : '<span class="tile dark" data-icon="pin"></span>'}
      <h3>${esc(center.nombre)}</h3>
      <p>${esc(center.municipio || 'Servicio sin sede registrada')}${Number.isFinite(km) ? ` · ${km.toLocaleString('es-MX',{maximumFractionDigits:1})} km` : ''}</p>
      <p>${esc(center.direccion || center.descripcion)}</p><div>${tags(center)}</div>
      <button class="button outline" data-center="${esc(center._id)}">Ver detalles</button>
    </article>`;
  }).join('') || '<p class="empty">Prueba con otro nombre o cambia los filtros.</p>';
  $('#more').hidden = filtered.length <= visible;
  $('#filters').querySelectorAll('[data-filter]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.filter ? active.has(button.dataset.filter) : active.size === 0));
  });
  paintIcons($('#centers'));
}
function renderMaterials() {
  $('#filters').innerHTML = '<button class="chip" data-filter="">Todos</button>' + materials.map(m =>
    `<button class="chip" data-filter="${esc(m._id)}">${esc(m.nombre)}</button>`).join('');
  $('#materials').innerHTML = materials.map(m => {
    const tip = m.descripcion || tips.find(([key]) => normalize(m.nombre).includes(key))?.[1];
    return `<article class="material"><span class="tile olive" data-icon="recycle"></span><h3>${esc(m.nombre)}</h3>
      ${tip ? `<p>${esc(tip)}</p>` : ''}
      <a class="button outline" href="#centros" data-material="${esc(m._id)}">Ver centros</a></article>`;
  }).join('');
  paintIcons($('#materials'));
}
function show(html) {
  content.innerHTML = html;
  paintIcons(content);
  if (!dialog.open) dialog.showModal();
  $('#dialog-title')?.focus();
}
const title = name => `<h2 id="dialog-title" tabindex="-1">${esc(name)}</h2>`;
function status(message) {
  $('#dialog-status').textContent = message;
}
async function openCenter(id) {
  let center = centers.find(item => String(item._id) === id);
  if (!center) center = (await api(`/centros/${encodeURIComponent(id)}`)).centro;
  if (!center) return;
  const map = safeUrl(center.mapsUrl || (center.coordenadas && `https://www.google.com/maps/search/?api=1&query=${center.coordenadas.lat},${center.coordenadas.lng}`));
  const web = safeUrl(center.web);
  const photo = safeUrl(center.foto);
  show(`${title(center.nombre)}
    ${photo ? `<img class="center-photo" src="${photo}" alt="Foto del centro">` : ''}
    <p>${esc(center.descripcion)}</p><p>${esc([center.direccion, center.municipio].filter(Boolean).join(' · '))}</p>
    ${center.horario ? `<p><strong>Horario</strong> · ${esc(center.horario)}</p>` : ''}
    ${center.telefonos?.length ? `<p><strong>Teléfono</strong> · ${center.telefonos.map(phone => `<a href="tel:${String(phone).replace(/[^+0-9]/g, '')}">${esc(phone)}</a>`).join(' · ')}</p>` : ''}
    <div>${tags(center)}</div><div class="actions">
    ${map ? `<a class="button primary" href="${map}" target="_blank" rel="noopener noreferrer">Abrir en Maps</a>` : ''}
    ${web ? `<a class="button outline" href="${web}" target="_blank" rel="noopener noreferrer">Sitio del centro</a>` : ''}
    </div><div class="actions"><button class="button outline" id="save-center" ${center.esFavorito ? 'disabled' : ''}>${center.esFavorito ? 'En tus favoritos' : 'Guardar centro'}</button>
    <button class="button outline" id="report-center">Reportar un dato</button></div><p id="dialog-status" role="status"></p>`);
  $('#save-center').onclick = async event => {
    if (!user) return openAccount();
    event.target.disabled = true;
    try {
      await api('/favoritos', 'POST', {centro: center._id});
      center.esFavorito = true;
      event.target.textContent = 'En tus favoritos';
      event.target.disabled = true;
      status('Centro guardado en tus favoritos.');
    } catch (error) {
      status(error.message);
    } finally {
      event.target.disabled = false;
    }
  };
  $('#report-center').onclick = () => user ? report(center) : openAccount();
}
function report(center) {
  show(`${title('Reportar un dato')}<p>${esc(center.nombre)}</p><form id="report-form">
    <label>Dato a corregir<select name="tipo">
    <option value="direccion">Dirección</option><option value="telefono">Teléfono</option>
    <option value="horario">Horario</option><option value="materiales">Materiales</option>
    <option value="cerrado">Centro cerrado</option><option value="otro">Otro</option></select></label>
    <label>Describe el cambio<textarea name="descripcion" required minlength="5" maxlength="1000" rows="4"></textarea></label>
    <button class="button primary">Enviar reporte</button></form><p id="dialog-status" role="status"></p>`);
  $('#report-form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await api(`/centros/${encodeURIComponent(center._id)}/reportes`, 'POST', Object.fromEntries(new FormData(form)));
      form.hidden = true;
      status('Reporte enviado.');
    } catch (error) {
      status(error.message);
      button.disabled = false;
    }
  };
}
function updateAccount() {
  $('#login-label').textContent = user ? 'Mi cuenta' : 'Iniciar sesión';
}
async function openAccount() {
  if (user) {
    show(`${title(user.rol === 'admin' ? 'Administración' : 'Mi cuenta')}<p>${esc(user.nombre || user.email)}</p>
      ${user.rol === 'admin' ? '<a class="button primary" href="admin.html">Abrir panel de administración</a>' : ''}
      <h3 class="account-subheading">Centros guardados</h3>
      <div id="saved-centers"><p>Cargando favoritos…</p></div>
      <h3 class="account-subheading">Mis reportes</h3>
      <div id="my-reports"><p>Cargando reportes…</p></div>
      <p id="dialog-status" role="status"></p>
      <div class="actions"><button class="button outline" id="logout">Cerrar sesión</button></div>`);
    $('#logout').onclick = async () => {
      $('#logout').disabled = true;
      // Primero se cierra el socket desde el cliente para que la revocación no dispare el aviso de sesión vencida.
      userSocket?.disconnect();
      userSocket = null;
      userSocketToken = null;
      // Revoca el token en el servidor; si falla (p. ej. sin red), la sesión local se cierra de todos modos.
      try { await api('/auth/logout', 'POST'); } catch {}
      // Evita que Google vuelva a iniciar la sesión automáticamente.
      window.google?.accounts?.id?.disableAutoSelect();
      token = null;
      user = null;
      sessionStorage.removeItem('verde-vivo-token');
      syncUserSocket();
      centers.forEach(center => { delete center.esFavorito; });
      renderCenters();
      updateAccount();
      dialog.close();
    };
    const savedTarget = $('#saved-centers');
    const reportsTarget = $('#my-reports');
    const [favoritosResultado] = await Promise.allSettled([api('/favoritos')]);

    if (favoritosResultado.status === 'fulfilled') {
      const favoritos = favoritosResultado.value.favoritos.filter(item => item.centro);
      favoritos.forEach(item => {
        const center = centers.find(value => String(value._id) === String(item.centro._id));
        if (center) center.esFavorito = true;
      });
      renderCenters();
      savedTarget.innerHTML = favoritos.map(item =>
        `<div class="saved-item"><button class="button outline" data-center="${esc(item.centro._id)}">${esc(item.centro.nombre)}</button>
          <button class="remove-favorite" type="button" data-remove-favorite="${esc(item._id)}" aria-label="Quitar ${esc(item.centro.nombre)} de favoritos">Quitar</button></div>`
      ).join('') || '<p>Aún no has guardado centros.</p>';
    } else {
      savedTarget.textContent = favoritosResultado.reason.message;
    }

    await loadMyReports(reportsTarget);
    return;
  }
  show(`${title('Iniciar sesión')}<p>Accede a tu cuenta para guardar centros de acopio y reportar cambios en sus datos.</p>
    <div id="google-login"></div><p id="dialog-status" role="status"></p>
    <button class="button outline" id="continue">Seguir explorando</button>`);
  $('#continue').onclick = () => dialog.close();
  await loadPublicConfig();
  if (!config.GOOGLE_CLIENT_ID) {
    status('El acceso con Google aún no está configurado.');
    return;
  }
  try {
    googleScript ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    }).catch(error => { googleScript = null; throw error; });
    await googleScript;
    const container = $('#google-login');
    if (!container || !dialog.open) return;
    google.accounts.id.initialize({ client_id: config.GOOGLE_CLIENT_ID, async callback({credential}) {
      try {
        const session = await api('/auth/google', 'POST', {idToken: credential});
        token = session.token;
        user = session.usuario;
        sessionStorage.setItem('verde-vivo-token', token);
        syncUserSocket();
        updateAccount();
        if (dialog.open) openAccount();
      } catch (error) {
        if ($('#dialog-status')) status(error.message);
      }
    }});
    google.accounts.id.renderButton(container, {text: 'continue_with', size: 'large', locale: 'es'});
  } catch {
    if ($('#dialog-status')) status('No se pudo cargar el acceso con Google. Intenta nuevamente.');
  }
}
$('#login').onclick = openAccount;
$('.close').onclick = () => dialog.close();
$('#report-notice-close').onclick = hideReportNotice;
$('#search').oninput = () => { visible = 3; renderCenters(); };
$('#more').onclick = () => { visible += 6; renderCenters(); };
$('#filters').onclick = event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  const id = button.dataset.filter;
  if (!id) active.clear();
  else if (active.has(id)) active.delete(id);
  else active.add(id);
  visible = 3;
  renderCenters();
};
document.addEventListener('click', async event => {
  const removeFavorite = event.target.closest('[data-remove-favorite]');
  if (removeFavorite) {
    removeFavorite.disabled = true;
    try {
      await api(`/favoritos/${encodeURIComponent(removeFavorite.dataset.removeFavorite)}`, 'DELETE');
      const savedCenter = removeFavorite.parentElement.querySelector('[data-center]');
      const center = centers.find(value => String(value._id) === savedCenter.dataset.center);
      if (center) center.esFavorito = false;
      renderCenters();
      removeFavorite.closest('.saved-item').remove();
      const remainingFavorites = $('#saved-centers').querySelectorAll('[data-center]');
      if (!remainingFavorites.length) {
        $('#saved-centers').innerHTML = '<p>Aún no has guardado centros.</p>';
      }
    } catch (error) {
      status(error.message);
      removeFavorite.disabled = false;
    }
    return;
  }

  const card = event.target.closest('[data-center]');
  const material = event.target.closest('[data-material]');
  if (card) {
    try { await openCenter(card.dataset.center); }
    catch (error) { show(`${title('Detalle del centro')}<p>${esc(error.message)}</p>`); }
  }
  if (material) {
    active.clear();
    active.add(material.dataset.material);
    $('#search').value = '';
    visible = 3;
    renderCenters();
  }
});
$('#locate').onclick = () => {
  const button = $('#locate');
  if (!navigator.geolocation) {
    $('#directory-status').textContent = 'La ubicación no está disponible en este navegador.';
    return;
  }
  button.disabled = true;
  navigator.geolocation.getCurrentPosition(({coords}) => {
    button.disabled = false;
    origin = {lat: coords.latitude, lng: coords.longitude};
    personalOrigin = true;
    visible = 3;
    renderCenters();
  }, () => {
    button.disabled = false;
    $('#directory-status').textContent = 'No pudimos obtener tu ubicación. Puedes seguir buscando por municipio.';
  }, {timeout: 7000});
};
paintIcons();
loadPublicConfig();
(async () => {
  $('#directory-status').textContent = 'Cargando directorio…';
  try {
    const [m, c] = await Promise.all([api('/materiales'), api('/centros')]);
    if (!Array.isArray(m.materiales) || !Array.isArray(c.centros)) throw Error('Directorio no disponible.');
    materials = m.materiales;
    centers = c.centros;
    directoryAvailable = true;
    renderMaterials();
    renderCenters();
  } catch {
    $('#directory-status').textContent = 'No se pudo cargar el directorio. Recarga la página para reintentar.';
    $('#materials').innerHTML = '<p class="empty">No se pudieron cargar los materiales.</p>';
    $('#search').disabled = true;
    $('#locate').disabled = true;
  }
  if (token) {
    try { user = (await api('/auth/me')).usuario; }
    catch { token = null; sessionStorage.removeItem('verde-vivo-token'); }
    syncUserSocket();
    updateAccount();
  }
  if (new URLSearchParams(window.location.search).get('login') === '1') {
    openAccount();
  }
})();

const slides = [...document.querySelectorAll('.hero-slide')];
const slideButtons = [...document.querySelectorAll('[data-hero-index]')];
let heroIndex = 0;

function selectHero(index) {
  heroIndex = (index + slides.length) % slides.length;
  slides.forEach((slide, position) => slide.classList.toggle('is-current', position === heroIndex));
  slideButtons.forEach((button, position) => button.setAttribute('aria-pressed', String(position === heroIndex)));
}

$('#hero-prev').onclick = () => selectHero(heroIndex - 1);
$('#hero-next').onclick = () => selectHero(heroIndex + 1);
slideButtons.forEach((button, index) => {
  button.onclick = () => selectHero(index);
});
