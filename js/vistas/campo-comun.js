/**
 * Piezas comunes de la planeación del CADI (HU-16 a HU-22): carga del contexto del campo,
 * cálculo de completitud, encabezado, pestañas y permisos de edición.
 * Completitud = apartados obligatorios completos / apartados obligatorios (D-11) [PROPUESTA TÉCNICA].
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { filtrarPorAmbito } from '../nucleo/permisos.js';
import { esEditable, estado as estadoCatalogo, bitacora } from '../flujo/maquina-estados.js';
import { validarRea } from '../servicios/planeacion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';

/** Incremento construido: los apartados de incrementos posteriores se muestran deshabilitados. */
export const INCREMENTO = 6;

export const NIVEL = (pad) => (String(pad.tipo || '').endsWith('POSGRADO') ? 'Posgrado' : 'Pregrado');

/** Planeación vacía para un PAD que aún no tiene registro en data/cma/planeaciones. */
export const planeacionVacia = (pad) => ({
  id: null, pad: pad.id, tipoCampo: pad.tipoCampo || 'CADI', justificacion: '',
  reaGeneral: { verbo: '', descripcion: '' }, rea: [], fasesMca: {},
  problemas: [], experiencias: [], actividades: [], recursos: [], accionesFormativas: accionesVacias(),
});

/** Acciones formativas (HU-36, HU-37; E2 RF-CADIP-025). Admite el arreglo vacío de datos anteriores. */
export const accionesVacias = () => ({ postulado: '', mejoras: [], generaTransformacion: null, tipoTransformacion: '', descripcionTransformacion: '' });
export const acciones = (p) => (Array.isArray(p.accionesFormativas) || !p.accionesFormativas ? accionesVacias() : { ...accionesVacias(), ...p.accionesFormativas });
export const MIN_MEJORAS = 2;

/** Pendientes de las acciones formativas (CA2 de HU-36; CA2 y CA3 de HU-37). */
export function pendientesAcciones(p) {
  const a = acciones(p); const pend = [];
  if (!a.postulado) pend.push('Postulado de Persona Transhumana');
  if ((a.mejoras || []).length < MIN_MEJORAS) pend.push(`Mínimo ${MIN_MEJORAS} mejoras (hay ${(a.mejoras || []).length})`);
  if (a.generaTransformacion == null) pend.push('Indicar si se generan transformaciones');
  if (a.generaTransformacion === true) {
    if (!a.tipoTransformacion) pend.push('Tipo de transformación');
    if (!String(a.descripcionTransformacion || '').trim()) pend.push('Descripción de la transformación');
  }
  return pend;
}

/** Reglas de completitud por apartado (HU-38 CA2; E2 RF-CADIP-002 a 026). */
export const COMPLETO = {
  contexto: () => true,
  justificacion: (p) => !!String(p.justificacion || '').trim(),
  reaGeneral: (p) => !!(p.reaGeneral?.verbo && String(p.reaGeneral?.descripcion || '').trim()),
  rea: (p) => (p.rea || []).length > 0 && validarRea(p.rea).valido,
  fasesMca: (p) => [2, 3, 4, 5, 6, 7, 8, 9].every((n) => String(p.fasesMca?.[n] || '').trim()),
  problema: (p) => (p.problemas || []).length > 0,
  experiencias: (p) => (p.experiencias || []).length > 0,
  actividades: (p, etapas = []) => etapas.length > 0 && etapas.every((e) => (p.actividades || []).some((a) => a.etapa === e.numero))
    && (p.actividades || []).every((a) => a.completa),
  recursos: (p) => (p.actividades || []).some((a) => (a.recursos || []).length > 0),
  acciones: (p) => pendientesAcciones(p).length === 0,
  evidencias: () => false,
};

export function completitud(planeacion, apartados, etapas) {
  const obligatorios = apartados.filter((a) => a.obligatorio);
  const completos = obligatorios.filter((a) => COMPLETO[a.clave]?.(planeacion, etapas));
  const pct = obligatorios.length ? Math.round((completos.length / obligatorios.length) * 100) : 0;
  return { total: obligatorios.length, completos: completos.length, pct, pendientes: obligatorios.filter((a) => !completos.includes(a)) };
}

/**
 * Carga todo lo que necesita una pantalla de la planeación.
 * @returns {Promise<null|object>} null si el PAD no existe o no está en el ámbito del perfil.
 */
export async function cargar(id) {
  const pad = await repo.obtener('pads', id);
  if (!pad || (pad.tipoCampo || 'CADI') !== 'CADI' || !filtrarPorAmbito([pad]).length) return null;
  const [pl, apartados, etapas, programa, facultad, par, reglas, observaciones] = await Promise.all([
    repo.listar('planeaciones', { pad: id }), repo.listar('apartadosCadi'), repo.listar('etapasProblema'),
    repo.obtener('programas', pad.programa), repo.obtener('facultades', pad.facultad),
    pad.parametrizacion ? repo.obtener('parametrizaciones', pad.parametrizacion) : null, repo.listar('reglas'),
    repo.listar('revisiones', { pad: id }),
  ]);
  apartados.sort((a, b) => a.orden - b.orden);
  const planeacion = pl[0] || planeacionVacia(pad);
  const p = perfilActivo();
  const editableEstado = esEditable(pad.estado);
  const esGestor = p?.grupo === 'GestorConocimiento' && pad.responsable === p.persona;
  const motivo = !esGestor
    ? `Su perfil (${p?.rotulo}) consulta la planeación; la edita el profesor gestor responsable del campo (E2 RF-CADIP-001).`
    : !editableEstado ? `El PAD está en «${estadoCatalogo(pad.estado)?.nombre}»: la edición está bloqueada (E7 47:53).` : '';
  return {
    pad, planeacion, apartados, etapas, programa, facultad, par,
    observaciones: observaciones.sort((x, y) => String(x.fecha).localeCompare(y.fecha)),
    regla: (rid) => reglas.find((r) => r.id === rid)?.valor,
    editable: esGestor && editableEstado, motivo,
    comp: completitud(planeacion, apartados, etapas),
  };
}

/** Guarda la planeación y marca el PAD con información diligenciada (bloquea su eliminación, HU-12). */
export async function guardarPlaneacion(ctx, cambios) {
  const reg = await repo.guardar('planeaciones', { ...ctx.planeacion, ...cambios });
  ctx.planeacion = reg;
  if (!ctx.pad.informacionDiligenciada) ctx.pad = await repo.guardar('pads', { ...ctx.pad, informacionDiligenciada: true });
  ctx.comp = completitud(reg, ctx.apartados, ctx.etapas);
  return reg;
}

export const vistaNoDisponible = (cont) => {
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos', ruta: '#/campos' }, { texto: 'Campo' }])}
    <div class="tarjeta"><div class="vacio"><div class="vacio__icono">${icono('candado', 36)}</div><h2>Campo no disponible</h2>
    <p>El campo no existe o no está en el ámbito del perfil activo.</p><a class="btn btn--primario" href="#/campos">Volver a Mis campos</a></div></div>`;
};

/* ---------------- Encabezado y pestañas ---------------- */
export const PESTANAS = [
  { id: 'contexto', texto: 'Contexto académico', icono: 'birrete' },
  { id: 'pad', texto: 'PAD', icono: 'documento' },
  { id: 'rea', texto: 'REA', icono: 'diana' },
  { id: 'fases', texto: 'Fases MCA', icono: 'nodos' },
  { id: 'problema', texto: 'Problema / Experiencia', icono: 'bandera' },
  { id: 'actividades', texto: 'Actividades', icono: 'lista' },
  { id: 'recursos', texto: 'Recursos', icono: 'libro' },
  { id: 'acciones', texto: 'Acciones formativas', icono: 'planta' },
  { id: 'evidencias', texto: 'Evidencias', icono: 'imagen', deshabilitada: true, nota: 'Fuera del alcance: la evidencia y la valoración ocurren en Moodle (D-12)' },
  { id: 'revision', texto: 'Revisión', icono: 'lupa' },
  { id: 'publicacion', texto: 'Publicación', icono: 'enviar', nota: 'Virtualización: registro del ID del curso Moodle (D-12)' },
];

/** Observaciones sin atender por apartado (HU-42 CA1). Las observaciones generales van a «revision». */
export const obsPendientes = (ctx, claves) => (ctx.observaciones || []).filter((o) => o.devuelta && !o.atendida && (!claves || claves.includes(o.apartado)));
const clavesDeRuta = (ctx, ruta) => (ruta === 'revision' ? ['general'] : ctx.apartados.filter((a) => a.ruta === ruta).map((a) => a.clave));

export function pestanasCampo(ctx, activa) {
  let html = ui.pestanas(PESTANAS, activa).replace('class="pestanas"', 'class="pestanas pestanas--campo"').replace(/data-pestana="([a-z]+)"/g, (m, id) => `${m} data-ir="#/campos/${esc(ctx.pad.id)}/${id}"`);
  // Marca de observaciones pendientes en cada pestaña (HU-42 CA1)
  PESTANAS.forEach((p) => {
    const n = obsPendientes(ctx, clavesDeRuta(ctx, p.id)).length;
    if (n) html = html.replace(new RegExp(`(data-pestana="${p.id}"[^>]*>)([\\s\\S]*?)(</button>)`), `$1$2<span class="pestana__obs" title="${n} observación(es) sin atender">${n}</span>$3`);
  });
  const obs = activa ? obsPendientes(ctx, clavesDeRuta(ctx, activa)) : [];
  const nombre = (clave) => ctx.apartados.find((a) => a.clave === clave)?.nombre || 'General';
  const aviso = obs.length && activa !== 'revision' ? `<div class="obs-aviso" role="note">${icono('alerta', 18)}<div><b>Observaciones del revisor (${obs.length})</b>
    <ul>${obs.map((o) => `<li><b>${esc(nombre(o.apartado))}:</b> ${esc(o.observacion)} <small class="texto-3">· nivel ${esc(o.nivel)}</small></li>`).join('')}</ul>
    <a href="#/campos/${esc(ctx.pad.id)}/revision">Marcar como atendidas en la pestaña Revisión</a></div></div>` : '';
  return html + aviso;
}

export function montarNavegacion(cont) {
  cont.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.ir; }));
  cont.querySelector('[data-equipo]')?.addEventListener('click', () => verEquipo(cont.__ctx));
  cont.querySelector('[data-versiones]')?.addEventListener('click', () => verVersiones(cont.__ctx));
  cont.querySelector('[data-opciones]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const ancla = e.currentTarget.parentElement;
    const abierto = ancla.querySelector('.desplegable'); document.querySelectorAll('.desplegable').forEach((d) => d.remove()); if (abierto) return;
    ancla.insertAdjacentHTML('beforeend', `<div class="desplegable" role="menu"><h4>Opciones del campo</h4>
      <a class="desplegable__item" role="menuitem" href="#/campos/${esc(cont.__ctx.pad.id)}/documento">${icono('documento', 18)}<div>Descargar PDF<small>Planeación con actividades, recursos y URL del CGCA (HU-39)</small></div></a></div>`);
  });
  // En móvil las pestañas se desplazan en horizontal: deja visible la pestaña activa.
  const tira = cont.querySelector('.pestanas--campo'); const act = tira?.querySelector('[aria-selected="true"]');
  if (tira && act && tira.scrollWidth > tira.clientWidth) tira.scrollLeft = act.offsetLeft - (tira.clientWidth - act.offsetWidth) / 2;
}

export function migasCampo(ctx, actual) {
  const base = [{ texto: 'Mis campos', ruta: '#/campos' }, { texto: ctx.pad.tipoCampo || 'CADI', ruta: `#/campos/${ctx.pad.id}` }, { texto: 'Planeación', ruta: `#/campos/${ctx.pad.id}` }];
  return ui.migas(actual ? [...base, { texto: actual }] : base);
}

/** Encabezado M01–M04: rótulo, título, chips Área, Nivel y Versión, Equipo y Versiones (D-10). */
export function encabezado(ctx, { titulo, icono: ic = 'campo', conEstado = false } = {}) {
  const { pad } = ctx;
  const chips = [
    pad.areaTematica ? `${ui.chipDato('Área', pad.areaTematica)}${ui.marca('REQUIERE_VALIDACION', pad.notaMockup || 'Dato del mockup sin respaldo documental (D-05)')}` : '',
    ui.chipDato('Nivel', NIVEL(pad)),
    pad.version ? `${ui.chipDato('Versión', pad.version)}${ui.marca('REQUIERE_VALIDACION', 'No hay requisito de versionado editable (D-10)')}` : '',
    conEstado ? ui.chipEstado(pad.estado, { prefijo: 'Estado: ' }) : '',
  ].filter(Boolean);
  return ui.encabezadoCampo({
    icono: ic, rotulo: `Campo de Aprendizaje (${pad.tipoCampo || 'CADI'})`, titulo: titulo || pad.campo, chips,
    acciones: `<button class="btn btn--borde" data-equipo>${icono('usuarios', 18)}Equipo (${(pad.responsables || []).length})</button>
      <button class="btn btn--borde" data-versiones>${icono('historial', 18)}Versiones</button>
      <div class="ancla"><button class="btn btn--borde btn--icono" data-opciones aria-label="Más opciones" aria-haspopup="true" title="Más opciones">${icono('puntos', 18)}</button></div>`,
  });
}

/** «Equipo» muestra los responsables del PAD (D-10; E2 RF-AG-006). */
function verEquipo(ctx) {
  ui.modal({ titulo: `Equipo · ${ctx.pad.campo}`, cuerpo: `<div class="tabla-contenedor"><table class="tabla"><thead><tr><th>Rol</th><th>Nombre</th><th>Correo</th><th>Asignación</th></tr></thead><tbody>
    ${(ctx.pad.responsables || []).map((r) => { const per = sesion.persona(r.persona); return `<tr><td>${ui.chip(r.rol, 'verde-claro')}</td><td>${esc(per?.nombreCompleto || r.persona)}</td><td>${esc(r.correo || per?.correo)}</td><td>${fmtFecha(r.fechaAsignacion)}</td></tr>`; }).join('')}
    </tbody></table></div>` });
}

/** «Versiones» muestra la bitácora de cambios de estado (D-10). */
async function verVersiones(ctx) {
  const filas = await bitacora(ctx.pad.id);
  ui.modal({ titulo: `Versiones · ${ctx.pad.campo}`, cuerpo: `${ui.aviso('Historial de cambios de estado (bitácora). El versionado editable y «Publicar versión» no están documentados (D-10).', '', 'info')}
    ${filas.length ? `<ul class="bitacora" style="margin-top:12px">${filas.map((f) => `<li><div class="bitacora__cuando">${fmtFecha(f.fecha)}</div>
      <div class="bitacora__que">${f.estadoAnterior ? `${ui.chipEstado(f.estadoAnterior)} ${icono('flecha', 16)} ` : ''}${ui.chipEstado(f.estadoNuevo)}</div>
      <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)}</div></li>`).join('')}</ul>` : '<p class="texto-3">Sin cambios registrados.</p>'}` });
}

/** Aviso de solo lectura cuando el perfil o el estado no permiten editar. */
export const avisoLectura = (ctx) => (ctx.editable ? '' : ui.aviso(esc(ctx.motivo), 'ambar', 'candado'));

/** Deshabilita los controles de edición de una vista cuando no se puede editar. */
export function bloquear(cont, ctx) {
  if (ctx.editable) return;
  cont.querySelectorAll('[data-editar]').forEach((el) => { el.disabled = true; el.title = ctx.motivo; el.classList.add('sin-permiso'); });
}

export const romano = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][Number(n)] || String(n ?? '—');
export const SEMESTRES = ['', 'Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo'];
