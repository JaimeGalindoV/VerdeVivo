const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let token = sessionStorage.getItem('verde-vivo-token');
const PAGE_SIZE = 20;
let currentPage = 1;
let pages = 1;
let materials = [];
let centers = [];
let adminSocket;
const reportNotice = window.VerdeVivoRealtime.crearAviso(
  $('#report-notice'),
  $('#report-notice-close'),
  8000
);

async function api(path, method = 'GET', data) {
  const headers = {Accept: 'application/json', Authorization: `Bearer ${token}`};
  const isForm = data instanceof FormData;
  if (data !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: data === undefined ? undefined : isForm ? data : JSON.stringify(data)
  });
  if (response.status === 204) return;
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('El servicio no está disponible.');
  const result = await response.json();
  if (!response.ok) throw Error(typeof result.error === 'string' ? result.error : result.mensaje || result.message || 'No se pudo completar la operación.');
  return result;
}
function showReportNotice() {
  reportNotice.mostrar();
}
function setSocketStatus(message, error = false) {
  const element = $('#socket-status');
  element.textContent = message;
  element.classList.toggle('error', error);
}
function invalidateSession(message) {
  token = null;
  sessionStorage.removeItem('verde-vivo-token');
  const socket = adminSocket;
  adminSocket = null;
  socket?.disconnect();
  document.querySelectorAll('.tab,.panel').forEach(element => { element.hidden = true; });
  setStatus(message, true);
  setSocketStatus('Vuelve a iniciar sesión para recibir avisos.', true);
}
function connectAdminSocket() {
  if (typeof window.io !== 'function') {
    setSocketStatus('No se pudo cargar Socket.IO. Recarga la página para activar los avisos.', true);
    return;
  }

  adminSocket = window.io({auth: {token, adminOnly: true}});
  adminSocket.on('connect', () => {
    setSocketStatus('Avisos en tiempo real activos.');
  });
  window.VerdeVivoRealtime.escucharPanelAdmin(
    adminSocket,
    showReportNotice,
    loadReports
  );
  adminSocket.on('connect_error', error => {
    if (/token|usuario ya no existe|administrador|falta el token/i.test(error.message)) {
      invalidateSession('La sesión venció o perdió permisos. Inicia sesión nuevamente.');
      return;
    }
    setSocketStatus('Avisos en tiempo real desconectados; se reintentará automáticamente.', true);
  });
  adminSocket.on('disconnect', reason => {
    if (reason === 'io server disconnect') {
      invalidateSession('La sesión ya no tiene permisos de administración.');
    } else {
      setSocketStatus('Avisos en tiempo real desconectados; se reintentará automáticamente.', true);
    }
  });
}
function setStatus(message, error = false) {
  const element = $('#page-status');
  element.textContent = message;
  element.classList.toggle('error', error);
}
function formStatus(id, message, error = false) {
  const element = $(`#${id}`);
  element.textContent = message;
  element.classList.toggle('error', error);
}
function selectedMaterialIds() {
  return [...document.querySelectorAll('#center-material-options input:checked')].map(input => input.value);
}
function centerData(form) {
  const values = Object.fromEntries(new FormData(form));
  const data = {
    nombre: values.nombre.trim(),
    descripcion: values.descripcion.trim(),
    municipio: values.municipio.trim() || null,
    direccion: values.direccion.trim() || null,
    telefonos: values.telefonos.split(',').map(value => value.trim()).filter(Boolean),
    web: values.web.trim() || null,
    horario: values.horario.trim() || null,
    materiales: selectedMaterialIds()
  };
  if (values.lat !== '' || values.lng !== '') {
    if (values.lat === '' || values.lng === '') throw Error('Captura latitud y longitud juntas.');
    data.lat = Number(values.lat);
    data.lng = Number(values.lng);
  }
  return data;
}
function renderMaterialOptions(selected = []) {
  $('#center-material-options').innerHTML = materials.map(material =>
    `<label><input type="checkbox" value="${esc(material._id)}" ${selected.includes(String(material._id)) ? 'checked' : ''}>${esc(material.nombre)}</label>`
  ).join('') || '<span class="empty">Primero agrega materiales al catálogo.</span>';
}
function resetCenterForm() {
  $('#center-form').reset();
  $('#center-form [name=id]').value = '';
  $('#center-form-title').textContent = 'Agregar centro';
  $('#center-form button[type=submit]').textContent = 'Guardar centro';
  $('#center-cancel').hidden = true;
  renderMaterialOptions();
}
function editCenter(id) {
  const center = centers.find(item => String(item._id) === id);
  if (!center) return;
  const form = $('#center-form');
  form.elements.id.value = center._id;
  for (const field of ['nombre', 'descripcion', 'municipio', 'direccion', 'web', 'horario']) {
    form.elements[field].value = center[field] || '';
  }
  form.elements.telefonos.value = (center.telefonos || []).join(', ');
  form.elements.lat.value = center.coordenadas?.lat ?? '';
  form.elements.lng.value = center.coordenadas?.lng ?? '';
  renderMaterialOptions((center.materiales || []).map(material => String(material._id)));
  $('#center-form-title').textContent = `Editar: ${center.nombre}`;
  $('#center-form button[type=submit]').textContent = 'Guardar cambios';
  $('#center-cancel').hidden = false;
  form.scrollIntoView({behavior: 'smooth', block: 'start'});
}
async function loadCenters() {
  const result = await api('/centros');
  centers = result.centros;
  $('#centers-list').innerHTML = centers.map(center => `
    <article class="item-card">
      <div class="item-top"><div><h3>${esc(center.nombre)}</h3><p class="item-meta">${esc([center.municipio, center.direccion].filter(Boolean).join(' · ') || 'Sin ubicación registrada')}</p></div></div>
      <p class="item-text">${esc(center.descripcion)}</p>
      <p class="item-meta">${esc((center.materiales || []).map(material => material.nombre).join(', ') || 'Sin materiales asociados')}</p>
      <div class="item-actions"><button class="button secondary" type="button" data-edit-center="${esc(center._id)}">Editar</button><button class="button secondary" type="button" data-delete-center="${esc(center._id)}">Eliminar</button></div>
    </article>`).join('') || '<p class="empty">Todavía no hay centros registrados.</p>';
  $('#photo-center').innerHTML = '<option value="">Selecciona un centro</option>' + centers.map(center => `<option value="${esc(center._id)}">${esc(center.nombre)}</option>`).join('');
}
async function loadMaterials() {
  const result = await api('/materiales');
  materials = result.materiales;
  renderMaterialOptions();
  $('#materials-list').innerHTML = materials.map(material => `
    <article class="item-card"><div class="item-top"><h3>${esc(material.nombre)}</h3></div>
    <p class="item-text">${esc(material.descripcion || 'Sin descripción')}</p>
    <div class="item-actions"><button class="button secondary" type="button" data-edit-material="${esc(material._id)}">Editar</button><button class="button secondary" type="button" data-delete-material="${esc(material._id)}">Eliminar</button></div></article>`
  ).join('') || '<p class="empty">Todavía no hay materiales registrados.</p>';
}
async function loadReports() {
  $('#reports-list').innerHTML = '<p class="empty">Cargando reportes…</p>';
  const filter = $('#report-filter').value;
  const params = new URLSearchParams({pagina: String(currentPage), limite: String(PAGE_SIZE)});
  if (filter) params.set('estado', filter);
  try {
    const result = await api(`/reportes?${params}`);
    pages = Math.max(1, result.paginacion.paginas);
    currentPage = result.paginacion.pagina;
    $('#reports-page').textContent = `${currentPage} / ${pages} · ${result.paginacion.total}`;
    $('#reports-prev').disabled = currentPage <= 1;
    $('#reports-next').disabled = currentPage >= pages;
    $('#reports-list').innerHTML = result.reportes.map(report => {
      const stateOptions = report.estado === 'pendiente'
        ? '<option value="pendiente" selected>Pendiente</option><option value="resuelto">Resuelto</option><option value="descartado">Descartado</option>'
        : `<option value="resuelto" ${report.estado === 'resuelto' ? 'selected' : ''}>Resuelto</option><option value="descartado" ${report.estado === 'descartado' ? 'selected' : ''}>Descartado</option>`;
      return `<article class="item-card">
        <div class="report-head"><h3>${esc(report.centro?.nombre || 'Centro eliminado')}</h3><span class="badge">${esc(report.estado)}</span></div>
        <p class="item-meta">${esc(report.tipo)} · ${esc(report.usuario?.nombre || report.usuario?.email || 'Usuario')} · ${new Date(report.createdAt).toLocaleDateString('es-MX')}</p>
        <p class="item-text">${esc(report.descripcion)}</p>
        <div class="report-controls"><label>Respuesta de administración<textarea data-report-response="${esc(report._id)}" maxlength="1000" rows="2">${esc(report.respuestaAdmin || '')}</textarea></label>
          <div><label>Estado<select data-report-state="${esc(report._id)}">${stateOptions}</select></label><button class="button primary" type="button" data-save-report="${esc(report._id)}">Guardar</button></div></div>
        ${report.atendidoPor?.nombre ? `<p class="item-meta">Atendido por ${esc(report.atendidoPor.nombre)}</p>` : ''}
      </article>`;
    }).join('') || '<p class="empty">No hay reportes para este filtro.</p>';
  } catch (error) {
    $('#reports-list').innerHTML = `<p class="empty">${esc(error.message)}</p>`;
  }
}
async function loadPhotos(centerId) {
  const target = $('#photos-list');
  $('#photo-form').hidden = !centerId;
  if (!centerId) {
    target.innerHTML = '<p class="empty">Selecciona un centro para consultar su galería.</p>';
    return;
  }
  target.innerHTML = '<p class="empty">Cargando fotos…</p>';
  try {
    const {fotos} = await api(`/centros/${encodeURIComponent(centerId)}/fotos`);
    target.innerHTML = fotos.map(photo => `<article class="photo-card">
      <img src="${esc(photo.url)}" alt="${esc(photo.descripcion || 'Foto del centro')}" loading="lazy">
      <div class="photo-info">${photo.esPrincipal ? '<span class="badge">Principal</span>' : ''}
        <p>${esc(photo.descripcion || 'Sin descripción')}</p>
        <div class="photo-actions">${photo.estado === 'eliminando' ? '<span class="item-meta">Limpieza pendiente</span>' : ''}
          ${photo._id && photo.estado === 'activa' && !photo.esPrincipal ? `<button class="button secondary" type="button" data-main-photo="${esc(photo._id)}">Hacer principal</button>` : ''}
          ${photo._id ? `<button class="button secondary" type="button" data-delete-photo="${esc(photo._id)}">${photo.estado === 'eliminando' ? 'Reintentar limpieza' : 'Eliminar'}</button>` : '<span class="item-meta">Foto principal anterior</span>'}</div>
      </div></article>`).join('') || '<p class="empty">Este centro aún no tiene fotos.</p>';
  } catch (error) {
    target.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
  }
}
function initTabs() {
  document.querySelectorAll('[data-tab]').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach(tab => tab.classList.toggle('is-active', tab === button));
      document.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== button.dataset.tab; });
      if (button.dataset.tab === 'reports') loadReports();
    });
  });
}
$('#center-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  try {
    const id = form.elements.id.value;
    await api(id ? `/centros/${encodeURIComponent(id)}` : '/centros', id ? 'PATCH' : 'POST', centerData(form));
    formStatus('center-status', id ? 'Centro actualizado.' : 'Centro agregado.');
    resetCenterForm();
    await loadCenters();
  } catch (error) {
    formStatus('center-status', error.message, true);
  } finally { button.disabled = false; }
});
$('#material-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  try {
    const id = form.elements.id.value;
    const data = {nombre: form.elements.nombre.value.trim(), descripcion: form.elements.descripcion.value.trim()};
    await api(id ? `/materiales/${encodeURIComponent(id)}` : '/materiales', id ? 'PATCH' : 'POST', data);
    formStatus('material-status', id ? 'Material actualizado.' : 'Material agregado.');
    form.reset();
    form.elements.id.value = '';
    $('#material-form-title').textContent = 'Agregar material';
    $('#material-form button[type=submit]').textContent = 'Guardar material';
    $('#material-cancel').hidden = true;
    await loadMaterials();
  } catch (error) { formStatus('material-status', error.message, true); }
  finally { button.disabled = false; }
});
$('#report-filter').addEventListener('change', () => { currentPage = 1; loadReports(); });
$('#reports-prev').addEventListener('click', () => { if (currentPage > 1) { currentPage--; loadReports(); } });
$('#reports-next').addEventListener('click', () => { if (currentPage < pages) { currentPage++; loadReports(); } });
$('#centers-refresh').addEventListener('click', async () => {
  try { await loadCenters(); setStatus('Centros actualizados.'); }
  catch (error) { setStatus(error.message, true); }
});
$('#center-cancel').addEventListener('click', resetCenterForm);
$('#material-cancel').addEventListener('click', () => {
  $('#material-form').reset();
  $('#material-form [name=id]').value = '';
  $('#material-form-title').textContent = 'Agregar material';
  $('#material-form button[type=submit]').textContent = 'Guardar material';
  $('#material-cancel').hidden = true;
});
$('#photo-center').addEventListener('change', event => loadPhotos(event.currentTarget.value));
$('#report-notice-close').addEventListener('click', () => {
  reportNotice.ocultar();
});
$('#photo-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const file = form.elements.imagen.files[0];
  if (!file) return;
  const descripcion = form.elements.descripcion.value.trim();
  if (descripcion.length > 500) {
    formStatus('photo-status', 'La descripción no debe pasar de 500 caracteres.', true);
    return;
  }
  const data = new FormData();
  data.append('imagen', file);
  data.append('descripcion', descripcion);
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  try {
    await api(`/centros/${encodeURIComponent($('#photo-center').value)}/fotos`, 'POST', data);
    form.reset();
    formStatus('photo-status', 'Foto agregada.');
    await loadPhotos($('#photo-center').value);
  } catch (error) { formStatus('photo-status', error.message, true); }
  finally { button.disabled = false; }
});
document.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  try {
    if (button.dataset.saveReport) {
      const id = button.dataset.saveReport;
      const estado = $(`[data-report-state="${CSS.escape(id)}"]`).value;
      const respuestaAdmin = $(`[data-report-response="${CSS.escape(id)}"]`).value.trim();
      button.disabled = true;
      await api(`/reportes/${encodeURIComponent(id)}`, 'PATCH', {estado, respuestaAdmin});
      await loadReports();
      setStatus('Reporte actualizado.');
    } else if (button.dataset.editCenter) editCenter(button.dataset.editCenter);
    else if (button.dataset.deleteCenter) {
      const center = centers.find(item => String(item._id) === button.dataset.deleteCenter);
      if (center && confirm(`¿Eliminar "${center.nombre}"? Se borrarán también sus reportes, fotos y favoritos.`)) {
        await api(`/centros/${encodeURIComponent(center._id)}`, 'DELETE');
        await loadCenters();
        setStatus('Centro eliminado.');
      }
    } else if (button.dataset.editMaterial) {
      const material = materials.find(item => String(item._id) === button.dataset.editMaterial);
      if (!material) return;
      const form = $('#material-form');
      form.elements.id.value = material._id;
      form.elements.nombre.value = material.nombre;
      form.elements.descripcion.value = material.descripcion || '';
      $('#material-form-title').textContent = `Editar: ${material.nombre}`;
      $('#material-form button[type=submit]').textContent = 'Guardar cambios';
      $('#material-cancel').hidden = false;
      form.scrollIntoView({behavior: 'smooth', block: 'start'});
    } else if (button.dataset.deleteMaterial) {
      const material = materials.find(item => String(item._id) === button.dataset.deleteMaterial);
      if (material && confirm(`¿Eliminar "${material.nombre}"?`)) {
        await api(`/materiales/${encodeURIComponent(material._id)}`, 'DELETE');
        await loadMaterials();
        setStatus('Material eliminado.');
      }
    } else if (button.dataset.mainPhoto) {
      await api(`/fotos/${encodeURIComponent(button.dataset.mainPhoto)}`, 'PATCH', {esPrincipal: true});
      await loadPhotos($('#photo-center').value);
    } else if (button.dataset.deletePhoto && confirm('¿Eliminar esta foto?')) {
      await api(`/fotos/${encodeURIComponent(button.dataset.deletePhoto)}`, 'DELETE');
      await loadPhotos($('#photo-center').value);
    }
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    if (button.isConnected) button.disabled = false;
  }
});
$('#logout').addEventListener('click', async event => {
  event.currentTarget.disabled = true;
  // Primero se cierra el socket desde el cliente para que la revocación no se muestre como sesión vencida.
  const socket = adminSocket;
  adminSocket = null;
  socket?.disconnect();
  // Revoca el token en el servidor; si falla, la sesión local se cierra de todos modos.
  if (token) {
    try { await api('/auth/logout', 'POST'); } catch {}
  }
  token = null;
  sessionStorage.removeItem('verde-vivo-token');
  window.location.assign('index.html');
});

initTabs();
(async () => {
  if (!token) {
    setStatus('Inicia sesión con una cuenta de administración para continuar.', true);
    document.querySelectorAll('.tab,.panel').forEach(element => { element.hidden = true; });
    $('#admin-name').textContent = 'Sin sesión';
    return;
  }
  try {
    const {usuario} = await api('/auth/me');
    if (usuario.rol !== 'admin') {
      setStatus('Tu cuenta no tiene permisos de administración.', true);
      document.querySelectorAll('.tab,.panel').forEach(element => { element.hidden = true; });
      $('#admin-name').textContent = usuario.nombre || usuario.email;
      return;
    }
    $('#admin-name').textContent = usuario.nombre || usuario.email;
    await Promise.all([loadMaterials(), loadCenters()]);
    await loadReports();
    connectAdminSocket();
    setStatus('Sesión de administración activa.');
  } catch (error) {
    setStatus(error.message, true);
    document.querySelectorAll('.tab,.panel').forEach(element => { element.hidden = true; });
    $('#admin-name').textContent = 'Sesión no válida';
  }
})();
