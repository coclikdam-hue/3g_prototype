/**
 * Panel «Demostración» (HU-77) [PROPUESTA TÉCNICA]: escenarios por flujo, siguiente tarea del BPMN con el perfil
 * que la ejecuta, fase BPMN del campo, «Restablecer» y la vista «Pendientes de validación» (CA5).
 * Recorre SE_CADI → EE_CADI, SE_CAI → EE_CAI y SE_CAC → EE_CAC (data/bpmn).
 */
import * as repo from '../datos/repositorio.js';
import { almacen } from '../config.js';
import { cambiarPerfil, listaPerfiles, perfilActivo } from '../nucleo/sesion.js';
import { esc } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';
import * as cac from '../servicios/cac.js';
import * as ecosistema from '../nucleo/ecosistema.js';
import * as rec from '../servicios/reconocimiento.js';

const CLAVE = 'cma3:datos:_demo';
const leerEstado = () => { try { return JSON.parse(almacen.get(CLAVE) || '{}'); } catch { return {}; } };
const guardarEstado = (e) => almacen.set(CLAVE, JSON.stringify(e));
const migasBase = [{ texto: 'Demostración', ruta: '#/demostracion' }];
const rotulo = (id) => listaPerfiles().find((p) => p.id === id)?.rotulo || id;

/**
 * Siguiente tarea del BPMN según el estado del campo (CA2) y fase en la que está (CA3).
 * Devuelve { fase, tareas, nombre, perfil, ruta, fin }.
 */
export async function siguienteTarea(guia, pad) {
  if (!pad) return { fase: 'A', tareas: 'SE', nombre: 'El campo no existe: cargue el escenario.', perfil: null, ruta: null };
  const r = (s) => `#/campos/${pad.id}${s}`;
  const e = pad.estado;
  if (guia.flujo === 'CADI') {
    const posgrado = pad.tipo === 'CADI_POSGRADO';
    return ({
      EN_EDICION: { fase: 'C', tareas: 'T_C01–T_C23', nombre: 'Completar la planeación y finalizarla', perfil: 'GestorConocimiento', ruta: r('') },
      EN_REVISION: { fase: 'D', tareas: posgrado ? 'T_D03, T_D04' : 'T_D02, T_D04', nombre: `Revisar el PAD a nivel ${posgrado ? 'Posgrados' : 'Facultad'}: observar o aprobar`, perfil: posgrado ? 'RevisorPosgrados' : 'RevisorFacultad', ruta: r('/revision') },
      EN_REVISION_OBS: { fase: 'D', tareas: posgrado ? 'T_D03' : 'T_D02', nombre: 'Revisar los ajustes del profesor', perfil: posgrado ? 'RevisorPosgrados' : 'RevisorFacultad', ruta: r('/revision') },
      OBSERVADO: { fase: 'D', tareas: 'T_D06', nombre: 'Ajustar la planeación según las observaciones y reenviar', perfil: 'GestorConocimiento', ruta: r('/revision') },
      APROBADO_FACULTAD: { fase: 'D', tareas: 'T_D08, T_D09', nombre: 'Revisar la estructura del PAD a nivel EFAD', perfil: 'RevisorEFAD', ruta: r('/revision') },
      APROBADO: { fase: 'D', tareas: 'T_D08, T_D09', nombre: 'Revisar la estructura del PAD a nivel EFAD', perfil: 'RevisorEFAD', ruta: r('/revision') },
      APROBADO_EFAD: { fase: 'E', tareas: 'T_E01–T_E04', nombre: 'Montar el curso en Moodle, registrar su ID y virtualizar', perfil: 'Virtualidad', ruta: r('/publicacion') },
      APROBADO_VIRTUALIZADO: { fase: 'E', tareas: 'EE_CADI', nombre: 'PAD CADI aprobado y virtualizado: fin del flujo', perfil: 'GestorConocimiento', ruta: r(''), fin: true },
    })[e] || { fase: 'C', tareas: '—', nombre: `Estado «${e}» sin tarea definida en la guía`, perfil: null, ruta: r('') };
  }
  if (guia.flujo === 'CAI') {
    const aprob = (await repo.listar('reglas', { id: 'estado-aprobacion-cai' }))[0]?.valor || 'APROBADO';
    if (e === aprob && e !== 'APROBADO_VIRTUALIZADO') return { fase: 'E', tareas: 'T_E01–T_E03', nombre: 'Montar el curso del CAI en Moodle y virtualizar', perfil: 'Virtualidad', ruta: r('/publicacion') };
    return ({
      EN_EDICION: { fase: 'C', tareas: 'T_C01–T_C24', nombre: 'Completar los momentos y las acciones; finalizar la planeación', perfil: 'ResponsableCAI', ruta: r('') },
      EN_REVISION: { fase: 'D', tareas: 'T_D02, T_D03', nombre: 'Revisar el CAI: observar o aprobar', perfil: 'AdministradorCAI', ruta: r('/revision') },
      EN_REVISION_OBS: { fase: 'D', tareas: 'T_D02', nombre: 'Revisar los ajustes', perfil: 'AdministradorCAI', ruta: r('/revision') },
      OBSERVADO: { fase: 'D', tareas: 'T_D05', nombre: 'Ajustar la planeación según las observaciones', perfil: 'ResponsableCAI', ruta: r('/revision') },
      APROBADO_VIRTUALIZADO: { fase: 'E', tareas: 'EE_CAI', nombre: 'CAI aprobado y virtualizado: fin del flujo', perfil: 'ResponsableCAI', ruta: r(''), fin: true },
    })[e] || { fase: 'D', tareas: '—', nombre: `Estado «${e}» sin tarea definida en la guía`, perfil: null, ruta: r('') };
  }
  // CAC: la fase sale del avance de las cuatro etapas (HU-62) y del estado.
  const [plan, sols, gen] = await Promise.all([repo.listar('planeacionesCac', { pad: pad.id }), repo.listar('solicitudesReconocimiento', { pad: pad.id }), repo.listar('reconocimientosCac', { pad: pad.id })]);
  if (e === 'PUBLICADO_EJECUCION') {
    return gen.length ? { fase: 'F', tareas: 'EE_CAC', nombre: `Reconocimientos generados (${gen.length}): fin del flujo`, perfil: 'LiderCAC', ruta: r('/publicacion'), fin: true }
      : { fase: 'F', tareas: 'T_F05–T_F07', nombre: 'Consultar participación y generar microcredenciales e insignias', perfil: 'LiderCAC', ruta: r('/publicacion') };
  }
  if (e === 'PLANEACION_FINALIZADA') return { fase: 'F', tareas: 'T_F03, T_F04', nombre: 'Publicar el CAC para su ejecución', perfil: 'LiderCAC', ruta: r('/publicacion') };
  const av = cac.avance(cac.normalizar(plan[0] || cac.planeacionVacia(pad)), sols);
  if (av.pct.general < 100) return { fase: 'B', tareas: 'T_B01–T_B08', nombre: 'Diligenciar «Este es tu CAC»', perfil: 'LiderCAC', ruta: r('/general') };
  if (av.pct.estructura < 100) return { fase: 'C', tareas: 'T_C01–T_C19', nombre: 'Completar momentos, experiencias y actividades', perfil: 'LiderCAC', ruta: r('/estructura') };
  if (av.pct.articulacion < 100) return { fase: 'D', tareas: 'T_D01–T_D05', nombre: 'Registrar la articulación con otros Campos de Aprendizaje', perfil: 'LiderCAC', ruta: r('/articulacion') };
  const enVobo = sols.find((s) => s.estado === 'EN_VOBO');
  if (enVobo) {
    const t = rec.turnoVobo(enVobo);
    return { fase: 'E', tareas: t?.tarea || 'T_E05–T_E07', nombre: `Dar el Vo. Bo. de la solicitud «${enVobo.nombre || enVobo.id}»`, perfil: t?.rol || 'CoordinadorCAC', ruta: `#/credenciales/${enVobo.id}` };
  }
  if (av.pct.reconocimientos < 100) return { fase: 'E', tareas: 'T_E01–T_E04', nombre: 'Seleccionar momento y experiencias y diligenciar las solicitudes', perfil: 'LiderCAC', ruta: r('/reconocimientos') };
  return { fase: 'F', tareas: 'T_F01, T_F02', nombre: 'Finalizar la planeación del CAC', perfil: 'LiderCAC', ruta: r('/publicacion') };
}

/** Panel de escenarios (CA1 a CA4). */
export async function panel(cont) {
  const doc = repo.documento('guiaDemostracion');
  const est = leerEstado();
  const pads = await repo.listar('pads');
  const tarjetas = await Promise.all(doc.escenarios.map(async (g) => {
    const pad = pads.find((p) => p.id === g.pad);
    const hechos = est.inicio?.[g.id] || 0;
    const previo = (g.inicio || [])[hechos];
    const sig = previo ? { ...previo, previo: true } : await siguienteTarea(g, pad);
    return { g, pad, sig, activo: est.activo === g.id };
  }));
  const fases = doc.fases;
  cont.innerHTML = `${ui.migas([{ texto: 'Demostración' }])}
    ${ui.encabezadoCampo({ icono: 'play', rotulo: 'Guía de demostración', titulo: 'Flujos completos CADI, CAI y CAC', subtitulo: 'Cargue un escenario, cambie al perfil que ejecuta la siguiente tarea del BPMN y siga el recorrido.',
      chips: [ui.chipDato('Perfil activo', perfilActivo().rotulo), ui.marca('PROPUESTA_TECNICA', 'HU-77: herramienta de presentación del prototipo')],
      acciones: `<a class="btn btn--suave" href="#/demostracion/pendientes">${icono('alerta', 16)}Pendientes de validación</a>` })}
    ${ui.aviso('Los escenarios modifican los datos de la sesión. «Restablecer» vuelve el escenario a su estado inicial; «Restablecer datos de demostración» (lanzador) borra todos los cambios.', '', 'info')}
    <div class="pila">${tarjetas.map(({ g, pad, sig, activo }) => `<article class="tarjeta demo ${activo ? 'demo--activo' : ''}" data-guia="${esc(g.id)}">
      <div class="demo__cab">
        <div><span class="chip chip--${g.flujo === 'CADI' ? 'verde' : g.flujo === 'CAI' ? 'azul' : 'lila'}">${esc(g.flujo)}</span> <h3 class="demo__titulo">${esc(g.nombre)}</h3>${activo ? ` ${ui.chip('Escenario cargado', 'verde-oscuro', 'checkCirculo')}` : ''}
          <p class="texto-3" style="margin:4px 0 0">${esc(g.descripcion)}</p>
          <p style="margin:6px 0 0;font-size:13px">Campo: <b>${esc(pad?.campo || g.pad)}</b> ${pad ? ui.chipEstado(pad.estado) : ''}</p></div>
        <div class="fila" style="gap:8px;flex-wrap:wrap">
          <button class="btn ${activo ? 'btn--suave' : 'btn--primario'} btn--sm" data-cargar="${esc(g.id)}">${icono(activo ? 'restablecer' : 'play', 15)}${activo ? 'Restablecer' : 'Cargar escenario'}</button></div>
      </div>
      <ol class="fases-bpmn" aria-label="Fase del BPMN">${fases[g.flujo].map((f) => `<li class="${f.id === sig.fase ? 'actual' : fases[g.flujo].findIndex((x) => x.id === f.id) < fases[g.flujo].findIndex((x) => x.id === sig.fase) || sig.fin ? 'hecha' : ''}" title="${esc(f.nombre)}"><b>${f.id}</b><span>${esc(f.nombre)}</span></li>`).join('')}</ol>
      <div class="demo__siguiente">
        <div><small class="texto-3">${sig.fin ? 'Fin del flujo' : 'Siguiente tarea del BPMN'}${sig.previo ? ' · paso de preparación' : ''}</small>
          <div><span class="mono">${esc(sig.tareas)}</span> · <b>${esc(sig.nombre)}</b></div>
          ${sig.perfil ? `<small>Perfil que la ejecuta: <b>${esc(rotulo(sig.perfil))}</b></small>` : ''}</div>
        <div class="fila" style="gap:8px;flex-wrap:wrap">
          ${sig.perfil && sig.ruta ? `<button class="btn btn--primario btn--sm" data-ir="${esc(g.id)}" data-perfil="${esc(sig.perfil)}" data-ruta="${esc(sig.ruta)}">${icono('usuario', 15)}Cambiar a ese perfil</button>` : ''}
          ${sig.previo ? `<button class="btn btn--suave btn--sm" data-hecho="${esc(g.id)}">${icono('check', 15)}Marcar paso como hecho</button>` : ''}</div>
      </div></article>`).join('')}</div>`;

  cont.querySelectorAll('[data-cargar]').forEach((b) => b.addEventListener('click', async () => {
    const g = doc.escenarios.find((x) => x.id === b.dataset.cargar);
    b.disabled = true;
    await repo.cargarEscenario(g.escenario);
    ecosistema.registrar(`Cargó el escenario «${g.nombre}»`, 'Demostración');
    const e = leerEstado(); e.activo = g.id; e.inicio = { ...(e.inicio || {}), [g.id]: 0 }; guardarEstado(e);
    ui.toast(`Escenario «${g.nombre}» en su estado inicial.`);
    panel(cont);
  }));
  cont.querySelectorAll('[data-hecho]').forEach((b) => b.addEventListener('click', () => {
    const e = leerEstado(); e.inicio = { ...(e.inicio || {}), [b.dataset.hecho]: (e.inicio?.[b.dataset.hecho] || 0) + 1 }; guardarEstado(e); panel(cont);
  }));
  cont.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => {
    const e = leerEstado(); e.activo = e.activo || b.dataset.ir; guardarEstado(e);
    if (perfilActivo().id !== b.dataset.perfil) cambiarPerfil(b.dataset.perfil);
    ui.toast(`Perfil activo: ${rotulo(b.dataset.perfil)}.`);
    location.hash = b.dataset.ruta;
  }));
}

/* ------------------------------------------------------------------ */
/* CA5: Pendientes de validación                                       */
/* ------------------------------------------------------------------ */
const ESTADOS_PEND = { REQUIERE_VALIDACION: 'Requiere validación', INFORMACION_FALTANTE: 'Información faltante', CONTRADICCION_DOCUMENTAL: 'Contradicción documental', VALOR_PRUEBA: 'Valor de prueba' };
const VISTAS = ['administracion', 'administracion-cai', 'administracion-pad', 'analitica', 'bandejas', 'cac-actividad', 'cac-cierre', 'cac-comun', 'cac-planeacion', 'cai-actividad', 'cai-comun', 'cai-documento', 'cai-momento',
  'cai-planeacion', 'cai-revision', 'campo-acciones', 'campo-actividad', 'campo-actividades', 'campo-comun', 'campo-contexto', 'campo-documento', 'campo-fases', 'campo-finalizar', 'campo-pad', 'campo-problema',
  'campo-publicacion', 'campo-rea', 'campo-recursos', 'campo-revision', 'campo-tablero', 'competencias', 'credenciales', 'demostracion', 'inicio', 'mis-campos', 'modulo', 'pad-formulario', 'parametrizacion-cac',
  'parametrizacion-cadi', 'parametrizacion-cai', 'recursos'];
const etiquetaRegistro = (r) => r.nombre || r.titulo || r.campo || r.texto || r.rotulo || r.descripcion || r.nombreCompleto || r.codigo || r.id;

/** Recorre todas las entidades cargadas y las marcas de las pantallas. */
async function recolectar() {
  const defs = repo.definiciones();
  const items = [];
  for (const [entidad, def] of Object.entries(defs)) {
    const regs = await repo.listar(entidad);
    regs.forEach((r) => {
      if (r.estadoInfo && ESTADOS_PEND[r.estadoInfo] && r.estadoInfo !== 'VALOR_PRUEBA') {
        items.push({ origen: 'Datos', entidad, archivo: def.archivo || (def.archivos || []).join(', '), id: r.id, tipo: r.estadoInfo, texto: etiquetaRegistro(r), nota: r.notaEstado || r.nota || r.descripcion || r.fuente || '' });
      }
      if (r.valorPrueba === true) items.push({ origen: 'Datos', entidad, archivo: def.archivo || (def.archivos || []).join(', '), id: r.id, tipo: 'VALOR_PRUEBA', texto: etiquetaRegistro(r), nota: r.fuente || '' });
    });
  }
  // Marcas [REQUIERE VALIDACIÓN], [INFORMACIÓN FALTANTE] y [CONTRADICCIÓN] de las pantallas (ui.marca en js/vistas).
  const re = /marca\('(REQUIERE_VALIDACION|INFORMACION_FALTANTE|CONTRADICCION_DOCUMENTAL)',\s*([`'])((?:\\.|(?!\2).)*)\2/g;
  await Promise.all(VISTAS.map(async (v) => {
    try {
      const txt = await (await fetch(`js/vistas/${v}.js`)).text();
      const vistos = new Set();
      for (const m of txt.matchAll(re)) {
        const nota = m[3].replace(/\$\{[^}]*\}/g, '…').replace(/\\'/g, "'");
        if (vistos.has(m[1] + nota)) continue; vistos.add(m[1] + nota);
        items.push({ origen: 'Pantallas', entidad: v, archivo: `js/vistas/${v}.js`, id: '', tipo: m[1], texto: nota, nota: '' });
      }
    } catch { /* sin acceso al código fuente */ }
  }));
  return items;
}

export async function pendientes(cont) {
  cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Pendientes de validación' }])}<div class="tarjeta">${ui.spinner('Recorriendo datos y pantallas…')}</div>`;
  const items = await recolectar();
  const cuenta = (t) => items.filter((i) => i.tipo === t).length;
  cont.innerHTML = `${ui.migas([...migasBase, { texto: 'Pendientes de validación' }])}
    ${ui.encabezadoCampo({ icono: 'alerta', rotulo: 'Guía de demostración', titulo: 'Pendientes de validación del prototipo', subtitulo: 'Elementos marcados como «Requiere validación», «Información faltante», «Contradicción documental» o con valores de prueba.',
      chips: [ui.marca('PROPUESTA_TECNICA', 'HU-77 CA5'), ui.chipDato('Elementos', items.length)] })}
    <div class="rejilla rejilla--4" style="margin-bottom:var(--e-4)">
      ${Object.entries(ESTADOS_PEND).map(([k, t]) => `<div class="stat" data-pend="${k}"><span class="stat__rotulo">${esc(t)}</span><b class="stat__valor">${cuenta(k)}</b></div>`).join('')}</div>
    ${ui.aviso('Las preguntas que resuelven cada pendiente están en la Matriz de Indagación y en «Historias de Usuario CMA 3.0», sección 13 (códigos Q y F-Q citados en cada nota).', '', 'info')}
    <section class="tarjeta"><div id="pd-tabla"></div></section>`;
  ui.montarTabla(cont.querySelector('#pd-tabla'), {
    columnas: [
      { id: 'tipo', titulo: 'Estado', ordenable: true, render: (i) => (i.tipo === 'VALOR_PRUEBA' ? ui.chip('Valor de prueba', 'gris') : ui.marca(i.tipo, '')) },
      { id: 'origen', titulo: 'Origen', ordenable: true },
      { id: 'entidad', titulo: 'Entidad o pantalla', ordenable: true, render: (i) => `<b>${esc(i.entidad)}</b><br><small class="texto-3 mono">${esc(i.archivo)}</small>` },
      { id: 'texto', titulo: 'Elemento', render: (i) => `${i.id ? `<span class="mono texto-3">${esc(i.id)}</span> · ` : ''}${esc(i.texto)}` },
      { id: 'nota', titulo: 'Nota o fuente', render: (i) => `<small>${esc(i.nota)}</small>` },
    ],
    filas: items,
    filtros: [{ id: 'tipo', etiqueta: 'Estado', opciones: Object.entries(ESTADOS_PEND).map(([valor, texto]) => ({ valor, texto })) },
      { id: 'origen', etiqueta: 'Origen', opciones: [{ valor: 'Datos', texto: 'Datos' }, { valor: 'Pantallas', texto: 'Pantallas' }] }],
    busqueda: { campos: ['entidad', 'texto', 'nota', 'id'], placeholder: 'Buscar' },
    vacio: 'Sin pendientes con esos criterios.',
  });
}

