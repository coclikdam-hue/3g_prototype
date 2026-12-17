/**
 * HU-16 CA1. «Mis campos»: campos asignados al perfil con estado, nombre, código, programa y tipo
 * de campo, con búsqueda y filtros (E2 RF-CMA-GES-001 a 003).
 */
import * as repo from '../datos/repositorio.js';
import { filtrarPorAmbito } from '../nucleo/permisos.js';
import { perfilActivo } from '../nucleo/sesion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { catalogo } from '../flujo/maquina-estados.js';
import * as ui from '../componentes/ui.js';
import { completitud, NIVEL, planeacionVacia } from './campo-comun.js';
import * as bandejas from './bandejas.js';
import { REVISORES, REVISORES_CAI } from '../servicios/revision.js';
import * as cai from '../servicios/cai.js';
import * as cac from '../servicios/cac.js';

export async function render(cont, { query = {} } = {}) {
  const grupo = perfilActivo()?.grupo;
  const conBandeja = REVISORES.includes(grupo) || REVISORES_CAI.includes(grupo) || grupo === 'Virtualidad';
  if (conBandeja && query.vista !== 'todos') {
    await (grupo === 'Virtualidad' ? bandejas.virtualidad(cont) : REVISORES_CAI.includes(grupo) ? bandejas.revisionCai(cont) : bandejas.revision(cont));
    cont.querySelector('header')?.insertAdjacentHTML('beforeend', '<p style="margin:6px 0 0"><a href="#/campos?vista=todos">Ver todos los campos del ámbito (consulta)</a></p>');
    return;
  }
  const [pads, programas, planeaciones, apartados, etapas, oficinas, plCac, sols, facultades] = await Promise.all([
    repo.listar('pads'), repo.listar('programas'), repo.listar('planeaciones'), repo.listar('apartadosCadi'), repo.listar('etapasProblema'), repo.listar('oficinas'),
    repo.listar('planeacionesCac'), repo.listar('solicitudesReconocimiento'), repo.listar('facultades')]);
  const p = perfilActivo();
  const esGestor = ['GestorConocimiento', 'ResponsableCAI', 'LiderCAC'].includes(p?.grupo);
  const filas = filtrarPorAmbito(pads).map((pad) => {
    if (pad.tipoCampo === 'CAC') {
      const av = cac.avance(plCac.find((x) => x.pad === pad.id) || cac.planeacionVacia(pad), sols.filter((x) => x.pad === pad.id));
      return { ...pad, nombrePrograma: facultades.find((f) => f.id === pad.facultad)?.nombre || '—', nivel: 'Campo de Aprendizaje Cultural', comp: { completos: av.completas, total: 4, pct: av.total, etiqueta: 'etapas' } };
    }
    if (pad.tipoCampo === 'CAI') {
      const pl = cai.normalizar(planeaciones.find((x) => x.pad === pad.id) || cai.planeacionVaciaCai(pad));
      const area = pad.tipoCAI === 'GENERICO' ? oficinas.find((o) => o.id === pad.oficina)?.nombre : pad.programa === cai.TRANSVERSAL ? 'Transversal' : programas.find((x) => x.id === pad.programa)?.nombre;
      return { ...pad, nombrePrograma: area || '—', nivel: cai.TIPOS_CAI[pad.tipoCAI] || 'CAI', comp: cai.completitud(pl, pad) };
    }
    const pl = planeaciones.find((x) => x.pad === pad.id) || planeacionVacia(pad);
    return {
      ...pad, nombrePrograma: programas.find((x) => x.id === pad.programa)?.nombre || '—', nivel: NIVEL(pad),
      comp: completitud(pl, apartados, etapas),
    };
  });
  cont.innerHTML = `${ui.migas([{ texto: 'Mis campos' }])}
    <header class="fila fila--entre" style="margin-bottom:16px">
      <div>${conBandeja ? `<p style="margin:0 0 6px"><a href="#/campos">${icono('flecha', 14, 'ico--girar')} Volver a la bandeja</a></p>` : ''}<h1 class="titulo-seccion" style="margin:0">Mis campos</h1>
      <p class="subtitulo">${esGestor ? 'Campos de aprendizaje asignados para su planeación.' : `Campos del ámbito del perfil ${esc(p?.rotulo)} (consulta).`}
        ${ui.marca('DOCUMENTADO', 'E2 RF-CMA-GES-001 a 003 (p. 8)')}</p></div>
    </header>
    <div class="rejilla rejilla--4" style="margin-bottom:16px" id="kpis"></div>
    <section class="tarjeta"><div id="tabla"></div></section>`;
  const cuenta = (f) => filas.filter(f).length;
  cont.querySelector('#kpis').innerHTML = [
    ['capas', 'Campos', filas.length],
    ['lapiz', 'En planeación', cuenta((f) => ['EN_EDICION', 'OBSERVADO'].includes(f.estado))],
    ['lupa', 'En revisión', cuenta((f) => f.estado.startsWith('EN_REVISION'))],
    ['checkCirculo', 'Aprobados', cuenta((f) => f.estado.startsWith('APROBADO'))],
  ].map(([ic, t, n]) => `<div class="tarjeta tarjeta--compacta kpi"><span class="enc-campo__icono" style="width:48px;height:48px">${icono(ic, 24)}</span><div><p class="kpi__titulo">${t}</p><div class="kpi__valor">${n}</div></div></div>`).join('');

  const estados = catalogo().filter((e) => filas.some((f) => f.estado === e.id));
  ui.montarTabla(cont.querySelector('#tabla'), {
    busqueda: { campos: ['campo', 'codigo', 'nombrePrograma'], placeholder: 'Buscar por nombre, código o programa' },
    filtros: [
      { id: 'estado', etiqueta: 'Estado', opciones: estados.map((e) => ({ valor: e.id, texto: e.nombre })) },
      { id: 'tipoCampo', etiqueta: 'Tipo de campo', opciones: [...new Set(filas.map((f) => f.tipoCampo))].map((t) => ({ valor: t, texto: t })) },
      { id: 'programa', etiqueta: 'Programa', opciones: [...new Map(filas.map((f) => [f.programa, f.nombrePrograma]))].map(([v, t]) => ({ valor: v, texto: t })) },
    ],
    columnas: [
      { id: 'estado', titulo: 'Estado', ordenable: true, render: (f) => ui.chipEstado(f.estado) },
      { id: 'campo', titulo: 'Campo', ordenable: true, render: (f) => `<a href="#/campos/${esc(f.id)}"><b>${esc(f.campo)}</b></a><br><small class="texto-3">${esc(f.nivel)}</small>` },
      { id: 'codigo', titulo: 'Código', ordenable: true, render: (f) => `<span class="mono">${esc(f.codigo)}</span>` },
      { id: 'nombrePrograma', titulo: 'Programa o área', ordenable: true },
      { id: 'tipoCampo', titulo: 'Tipo de campo', ordenable: true, render: (f) => ui.chip(f.tipoCampo, 'verde-claro') },
      { id: 'comp', titulo: 'Completitud', render: (f) => `<div style="min-width:120px"><small>${f.comp.completos} de ${f.comp.total} ${f.comp.etiqueta || 'apartados'}</small>${ui.barra(f.comp.pct)}</div>` },
      { id: 'fechaAsignacion', titulo: 'Asignación', ordenable: true, render: (f) => fmtFecha(f.fechaAsignacion, false) },
      { id: 'acc', titulo: '', render: (f) => `<a class="btn btn--suave btn--sm" href="#/campos/${esc(f.id)}">${icono('flecha', 15)}Abrir</a>` },
    ],
    filas,
    vacio: esGestor ? 'No tiene campos asignados.' : 'Sin campos en el ámbito del perfil.',
  });
}
