/**
 * Menú «Recursos»: proveedores de recursos del CGCA, sus recursos y el historial de cargas (HU-76).
 * Fuentes: E2 «Administración PAD — Proveedores de recursos», RF-CMA-PROV-001 a 005 y reglas 1 a 6 (p. 12–14)
 * [DOCUMENTADO]. Inclusión en el MVP [REQUIERE VALIDACIÓN] (P7 7.2.2). La carga del archivo se simula:
 * se valida la extensión y se registra la ejecución, sin leer el contenido (integración CSV, P7 7.2.4).
 */
import * as repo from '../datos/repositorio.js';
import { persona, personaActiva } from '../nucleo/sesion.js';
import { tieneGrupo } from '../nucleo/permisos.js';
import { esc, fmtFecha, ahora } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import { csv, descargar } from '../servicios/analitica.js';

export const GRUPO = 'AdministradorRecursos';
const migasBase = [{ texto: 'Recursos', ruta: '#/recursos' }];
const ESTADOS = { ACTIVO: 'Activo', INACTIVO: 'Inactivo' };
const chipEstado = (e) => ui.chip(ESTADOS[e] || e, e === 'ACTIVO' ? 'verde' : 'gris', e === 'ACTIVO' ? 'checkCirculo' : 'candado');
const esAdmin = () => tieneGrupo([GRUPO]);
const nombrePersona = (id) => persona(id)?.nombreCompleto || id || '—';
const duracion = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`);

async function historial(proveedor, accion, detalle) {
  await repo.guardar('historialRecursos', { proveedor, fecha: ahora(), persona: personaActiva()?.id, accion, detalle });
}

function aviso() {
  return esAdmin() ? '' : ui.aviso(`Consulta en solo lectura: crear, editar, cargar archivos e inactivar corresponden al Administrador de recursos ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-PROV regla 1: las acciones dependen del proveedor, el estado y los permisos')}.`, '', 'info');
}

/* ---------------- Proveedores (RF-CMA-PROV-001 a 003) ---------------- */
export async function proveedores(cont) {
  const [provs, recursos, programas] = await Promise.all([repo.listar('proveedores'), repo.listar('recursosCgca'), repo.listar('programas')]);
  const admin = esAdmin();
  cont.innerHTML = `${ui.migas([{ texto: 'Recursos' }])}
    ${ui.encabezadoCampo({ icono: 'libro', rotulo: 'CGCA', titulo: 'Proveedores de recursos', subtitulo: 'Catálogo de recursos que usan las actividades de los Campos de Aprendizaje (Fase 2).',
      chips: [ui.marca('DOCUMENTADO', 'E2 RF-CMA-PROV-001 a 005 (p. 12–14)'), ui.marca('REQUIERE_VALIDACION', 'Inclusión del módulo en el MVP (P7 7.2.2)'), ui.datoSimulado('CGCA (valores de prueba)')],
      acciones: admin ? `<button class="btn btn--primario" id="pv-crear">${icono('mas', 16)}Crear proveedor de recursos</button>` : '' })}
    ${aviso()}
    <section class="tarjeta"><div id="pv-tabla"></div></section>`;
  const filas = provs.map((p) => ({ ...p, estadoTxt: ESTADOS[p.estado], nRec: recursos.filter((r) => r.proveedor === p.id).length }));
  ui.montarTabla(cont.querySelector('#pv-tabla'), {
    columnas: [
      { id: 'estado', titulo: 'Estado', ordenable: true, render: (p) => chipEstado(p.estado) },
      { id: 'recursoElectronico', titulo: 'Recurso electrónico', ordenable: true, render: (p) => `<b>${esc(p.recursoElectronico)}</b><br><small class="texto-3">${p.nRec} recurso(s)</small>` },
      { id: 'nombre', titulo: 'Proveedor', ordenable: true },
      { id: 'caracteristicas', titulo: 'Características' },
      { id: 'area', titulo: 'Área de conocimiento', ordenable: true },
      { id: 'ubicacion', titulo: 'URL o ubicación del archivo', render: (p) => (p.tipoUbicacion === 'URL' ? `<a href="${esc(p.ubicacion)}" target="_blank" rel="noopener">${esc(p.ubicacion)}</a>` : `<span class="mono">${esc(p.ubicacion)}</span>`) },
      { id: 'acc', titulo: 'Acciones', render: (p) => `<div class="acciones-fila">
        ${admin ? ui.accion('lapiz', 'Editar', `data-a="editar" data-p="${esc(p.id)}"`) : ''}
        ${admin && p.tipoUbicacion === 'ARCHIVO' && p.estado === 'ACTIVO' ? ui.accion('subir', 'Actualizar archivo', `data-a="archivo" data-p="${esc(p.id)}"`) : ''}
        ${ui.accion('descargar', 'Descargar recursos', `data-a="descargar" data-p="${esc(p.id)}"`)}
        ${ui.accion('ojo', 'Ver recursos', `data-a="ver" data-p="${esc(p.id)}"`)}
        ${ui.accion('historial', 'Historial de cambios', `data-a="historial" data-p="${esc(p.id)}"`)}
        ${ui.accion('lista', 'Historial de cargas', `data-a="cargas" data-p="${esc(p.id)}"`)}
        ${admin ? ui.accion(p.estado === 'ACTIVO' ? 'candado' : 'checkCirculo', p.estado === 'ACTIVO' ? 'Inactivar' : 'Activar', `data-a="estado" data-p="${esc(p.id)}"`) : ''}</div>` },
    ],
    filas, busqueda: { campos: ['recursoElectronico', 'nombre', 'caracteristicas', 'area', 'ubicacion', 'estadoTxt'], placeholder: 'Buscar' },
    vacio: 'No hay proveedores que coincidan.',
    alPintar: (tb) => tb.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
      const p = provs.find((x) => x.id === b.dataset.p);
      ({
        editar: () => formularioProveedor(cont, p),
        archivo: () => actualizarArchivo(cont, p),
        descargar: () => descargarRecursos(p, recursos, programas),
        ver: () => { location.hash = `#/recursos/${p.id}`; },
        historial: () => verHistorial(p),
        cargas: () => { location.hash = `#/recursos/${p.id}/cargas`; },
        estado: () => cambiarEstadoProveedor(cont, p),
      })[b.dataset.a]();
    })),
  });
  cont.querySelector('#pv-crear')?.addEventListener('click', () => formularioProveedor(cont, null));
}

function formularioProveedor(cont, p) {
  const m = ui.modal({
    titulo: p ? 'Editar proveedor de recursos' : 'Crear proveedor de recursos', ancho: true,
    cuerpo: `<form id="pv-form" class="pila" novalidate>
      <div class="rejilla rejilla--2">
        <div class="campo"><label for="pv-rec">Recurso electrónico<span class="obligatorio"></span></label><input class="control" id="pv-rec" data-obligatorio data-max="150" value="${esc(p?.recursoElectronico || '')}"></div>
        <div class="campo"><label for="pv-nom">Proveedor<span class="obligatorio"></span></label><input class="control" id="pv-nom" data-obligatorio data-max="150" value="${esc(p?.nombre || '')}"></div>
      </div>
      <div class="campo"><label for="pv-car">Características<span class="obligatorio"></span></label><textarea class="control" id="pv-car" rows="2" data-obligatorio data-max="500">${esc(p?.caracteristicas || '')}</textarea></div>
      <div class="rejilla rejilla--2">
        <div class="campo"><label for="pv-area">Área de conocimiento<span class="obligatorio"></span></label><input class="control" id="pv-area" data-obligatorio data-max="150" value="${esc(p?.area || '')}"></div>
        <div class="campo"><label for="pv-tipo">Tipo de ubicación<span class="obligatorio"></span></label><select class="control" id="pv-tipo" data-obligatorio>
          <option value="URL" ${p?.tipoUbicacion === 'URL' ? 'selected' : ''}>URL</option><option value="ARCHIVO" ${p?.tipoUbicacion === 'ARCHIVO' ? 'selected' : ''}>Archivo</option></select></div>
      </div>
      <div class="campo"><label for="pv-ubi">URL o ubicación del archivo<span class="obligatorio"></span></label><input class="control" id="pv-ubi" data-obligatorio data-max="300" value="${esc(p?.ubicacion || '')}" placeholder="https://… o nombre-del-archivo.csv"></div>
      <p class="texto-3" style="font-size:12.5px">«Tipo de ubicación» separa los proveedores con enlace de los que se cargan por archivo ${ui.marca('PROPUESTA_TECNICA', 'E2 RF-CMA-PROV-003: «Actualizar archivo … cuando aplique»')}.</p></form>`,
    pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="pv-guardar">${icono('guardar', 16)}Guardar</button>`,
  });
  const el = m.elemento; const v = (s) => el.querySelector(s).value.trim();
  el.querySelector('#pv-guardar').addEventListener('click', async () => {
    const pend = ui.validarFormulario(el.querySelector('#pv-form'));
    if (v('#pv-tipo') === 'URL' && v('#pv-ubi') && !/^https?:\/\//i.test(v('#pv-ubi'))) pend.push('La URL debe empezar por http:// o https://.');
    el.querySelector('.cp-pend')?.remove();
    if (pend.length) { el.querySelector('#pv-form').insertAdjacentHTML('afterbegin', `<div class="cp-pend">${ui.aviso(pend.map(esc).join('<br>'), 'error', 'alerta')}</div>`); return; }
    const reg = await repo.guardar('proveedores', { ...(p || { fuente: 'CMA', estado: 'ACTIVO', valorPrueba: false }), recursoElectronico: v('#pv-rec'), nombre: v('#pv-nom'), caracteristicas: v('#pv-car'), area: v('#pv-area'), tipoUbicacion: v('#pv-tipo'), ubicacion: v('#pv-ubi') });
    await historial(reg.id, p ? 'Edición' : 'Creación', p ? 'Datos del proveedor actualizados.' : 'Proveedor registrado.');
    m.cerrar(); ui.toast(`Se guardó el proveedor «${reg.nombre}».`); proveedores(cont);
  });
}

function actualizarArchivo(cont, p) {
  const m = ui.modal({
    titulo: `Actualizar archivo · ${p.nombre}`,
    cuerpo: `<p class="subtitulo">Seleccione el archivo de recursos del proveedor (CSV o Excel). La carga es simulada: se registra la ejecución en el historial ${ui.marca('REQUIERE_VALIDACION', 'Estructura del archivo de proveedores por definir (P7 7.2.4)')}.</p>
      <div class="campo"><label for="pv-arch">Archivo<span class="obligatorio"></span></label><input class="control" type="file" id="pv-arch"></div>`,
    pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="pv-cargar">${icono('subir', 16)}Cargar</button>`,
  });
  m.elemento.querySelector('#pv-cargar').addEventListener('click', async () => {
    const f = m.elemento.querySelector('#pv-arch').files[0];
    if (!f) { ui.toast('Seleccione un archivo.', 'error'); return; }
    const valido = /\.(csv|xlsx|xls)$/i.test(f.name);
    const n = (await repo.listar('recursosCgca', { proveedor: p.id })).length;
    const carga = await repo.guardar('cargasRecursos', {
      proveedor: p.id, archivo: f.name, fecha: ahora(), responsable: personaActiva()?.id, registros: valido ? n : 0, duracionSeg: valido ? 4 + n : 1,
      resultado: valido ? 'EXITOSA' : 'FALLIDA', error: valido ? null : `Formato no admitido: «${f.name}». Se esperan archivos .csv, .xls o .xlsx.`, valorPrueba: true,
    });
    if (valido) { await repo.guardar('proveedores', { ...p, ubicacion: f.name }); await historial(p.id, 'Actualización de archivo', `Archivo «${f.name}» cargado.`); }
    m.cerrar();
    ui.toast(valido ? `Carga exitosa: ${carga.registros} registro(s).` : 'La carga falló. Consulte el error en el historial de cargas.', valido ? 'ok' : 'error');
    proveedores(cont);
  });
}

function descargarRecursos(p, recursos, programas) {
  const filas = recursos.filter((r) => r.proveedor === p.id);
  const nProg = (id) => programas.find((x) => x.id === id)?.nombre || id || '';
  descargar(`recursos-${p.idOrigen || p.id}.csv`, csv([
    { titulo: 'Código', valor: (r) => r.codigo }, { titulo: 'Estado', valor: (r) => ESTADOS[r.estado] }, { titulo: 'Título', valor: (r) => r.titulo }, { titulo: 'Autor', valor: (r) => r.autor },
    { titulo: 'URL', valor: (r) => r.url }, { titulo: 'ISBN', valor: (r) => r.isbn }, { titulo: 'Año', valor: (r) => r.anio }, { titulo: 'Programa', valor: (r) => nProg(r.programa) }, { titulo: 'Área', valor: (r) => r.area }], filas));
  ui.toast(`Se descargaron ${filas.length} recurso(s) de «${p.nombre}».`);
}

async function verHistorial(p) {
  const h = (await repo.listar('historialRecursos', { proveedor: p.id })).sort((a, b) => b.fecha.localeCompare(a.fecha));
  ui.modal({
    titulo: `Historial de cambios · ${p.nombre}`, ancho: true,
    cuerpo: h.length ? `<ul class="bitacora">${h.map((x) => `<li><div class="bitacora__cuando">${esc(fmtFecha(x.fecha))}</div><div><b>${esc(x.accion)}</b> · ${esc(x.detalle)}</div><div class="bitacora__quien">${esc(nombrePersona(x.persona))}</div></li>`).join('')}</ul>` : '<p class="texto-3">Sin cambios registrados.</p>',
    pie: '<button class="btn btn--suave" data-cerrar>Cerrar</button>',
  });
}

function cambiarEstadoProveedor(cont, p) {
  const inactivar = p.estado === 'ACTIVO';
  const m = ui.modal({
    titulo: inactivar ? 'Inactivar proveedor' : 'Activar proveedor',
    cuerpo: `<p>¿Confirma ${inactivar ? 'inactivar' : 'activar'} «${esc(p.nombre)}»?</p>${inactivar ? '<p class="texto-3">El proveedor no se ofrecerá en las actividades; se conservan su historial de cambios, sus recursos y sus cargas (regla 2).</p>' : ''}`,
    pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn ${inactivar ? 'btn--peligro' : 'btn--primario'}" id="pv-ok">${inactivar ? 'Inactivar' : 'Activar'}</button>`,
  });
  m.elemento.querySelector('#pv-ok').addEventListener('click', async () => {
    await repo.guardar('proveedores', { ...p, estado: inactivar ? 'INACTIVO' : 'ACTIVO' });
    await historial(p.id, inactivar ? 'Inactivación' : 'Activación', inactivar ? 'Proveedor inactivado; se conservan recursos y cargas.' : 'Proveedor activado.');
    m.cerrar(); ui.toast(`Proveedor ${inactivar ? 'inactivado' : 'activado'}.`); proveedores(cont);
  });
}

/* ---------------- Recursos del proveedor (RF-CMA-PROV-004) ---------------- */
export async function recursos(cont, { prov }) {
  const [p, programas] = await Promise.all([repo.obtener('proveedores', prov), repo.listar('programas')]);
  if (!p) { cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Proveedor' }])}<div class="tarjeta"><div class="vacio"><h2>Proveedor no encontrado</h2></div></div>`; return; }
  const admin = esAdmin();
  const nProg = (id) => programas.find((x) => x.id === id)?.nombre || '—';
  const sel = new Set();
  const est = { estado: '', texto: '' };
  cont.innerHTML = `${ui.migas([...migasBase, { texto: p.nombre }])}
    ${ui.encabezadoCampo({ icono: 'libro', rotulo: 'Recursos del proveedor', titulo: p.recursoElectronico, subtitulo: `${p.nombre} · ${p.area}`, chips: [chipEstado(p.estado), ui.marca('DOCUMENTADO', 'E2 RF-CMA-PROV-004 (p. 13)')],
      acciones: `<a class="btn btn--suave" href="#/recursos/${esc(p.id)}/cargas">${icono('lista', 16)}Historial de cargas</a>` })}
    ${aviso()}
    <section class="tarjeta">
      <div class="tabla-filtros">
        <div class="buscador" style="width:260px">${icono('buscar', 16)}<input type="search" id="rc-buscar" placeholder="Buscar por código, título o autor"></div>
        <label>${icono('filtro', 15)}Estado<select class="control" id="rc-estado" style="min-height:34px;height:34px;padding:4px 30px 4px 10px;width:auto"><option value="">Todos</option><option value="ACTIVO">Activo</option><option value="INACTIVO">Inactivo</option></select></label>
        <button class="btn btn--suave btn--sm" id="rc-limpiar">Limpiar filtros</button>
        ${admin ? `<span style="margin-left:auto" class="fila"><button class="btn btn--suave btn--sm" id="rc-cambiar" disabled>${icono('sincronizar', 15)}Cambiar estado</button>
          <button class="btn btn--primario btn--sm" id="rc-crear">${icono('mas', 15)}Crear recurso</button></span>` : ''}
      </div>
      <div class="tabla-contenedor"><table class="tabla" id="rc-tabla"><thead><tr>${admin ? '<th><input type="checkbox" id="rc-todos" aria-label="Seleccionar todos"></th>' : ''}<th>Código</th><th>Título</th><th>Autor</th><th>Programa</th><th>Estado</th><th>Acciones</th></tr></thead><tbody></tbody></table></div>
    </section>`;
  const $ = (s) => cont.querySelector(s);
  let lista = await repo.listar('recursosCgca', { proveedor: p.id });
  const pintar = () => {
    const t = est.texto.toLowerCase();
    const vis = lista.filter((r) => (!est.estado || r.estado === est.estado) && (!t || `${r.codigo} ${r.titulo} ${r.autor}`.toLowerCase().includes(t)));
    $('#rc-tabla tbody').innerHTML = vis.length ? vis.map((r) => `<tr>${admin ? `<td><input type="checkbox" data-sel="${esc(r.id)}" ${sel.has(r.id) ? 'checked' : ''} aria-label="Seleccionar ${esc(r.titulo)}"></td>` : ''}
      <td class="mono">${esc(r.codigo || r.idOrigen)}</td><td><b>${esc(r.titulo)}</b><br><small class="texto-3">${esc(r.tipo || '')}${r.anio ? ` · ${esc(r.anio)}` : ''}${r.isbn ? ` · ISBN ${esc(r.isbn)}` : ''}</small></td>
      <td>${esc(r.autor)}</td><td>${esc(nProg(r.programa))}</td><td>${chipEstado(r.estado)}</td>
      <td><div class="acciones-fila">${admin ? ui.accion('lapiz', 'Editar', `data-editar="${esc(r.id)}"`) : ''}${r.url ? `<a class="btn-accion" href="${esc(r.url)}" target="_blank" rel="noopener" title="Abrir recurso" aria-label="Abrir recurso">${icono('externo', 17)}</a>` : `<span class="texto-3" style="font-size:12px" title="Sin enlace directo">Sin enlace</span>`}</div></td></tr>`).join('')
      : `<tr><td class="tabla__vacia" colspan="${admin ? 7 : 6}">No hay recursos con esos criterios.</td></tr>`;
    $('#rc-tabla tbody').querySelectorAll('[data-sel]').forEach((c) => c.addEventListener('change', () => { if (c.checked) sel.add(c.dataset.sel); else sel.delete(c.dataset.sel); actualizarSel(); }));
    $('#rc-tabla tbody').querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formularioRecurso(lista.find((r) => r.id === b.dataset.editar))));
    const todos = $('#rc-todos'); if (todos) todos.checked = vis.length > 0 && vis.every((r) => sel.has(r.id));
  };
  const actualizarSel = () => { const b = $('#rc-cambiar'); if (b) { b.disabled = !sel.size; b.innerHTML = `${icono('sincronizar', 15)}Cambiar estado${sel.size ? ` (${sel.size})` : ''}`; } };
  const recargar = async () => { lista = await repo.listar('recursosCgca', { proveedor: p.id }); pintar(); };
  $('#rc-buscar').addEventListener('input', (e) => { est.texto = e.target.value.trim(); pintar(); });
  $('#rc-estado').addEventListener('change', (e) => { est.estado = e.target.value; pintar(); });
  $('#rc-limpiar').addEventListener('click', () => { est.estado = ''; est.texto = ''; $('#rc-buscar').value = ''; $('#rc-estado').value = ''; pintar(); });
  $('#rc-todos')?.addEventListener('change', (e) => {
    const t = est.texto.toLowerCase();
    lista.filter((r) => (!est.estado || r.estado === est.estado) && (!t || `${r.codigo} ${r.titulo} ${r.autor}`.toLowerCase().includes(t))).forEach((r) => (e.target.checked ? sel.add(r.id) : sel.delete(r.id)));
    pintar(); actualizarSel();
  });
  $('#rc-cambiar')?.addEventListener('click', () => {
    const m = ui.modal({
      titulo: 'Cambiar estado de los recursos', cuerpo: `<p>${sel.size} recurso(s) seleccionado(s).</p><div class="campo"><label for="rc-nuevo">Nuevo estado<span class="obligatorio"></span></label><select class="control" id="rc-nuevo"><option value="ACTIVO">Activo</option><option value="INACTIVO">Inactivo</option></select></div>`,
      pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="rc-ok">Aplicar</button>`,
    });
    m.elemento.querySelector('#rc-ok').addEventListener('click', async () => {
      const nuevo = m.elemento.querySelector('#rc-nuevo').value;
      for (const id of sel) await repo.guardar('recursosCgca', { ...lista.find((r) => r.id === id), estado: nuevo });
      await historial(p.id, 'Cambio de estado de recursos', `${sel.size} recurso(s) quedaron ${ESTADOS[nuevo].toLowerCase()}.`);
      m.cerrar(); ui.toast(`${sel.size} recurso(s) quedaron ${ESTADOS[nuevo].toLowerCase()}.`); sel.clear(); actualizarSel(); recargar();
    });
  });
  $('#rc-crear')?.addEventListener('click', () => formularioRecurso(null));

  function formularioRecurso(r) {
    const m = ui.modal({
      titulo: r ? 'Editar recurso' : 'Crear recurso', ancho: true,
      cuerpo: `<form id="rc-form" class="pila" novalidate><div class="rejilla rejilla--2">
        <div class="campo"><label for="rf-cod">Código<span class="obligatorio"></span></label><input class="control" id="rf-cod" data-obligatorio data-max="40" value="${esc(r?.codigo || '')}"></div>
        <div class="campo"><label for="rf-est">Estado<span class="obligatorio"></span></label><select class="control" id="rf-est"><option value="ACTIVO" ${r?.estado !== 'INACTIVO' ? 'selected' : ''}>Activo</option><option value="INACTIVO" ${r?.estado === 'INACTIVO' ? 'selected' : ''}>Inactivo</option></select></div></div>
        <div class="campo"><label for="rf-tit">Título<span class="obligatorio"></span></label><input class="control" id="rf-tit" data-obligatorio data-max="300" value="${esc(r?.titulo || '')}"></div>
        <div class="rejilla rejilla--2">
          <div class="campo"><label for="rf-aut">Autor<span class="obligatorio"></span></label><input class="control" id="rf-aut" data-obligatorio data-max="200" value="${esc(r?.autor || '')}"></div>
          <div class="campo"><label for="rf-url">URL</label><input class="control" id="rf-url" data-max="300" value="${esc(r?.url || '')}" placeholder="https://…"></div>
          <div class="campo"><label for="rf-isbn">ISBN</label><input class="control" id="rf-isbn" data-max="20" value="${esc(r?.isbn || '')}"></div>
          <div class="campo"><label for="rf-anio">Año</label><input class="control" id="rf-anio" type="number" min="1900" max="2100" value="${esc(r?.anio || '')}"></div>
          <div class="campo"><label for="rf-prog">Programa</label><select class="control" id="rf-prog"><option value="">Seleccione…</option>${programas.map((x) => `<option value="${esc(x.id)}" ${x.id === r?.programa ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
          <div class="campo"><label for="rf-area">Área de conocimiento</label><input class="control" id="rf-area" data-max="150" value="${esc(r?.area || p.area || '')}"></div>
        </div><p class="texto-3" style="font-size:12.5px">Obligatorios del recurso por confirmar ${ui.marca('REQUIERE_VALIDACION', 'E2 RF-CMA-PROV-004: «de acuerdo con los campos habilitados en el formulario»')}.</p></form>`,
      pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="rf-guardar">${icono('guardar', 16)}Guardar</button>`,
    });
    const el = m.elemento; const v = (s) => el.querySelector(s).value.trim();
    el.querySelector('#rf-guardar').addEventListener('click', async () => {
      const pend = ui.validarFormulario(el.querySelector('#rc-form'));
      if (v('#rf-url') && !/^https?:\/\//i.test(v('#rf-url'))) pend.push('La URL debe empezar por http:// o https://.');
      if (!r && lista.some((x) => x.codigo === v('#rf-cod'))) pend.push('Ya existe un recurso con ese código.');
      el.querySelector('.cp-pend')?.remove();
      if (pend.length) { el.querySelector('#rc-form').insertAdjacentHTML('afterbegin', `<div class="cp-pend">${ui.aviso(pend.map(esc).join('<br>'), 'error', 'alerta')}</div>`); return; }
      const g = await repo.guardar('recursosCgca', { ...(r || { fuente: 'CMA', proveedor: p.id, tipo: 'Recurso', valorPrueba: false }), codigo: v('#rf-cod'), idOrigen: r?.idOrigen || v('#rf-cod'), estado: v('#rf-est'), titulo: v('#rf-tit'), autor: v('#rf-aut'), url: v('#rf-url'), isbn: v('#rf-isbn'), anio: v('#rf-anio') ? Number(v('#rf-anio')) : null, programa: v('#rf-prog') || null, area: v('#rf-area') });
      await historial(p.id, r ? 'Edición de recurso' : 'Creación de recurso', `${g.codigo} · ${g.titulo}`);
      m.cerrar(); ui.toast(`Se guardó el recurso «${g.titulo}».`); recargar();
    });
  }
  pintar();
}

/* ---------------- Historial de cargas (RF-CMA-PROV-005) ---------------- */
export async function cargas(cont, { prov }) {
  const p = await repo.obtener('proveedores', prov);
  if (!p) { cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Proveedor' }])}<div class="tarjeta"><div class="vacio"><h2>Proveedor no encontrado</h2></div></div>`; return; }
  const lista = (await repo.listar('cargasRecursos', { proveedor: p.id })).sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((c) => ({ ...c, fechaTxt: fmtFecha(c.fecha), responsableTxt: nombrePersona(c.responsable), duracionTxt: duracion(c.duracionSeg), resultadoTxt: c.resultado === 'EXITOSA' ? 'Exitosa' : 'Fallida' }));
  cont.innerHTML = `${ui.migas([...migasBase, { texto: p.nombre, ruta: `#/recursos/${p.id}` }, { texto: 'Historial de cargas' }])}
    ${ui.encabezadoCampo({ icono: 'lista', rotulo: 'Historial de cargas', titulo: p.recursoElectronico, subtitulo: p.nombre, chips: [ui.chipDato('Ejecuciones', lista.length), ui.marca('DOCUMENTADO', 'E2 RF-CMA-PROV-005 y reglas 5–6 (p. 13–14)')] })}
    <section class="tarjeta"><div id="cg-tabla"></div></section>`;
  ui.montarTabla(cont.querySelector('#cg-tabla'), {
    columnas: [
      { id: 'archivo', titulo: 'Archivo', ordenable: true, render: (c) => `<span class="mono">${esc(c.archivo)}</span>` },
      { id: 'fecha', titulo: 'Fecha de ejecución', ordenable: true, render: (c) => esc(c.fechaTxt) },
      { id: 'responsableTxt', titulo: 'Responsable', ordenable: true },
      { id: 'registros', titulo: 'Cantidad de registros', ordenable: true },
      { id: 'duracionSeg', titulo: 'Duración', ordenable: true, render: (c) => esc(c.duracionTxt) },
      { id: 'resultado', titulo: 'Estado', ordenable: true, render: (c) => ui.chip(c.resultadoTxt, c.resultado === 'EXITOSA' ? 'verde' : 'rojo', c.resultado === 'EXITOSA' ? 'checkCirculo' : 'alerta') },
      { id: 'acc', titulo: 'Acción', render: (c) => `<div class="acciones-fila">${ui.accion('descargar', 'Descargar archivo', `data-desc="${esc(c.id)}"`)}${c.resultado === 'FALLIDA' ? `<button class="btn btn--suave btn--sm" data-error="${esc(c.id)}">Ver error</button>` : ''}</div>` },
    ],
    filas: lista,
    filtros: [
      { id: 'resultado', etiqueta: 'Estado', opciones: [{ valor: 'EXITOSA', texto: 'Exitosa' }, { valor: 'FALLIDA', texto: 'Fallida' }] },
      { id: 'responsableTxt', etiqueta: 'Responsable', opciones: [...new Set(lista.map((c) => c.responsableTxt))].map((x) => ({ valor: x, texto: x })) },
    ],
    busqueda: { campos: ['archivo', 'fechaTxt', 'responsableTxt', 'registros', 'duracionTxt', 'resultadoTxt'], placeholder: 'Filtrar por archivo, fecha, registros…' },
    vacio: 'El proveedor no tiene cargas registradas.',
    alPintar: (tb) => {
      tb.querySelectorAll('[data-error]').forEach((b) => b.addEventListener('click', () => {
        const c = lista.find((x) => x.id === b.dataset.error);
        ui.modal({ titulo: 'Error de la carga', cuerpo: `<dl class="definiciones"><dt>Archivo</dt><dd class="mono">${esc(c.archivo)}</dd><dt>Fecha</dt><dd>${esc(c.fechaTxt)}</dd><dt>Responsable</dt><dd>${esc(c.responsableTxt)}</dd></dl>${ui.aviso(esc(c.error || 'Sin detalle.'), 'error', 'alerta')}`, pie: '<button class="btn btn--suave" data-cerrar>Cerrar</button>' });
      }));
      tb.querySelectorAll('[data-desc]').forEach((b) => b.addEventListener('click', () => {
        const c = lista.find((x) => x.id === b.dataset.desc);
        descargar(c.archivo.replace(/\.(xlsx|xls)$/i, '.csv'), `\ufeffArchivo,Proveedor,Registros,Resultado\r\n${c.archivo},${p.nombre},${c.registros},${c.resultadoTxt}\r\n`);
        ui.toast(`Descarga simulada de «${c.archivo}».`);
      }));
    },
  });
}
