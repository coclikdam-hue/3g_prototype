/**
 * HU-17. Contexto académico e información general del CADI (M02), solo lectura para el profesor.
 * E2 RF-CADIP-001; RF-CADIPOS-001; E1 RF-CADIP-001. Trazabilidad sin sincronización automática (D-08).
 */
import * as repo from '../datos/repositorio.js';
import * as sesion from '../nucleo/sesion.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import { estado as estadoCatalogo } from '../flujo/maquina-estados.js';
import * as ui from '../componentes/ui.js';
import * as c from './campo-comun.js';

export async function render(cont, { id }) {
  const ctx = await c.cargar(id);
  if (!ctx) { c.vistaNoDisponible(cont); return; }
  cont.__ctx = ctx;
  const { pad, par, programa, facultad } = ctx;
  const sem = par?.semilla || {};
  const deAcademico = par?.origenDatos === 'ACADEMICO';
  const origen = (o) => `<span class="origen origen--${o === 'Académico' ? 'aca' : 'cma'}" title="Origen del dato">${o}</span>`;
  const oPar = deAcademico ? 'Académico' : 'CMA';
  const [pensum, moodle] = await Promise.all([
    par?.asociaciones?.length ? repo.listar('pensum', { idOrigen: par.asociaciones[0] }) : [],
    pad.idMoodle ? repo.listar('cursosMoodle', { idCursoMoodle: pad.idMoodle }) : [],
  ]);
  const extracto = pensum[0]?.fechaActualizacion || programa?.fechaActualizacion;
  const semestre = sem.ubicacionSemestral ?? pad.ubicacionSemestral;
  const campo = (ic, etiqueta, valor, o, extra = '') => `<div class="campo campo--ctx"><label>${icono(ic, 17)}${etiqueta}${origen(o)}${extra}</label>
    <div class="control control--lectura">${valor}</div></div>`;
  const chips = (lista) => (lista.length ? lista.map((x) => `<span class="multiple__chip">${esc(x)}</span>`).join('') : '<span class="texto-3">Sin registros</span>');
  const responsables = (pad.responsables || []).map((r) => `${sesion.persona(r.persona)?.nombreCompleto || r.persona}${r.rol === 'Líder' ? ' (Líder)' : ''}`);

  cont.innerHTML = `${c.migasCampo(ctx, 'Contexto académico')}${c.encabezado(ctx, { conEstado: true })}
  ${c.pestanasCampo(ctx, 'contexto')}
  <div class="con-lateral con-lateral--ancho" style="margin-top:16px">
    <section class="tarjeta">
      <h2 class="tarjeta__titulo">${icono('birrete', 24)}Contexto académico del campo ${ui.marca('DOCUMENTADO', 'E2 RF-CADIP-001 (p. 18); RF-CADIPOS-001; E1 RF-CADIP-001')}</h2>
      <p class="subtitulo" style="margin-bottom:14px">Información curricular que enmarca el CADI en la oferta académica. Los datos vienen del PAD y del extracto de Académico; el profesor los consulta en modo solo lectura.</p>
      <div class="rejilla rejilla--3">
        ${campo('documento', 'Denominación', esc(pad.campo), 'CMA')}
        ${campo('lista', 'Código', `<span class="mono">${esc(pad.codigo)}</span>`, 'CMA')}
        ${campo('insignia', 'Estado', esc(estadoCatalogo(pad.estado)?.nombre), 'CMA')}
        ${campo('birrete', 'Programa académico', esc(programa?.nombre || '—'), oPar)}
        ${campo('casa', 'Facultad', esc(facultad?.nombre || '—'), oPar)}
        ${campo('capas', 'Plan de estudios', esc(sem.planEstudios || pensum[0]?.planEstudios || '—'), oPar)}
        ${campo('calendario', 'Semestre', semestre ? `${esc(c.SEMESTRES[semestre] || semestre)} (${c.romano(semestre)})` : '—', oPar)}
        ${campo('base', 'Créditos académicos', esc(sem.creditos ?? pad.creditos ?? '—'), oPar)}
        ${campo('apps', 'Modalidad del programa', `${esc(programa?.modalidadPrograma || '—')} ${ui.marca('REQUIERE_VALIDACION', 'D-07: en CADI «modalidad» es Pregrado o Posgrado; aquí se muestra la modalidad del programa (RF-PROG-001)')}`, 'Académico')}
      </div>
      <div class="rejilla rejilla--2" style="margin-top:4px">
        ${campo('usuarios', 'Responsables', `<div class="fila" style="gap:6px">${chips(responsables)}</div>`, 'CMA')}
        ${campo('nodos', 'Prerrequisitos', `<div class="fila" style="gap:6px">${chips(pad.prerrequisitos?.length ? pad.prerrequisitos : sem.prerrequisitos || [])}</div>`, pad.prerrequisitos?.length ? 'CMA' : oPar)}
      </div>
      ${!par ? ui.aviso('Este PAD no tiene parametrización asociada: los datos curriculares se muestran desde el registro del PAD.', 'ambar', 'info') : ''}
    </section>
    <aside class="tarjeta">
      <h2 class="tarjeta__titulo">${icono('nodos', 24)}Trazabilidad académica ${ui.marca('PROPUESTA_TECNICA', 'D-08: origen de cada dato, fecha del extracto e ID Moodle; sin sincronización automática')}</h2>
      <p class="subtitulo" style="margin-bottom:12px">Origen de los datos del CADI en los sistemas institucionales.</p>
      <ol class="traza">
        <li><span class="traza__ico">${icono('documento', 22)}</span><div><b>PAD</b><small>Plan de Aprendizaje Digital ${ui.marca('CONTRADICCION_DOCUMENTAL', 'D-03: M02 lo llama «Plan Académico de Departamento»; E2 y M03 «Plan de Aprendizaje Digital»')}</small>
          <p>Registro CMA · <span class="mono">${esc(pad.codigo)}</span><br>Última actualización: ${fmtFecha(pad.fechaActualizacion)}</p></div></li>
        <li><span class="traza__ico">${icono('base', 22)}</span><div><b>Sistema Académico</b><small>Academusoft · registro curricular</small>
          <p>${deAcademico ? `Origen: Académico · PAD semilla <span class="mono">${esc(par.padSemilla || '—')}</span>` : par ? 'Origen: parametrización manual en CMA' : 'Sin parametrización'}<br>
          ${extracto ? `Fecha del extracto: ${fmtFecha(extracto)}` : ''}</p>${ui.datoSimulado('Academusoft', extracto)}</div></li>
        <li><span class="traza__ico">${icono('birrete', 22)}</span><div><b>Moodle</b><small>Entorno virtual de aprendizaje</small>
          <p>${moodle[0] ? `ID del curso: <span class="mono">${esc(moodle[0].idCursoMoodle)}</span>` : 'Sin ID de curso registrado. Se registra manualmente en la virtualización (Incremento 5).'}</p></div></li>
      </ol>
      ${ui.aviso('No se simula sincronización automática: la relación con Moodle es por registro manual del ID del curso (E5 00:15:29; E2 RF-CMA-TAB-008).', '', 'info')}
    </aside>
  </div>
  <div class="acciones-pie">
    <button class="btn btn--borde btn--grande" id="borrador" data-editar>${icono('guardar', 18)}Guardar borrador</button>
    <a class="btn btn--primario btn--grande" href="#/campos/${esc(pad.id)}/pad">${icono('flecha', 18)}Continuar a PAD</a>
  </div>`;
  c.montarNavegacion(cont);
  c.bloquear(cont, ctx);
  cont.querySelector('#borrador').addEventListener('click', async () => {
    await c.guardarPlaneacion(ctx, {});
    ui.toast('Borrador guardado. Los datos del contexto académico son de solo lectura.');
  });
}
