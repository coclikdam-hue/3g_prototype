/**
 * Administración › Competencias, capacidades y niveles de desempeño (HU-75).
 * Fuentes: E2 «Parametrizar CAI: competencias, capacidades y niveles de desempeño», RF-PC-001 a 006 (p. 11–12)
 * [DOCUMENTADO]. «Al parametrizar estos aspectos no deben estar obligatorios en todo»: el formulario pregunta
 * si se requiere cada aspecto (CA4). Valores del catálogo: prueba (Q-4.2-05). Insumo de CAI_CMA30 T_B05 y T_C05.
 */
import * as repo from '../datos/repositorio.js';
import { persona } from '../nucleo/sesion.js';
import { tieneGrupo } from '../nucleo/permisos.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';

export const GRUPO = 'AdministradorParametrizacion';
const TIPOS = { COMPETENCIA: 'Competencia', CAPACIDAD: 'Capacidad' };
const ESTADOS = { ACTIVO: 'Activo', INACTIVO: 'Inactivo' };
const migasBase = [{ texto: 'Administración', ruta: '#/administracion' }, { texto: 'Competencias y niveles', ruta: '#/administracion/competencias' }];

const chipEstado = (e) => ui.chip(ESTADOS[e] || e, e === 'ACTIVO' ? 'verde' : 'gris', e === 'ACTIVO' ? 'checkCirculo' : 'candado');
const ultimoCambio = (r) => `${fmtFecha(r.fechaActualizacion)}${r.usuarioActualizacion && r.usuarioActualizacion !== 'sistema' ? ` · ${persona(r.usuarioActualizacion)?.nombreCompleto || r.usuarioActualizacion}` : ''}`;

function cabecera(activa) {
  return `${ui.encabezadoCampo({ icono: 'diana', rotulo: 'Parametrización académica', titulo: 'Competencias, capacidades y niveles de desempeño',
    subtitulo: 'Catálogo que el CAI asigna a sus momentos (CAI_CMA30 T_B05 y T_C05).',
    chips: [ui.marca('DOCUMENTADO', 'E2 RF-PC-001 a 006 (p. 12)'), ui.marca('INFORMACION_FALTANTE', 'Valores oficiales del catálogo pendientes (Q-4.2-05)')] })}
    <div class="pestanas" role="tablist">
      <a class="pestana" role="tab" href="#/administracion/competencias" aria-selected="${activa === 'competencias'}">${icono('diana', 18)}Competencias y capacidades</a>
      <a class="pestana" role="tab" href="#/administracion/competencias/niveles" aria-selected="${activa === 'niveles'}">${icono('barras', 18)}Grupos de niveles de desempeño</a></div>`;
}

const puedeEditar = () => tieneGrupo([GRUPO]);

/* ---------------- Listado de competencias (RF-PC-001, 002, 005) ---------------- */
export async function listado(cont) {
  const [comps, grupos] = await Promise.all([repo.listar('competenciasCai'), repo.listar('gruposNiveles')]);
  const editar = puedeEditar();
  cont.innerHTML = `${ui.migas(migasBase.slice(0, 1).concat({ texto: 'Competencias y niveles' }))}${cabecera('competencias')}
    <section class="tarjeta">
      <div class="fila fila--entre" style="flex-wrap:wrap;gap:12px"><h3 class="tarjeta__titulo">${icono('lista', 20)}Competencias y capacidades <span class="chip chip--gris">${comps.length}</span></h3>
        ${editar ? `<button class="btn btn--primario" id="cp-crear">${icono('mas', 16)}Crear competencia o capacidad</button>` : ''}</div>
      <div id="cp-tabla"></div></section>`;
  const filas = comps.map((c) => ({ ...c, tipoTxt: TIPOS[c.tipo] || c.tipo, nAf: (c.afirmaciones || []).length, nEv: (c.evidencias || []).length }));
  ui.montarTabla(cont.querySelector('#cp-tabla'), {
    columnas: [
      { id: 'estado', titulo: 'Estado', ordenable: true, render: (c) => chipEstado(c.estado) },
      { id: 'tipoTxt', titulo: 'Tipo', ordenable: true },
      { id: 'nombre', titulo: 'Nombre', ordenable: true, render: (c) => `<b>${esc(c.nombre)}</b>${c.valorPrueba ? ` ${ui.marca('INFORMACION_FALTANTE', 'Valor de prueba')}` : ''}` },
      { id: 'nAf', titulo: 'Afirmaciones / evidencias', render: (c) => `${c.requiere?.afirmaciones === false ? 'No requiere' : `${c.nAf} afirmación(es)`} · ${c.requiere?.evidencias === false ? 'No requiere' : `${c.nEv} evidencia(s)`}` },
      { id: 'fechaActualizacion', titulo: 'Último cambio', ordenable: true, render: (c) => esc(ultimoCambio(c)) },
      { id: 'acc', titulo: 'Acciones', render: (c) => `<div class="acciones-fila">${ui.accion('ojo', 'Consultar', `data-ver="${esc(c.id)}"`)}${editar ? `${ui.accion('lapiz', 'Editar', `data-editar="${esc(c.id)}"`)}${ui.accion(c.estado === 'ACTIVO' ? 'candado' : 'checkCirculo', c.estado === 'ACTIVO' ? 'Inactivar' : 'Activar', `data-estado="${esc(c.id)}"`)}` : ''}</div>` },
    ],
    filas,
    filtros: [{ id: 'estado', etiqueta: 'Estado', opciones: Object.entries(ESTADOS).map(([valor, texto]) => ({ valor, texto })) },
      { id: 'tipo', etiqueta: 'Tipo', opciones: Object.entries(TIPOS).map(([valor, texto]) => ({ valor, texto })) }],
    busqueda: { campos: ['nombre', 'tipoTxt'], placeholder: 'Buscar por nombre' },
    vacio: 'No hay competencias ni capacidades con esos criterios.',
    alPintar: (tb) => {
      tb.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => consultar(comps.find((c) => c.id === b.dataset.ver), grupos)));
      tb.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => formulario(cont, comps.find((c) => c.id === b.dataset.editar), grupos)));
      tb.querySelectorAll('[data-estado]').forEach((b) => b.addEventListener('click', () => cambiarEstado(cont, comps.find((c) => c.id === b.dataset.estado))));
    },
  });
  cont.querySelector('#cp-crear')?.addEventListener('click', () => formulario(cont, null, grupos));
}

function consultar(c, grupos) {
  const g = grupos.find((x) => x.id === c.grupoNiveles);
  const lista = (v, req) => (req === false ? '<p class="texto-3">No requerido.</p>' : (v || []).length ? `<ul>${v.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="texto-3">Sin registros.</p>');
  ui.modal({
    titulo: c.nombre, ancho: true,
    cuerpo: `<dl class="definiciones"><dt>Tipo</dt><dd>${esc(TIPOS[c.tipo] || c.tipo)}</dd><dt>Estado</dt><dd>${chipEstado(c.estado)}</dd><dt>Último cambio</dt><dd>${esc(ultimoCambio(c))}</dd><dt>Fuente</dt><dd>${esc(c.fuente || 'CMA')}</dd></dl>
      <div class="rejilla rejilla--2"><div><h4>Afirmaciones</h4>${lista(c.afirmaciones, c.requiere?.afirmaciones)}</div><div><h4>Evidencias</h4>${lista(c.evidencias, c.requiere?.evidencias)}</div></div>
      <h4>Niveles de desempeño ${g ? `· ${esc(g.nombre)}` : ''}</h4>
      ${c.requiere?.niveles === false ? '<p class="texto-3">No requerido.</p>' : (c.niveles || []).length ? `<table class="tabla tabla--compacta"><thead><tr><th>Nivel</th><th>Descriptor</th></tr></thead><tbody>${c.niveles.map((n) => `<tr><td>${n.nivel}</td><td>${esc(n.descriptor)}</td></tr>`).join('')}</tbody></table>` : '<p class="texto-3">Sin niveles.</p>'}`,
    pie: '<button class="btn btn--suave" data-cerrar>Cerrar</button>',
  });
}

function cambiarEstado(cont, c) {
  const nuevo = c.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
  const m = ui.modal({
    titulo: `${nuevo === 'INACTIVO' ? 'Inactivar' : 'Activar'} ${TIPOS[c.tipo]?.toLowerCase() || 'registro'}`,
    cuerpo: `<p>¿Confirma ${nuevo === 'INACTIVO' ? 'inactivar' : 'activar'} «${esc(c.nombre)}»? ${nuevo === 'INACTIVO' ? 'Dejará de ofrecerse al asignar competencias a un CAI; las asignaciones existentes se conservan.' : 'Volverá a ofrecerse al asignar competencias a un CAI.'}</p>`,
    pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="cp-ok">${nuevo === 'INACTIVO' ? 'Inactivar' : 'Activar'}</button>`,
  });
  m.elemento.querySelector('#cp-ok').addEventListener('click', async () => {
    await repo.guardar('competenciasCai', { ...c, estado: nuevo });
    m.cerrar(); ui.toast(`«${c.nombre}» quedó ${ESTADOS[nuevo].toLowerCase()}.`); listado(cont);
  });
}

/* ---------------- Crear y editar (RF-PC-003, 004; CA4) ---------------- */
function formulario(cont, c, grupos) {
  const req = c?.requiere || {};
  const sino = (id, texto, val) => `<div class="campo"><span class="campo__etiqueta">${esc(texto)}<span class="obligatorio"></span></span>
    <div class="fila" style="gap:16px" role="radiogroup"><label class="fila" style="gap:6px"><input type="radio" name="${id}" value="si" ${val !== false && val !== undefined ? 'checked' : ''}> Sí</label>
    <label class="fila" style="gap:6px"><input type="radio" name="${id}" value="no" ${val === false ? 'checked' : ''}> No</label></div></div>`;
  const m = ui.modal({
    titulo: c ? 'Editar competencia o capacidad' : 'Crear competencia o capacidad', ancho: true,
    cuerpo: `<form id="cp-form" class="pila" novalidate>
      <div class="rejilla rejilla--2">
        <div class="campo"><label for="cp-tipo">Tipo<span class="obligatorio"></span></label><select class="control" id="cp-tipo" data-obligatorio><option value="">Seleccione…</option>${Object.entries(TIPOS).map(([v, t]) => `<option value="${v}" ${c?.tipo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="campo"><label for="cp-nombre">Nombre<span class="obligatorio"></span></label><input class="control" id="cp-nombre" data-obligatorio data-max="200" value="${esc(c?.nombre || '')}"></div>
      </div>
      ${ui.aviso(`Indique si este registro requiere cada aspecto; los que no se requieran no se piden ${ui.marca('DOCUMENTADO', 'E2 p. 12: «el sistema debe permitir o consultar al usuario si requiere cada uno de ellos»')}.`, '', 'info')}
      <div class="rejilla rejilla--3">${sino('req-af', '¿Requiere afirmaciones?', c ? req.afirmaciones : undefined)}${sino('req-ev', '¿Requiere evidencias?', c ? req.evidencias : undefined)}${sino('req-niv', '¿Requiere niveles de desempeño?', c ? req.niveles : undefined)}</div>
      <div class="campo" data-bloque="af"><span class="campo__etiqueta">Afirmaciones</span><div id="cp-af"></div></div>
      <div class="campo" data-bloque="ev"><span class="campo__etiqueta">Evidencias</span><div id="cp-ev"></div></div>
      <div class="campo" data-bloque="niv"><label for="cp-grupo">Grupo de niveles de desempeño</label><select class="control" id="cp-grupo"><option value="">Seleccione…</option>${grupos.filter((g) => g.estado === 'ACTIVO' || g.id === c?.grupoNiveles).map((g) => `<option value="${esc(g.id)}" ${g.id === c?.grupoNiveles ? 'selected' : ''}>${esc(g.nombre)} (${g.niveles.length} niveles)</option>`).join('')}</select>
        <div id="cp-desc" class="texto-3" style="font-size:13px;margin-top:6px"></div></div>
    </form>`,
    pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="cp-guardar">${icono('guardar', 16)}Guardar</button>`,
  });
  const el = m.elemento; const $ = (s) => el.querySelector(s);
  const af = ui.montarEntradaChips($('#cp-af'), { valores: c?.afirmaciones || [], placeholder: 'Escriba una afirmación y pulse Enter' });
  const ev = ui.montarEntradaChips($('#cp-ev'), { valores: c?.evidencias || [], placeholder: 'Escriba una evidencia y pulse Enter' });
  const val = (n) => el.querySelector(`input[name="${n}"]:checked`)?.value || '';
  const sync = () => {
    $('[data-bloque="af"]').hidden = val('req-af') !== 'si';
    $('[data-bloque="ev"]').hidden = val('req-ev') !== 'si';
    $('[data-bloque="niv"]').hidden = val('req-niv') !== 'si';
    const g = grupos.find((x) => x.id === $('#cp-grupo').value);
    $('#cp-desc').innerHTML = g ? g.niveles.map((n) => `Nivel ${n.nivel}: ${esc(n.descriptor)}`).join('<br>') : '';
  };
  el.querySelectorAll('input[type=radio], #cp-grupo').forEach((x) => x.addEventListener('change', sync));
  sync();
  $('#cp-guardar').addEventListener('click', async () => {
    const pend = ui.validarFormulario($('#cp-form'));
    [['req-af', 'afirmaciones'], ['req-ev', 'evidencias'], ['req-niv', 'niveles de desempeño']].forEach(([n, t]) => { if (!val(n)) pend.push(`Indique si requiere ${t}.`); });
    if (val('req-af') === 'si' && !af.valores().length) pend.push('Registre al menos una afirmación o marque que no se requiere.');
    if (val('req-ev') === 'si' && !ev.valores().length) pend.push('Registre al menos una evidencia o marque que no se requiere.');
    if (val('req-niv') === 'si' && !$('#cp-grupo').value) pend.push('Seleccione el grupo de niveles de desempeño o marque que no se requiere.');
    el.querySelector('.cp-pend')?.remove();
    if (pend.length) { $('#cp-form').insertAdjacentHTML('afterbegin', `<div class="cp-pend">${ui.aviso(`<b>Complete antes de guardar:</b><ul>${pend.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`, 'error', 'alerta')}</div>`); return; }
    const g = grupos.find((x) => x.id === $('#cp-grupo').value);
    const reg = {
      ...(c || { fuente: 'CMA · Administrador de parametrización', estado: 'ACTIVO' }),
      tipo: $('#cp-tipo').value, nombre: $('#cp-nombre').value.trim(),
      requiere: { afirmaciones: val('req-af') === 'si', evidencias: val('req-ev') === 'si', niveles: val('req-niv') === 'si' },
      afirmaciones: val('req-af') === 'si' ? af.valores() : [], evidencias: val('req-ev') === 'si' ? ev.valores() : [],
      grupoNiveles: val('req-niv') === 'si' ? g.id : null,
      niveles: val('req-niv') === 'si' ? g.niveles.map((n) => ({ nivel: n.nivel, descriptor: n.descriptor })) : [],
      valorPrueba: c ? c.valorPrueba : false, estadoInfo: c ? c.estadoInfo : 'PROPUESTA_TECNICA',
    };
    const g2 = await repo.guardar('competenciasCai', reg);
    m.cerrar(); ui.toast(`Se guardó «${g2.nombre}».`); listado(cont);
  });
}

/* ---------------- Grupos de niveles de desempeño (RF-PC-006) ---------------- */
export async function niveles(cont) {
  const [grupos, comps] = await Promise.all([repo.listar('gruposNiveles'), repo.listar('competenciasCai')]);
  const editar = puedeEditar();
  cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Grupos de niveles' }])}${cabecera('niveles')}
    <section class="tarjeta">
      <div class="fila fila--entre" style="flex-wrap:wrap;gap:12px"><h3 class="tarjeta__titulo">${icono('barras', 20)}Grupos de niveles de desempeño <span class="chip chip--gris">${grupos.length}</span></h3>
        ${editar ? `<button class="btn btn--primario" id="gn-crear">${icono('mas', 16)}Crear grupo</button>` : ''}</div>
      <div class="pila">${grupos.map((g) => `<article class="sub-tarjeta" data-grupo="${esc(g.id)}">
        <h4>${esc(g.nombre)} ${chipEstado(g.estado)} ${g.valorPrueba ? ui.marca('INFORMACION_FALTANTE', 'Descriptores de prueba') : ''}
          <span class="texto-3" style="font-weight:400;font-size:13px">Usado por ${comps.filter((c) => c.grupoNiveles === g.id).length} registro(s) · ${esc(ultimoCambio(g))}</span>
          ${editar ? `<span style="margin-left:auto" class="acciones-fila">${ui.accion('lapiz', 'Editar grupo', `data-editar-g="${esc(g.id)}"`)}${ui.accion(g.estado === 'ACTIVO' ? 'candado' : 'checkCirculo', g.estado === 'ACTIVO' ? 'Inactivar' : 'Activar', `data-estado-g="${esc(g.id)}"`)}</span>` : ''}</h4>
        <table class="tabla tabla--compacta"><thead><tr><th>Nivel</th><th>Nombre</th><th>Descriptor</th></tr></thead><tbody>${g.niveles.map((n) => `<tr><td>${n.nivel}</td><td>${esc(n.nombre || `Nivel ${n.nivel}`)}</td><td>${esc(n.descriptor)}</td></tr>`).join('')}</tbody></table></article>`).join('') || '<p class="texto-3">Sin grupos.</p>'}</div></section>`;
  cont.querySelector('#gn-crear')?.addEventListener('click', () => formularioGrupo(cont, null));
  cont.querySelectorAll('[data-editar-g]').forEach((b) => b.addEventListener('click', () => formularioGrupo(cont, grupos.find((g) => g.id === b.dataset.editarG))));
  cont.querySelectorAll('[data-estado-g]').forEach((b) => b.addEventListener('click', async () => {
    const g = grupos.find((x) => x.id === b.dataset.estadoG);
    await repo.guardar('gruposNiveles', { ...g, estado: g.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO' });
    ui.toast(`Grupo «${g.nombre}» ${g.estado === 'ACTIVO' ? 'inactivado' : 'activado'}.`); niveles(cont);
  }));
}

function formularioGrupo(cont, g) {
  let filas = g ? structuredClone(g.niveles) : [{ nivel: 1, nombre: 'Nivel 1', descriptor: '' }];
  const m = ui.modal({
    titulo: g ? 'Editar grupo de niveles' : 'Crear grupo de niveles', ancho: true,
    cuerpo: `<form id="gn-form" class="pila" novalidate>
      <div class="campo"><label for="gn-nombre">Nombre del grupo<span class="obligatorio"></span></label><input class="control" id="gn-nombre" data-obligatorio data-max="150" value="${esc(g?.nombre || '')}"></div>
      <div id="gn-niveles"></div>
      <button type="button" class="btn btn--suave btn--sm" id="gn-agregar">${icono('mas', 15)}Agregar nivel</button></form>`,
    pie: `<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="gn-guardar">${icono('guardar', 16)}Guardar</button>`,
  });
  const el = m.elemento;
  const leer = () => { filas = [...el.querySelectorAll('[data-nivel]')].map((f, i) => ({ nivel: i + 1, nombre: f.querySelector('[data-n]').value.trim(), descriptor: f.querySelector('[data-d]').value.trim() })); };
  const pintar = () => {
    el.querySelector('#gn-niveles').innerHTML = filas.map((n, i) => `<div class="fila nivel-fila" data-nivel="${i}" style="gap:8px;align-items:flex-start;margin-bottom:8px">
      <span class="chip chip--verde" style="margin-top:8px">${i + 1}</span>
      <input class="control" data-n value="${esc(n.nombre)}" placeholder="Nombre del nivel" style="max-width:180px" aria-label="Nombre del nivel ${i + 1}">
      <textarea class="control" data-d rows="2" placeholder="Descriptor del nivel" aria-label="Descriptor del nivel ${i + 1}">${esc(n.descriptor)}</textarea>
      ${filas.length > 1 ? ui.accion('papelera', 'Quitar nivel', `data-quitar="${i}"`) : ''}</div>`).join('');
    el.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { leer(); filas.splice(Number(b.dataset.quitar), 1); pintar(); }));
  };
  pintar();
  el.querySelector('#gn-agregar').addEventListener('click', () => { leer(); filas.push({ nivel: filas.length + 1, nombre: `Nivel ${filas.length + 1}`, descriptor: '' }); pintar(); });
  el.querySelector('#gn-guardar').addEventListener('click', async () => {
    leer();
    const pend = ui.validarFormulario(el.querySelector('#gn-form'));
    if (filas.some((f) => !f.descriptor)) pend.push('Cada nivel requiere un descriptor.');
    el.querySelector('.cp-pend')?.remove();
    if (pend.length) { el.querySelector('#gn-form').insertAdjacentHTML('afterbegin', `<div class="cp-pend">${ui.aviso(pend.map(esc).join('<br>'), 'error', 'alerta')}</div>`); return; }
    const reg = await repo.guardar('gruposNiveles', { ...(g || { fuente: 'CMA · Administrador de parametrización', estado: 'ACTIVO', valorPrueba: false }), nombre: el.querySelector('#gn-nombre').value.trim(), niveles: filas });
    // Las competencias que usan el grupo toman los descriptores actualizados.
    if (g) for (const c of await repo.listar('competenciasCai', { grupoNiveles: g.id })) await repo.guardar('competenciasCai', { ...c, niveles: filas.map((n) => ({ nivel: n.nivel, descriptor: n.descriptor })) });
    m.cerrar(); ui.toast(`Se guardó el grupo «${reg.nombre}».`); niveles(cont);
  });
}
