/**
 * Consola de depuración del prototipo:
 *  - HU-01: entidades cargadas y número de registros.
 *  - HU-06: motor de estados, permisos por perfil y bitácora («Versiones»).
 *  - HU-07: sistemas externos simulados (demora, error forzado) y registro de tópicos.
 */
import * as repo from '../datos/repositorio.js';
import { config } from '../config.js';
import * as sesion from '../nucleo/sesion.js';
import { filtrarPorAmbito } from '../nucleo/permisos.js';
import * as motor from '../flujo/maquina-estados.js';
import { ajustes, definirAjustes } from '../servicios/simulador.js';
import { consultarPadAcademico } from '../servicios/academico.js';
import { consultarPersona } from '../servicios/personas.js';
import { TOPICOS } from '../servicios/topicos.js';
import { esc, fmtFecha } from '../nucleo/util.js';
import { icono } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';

export async function render(cont) {
  const defs = repo.definiciones();
  const modificadas = repo.entidadesModificadas();
  const conteos = await Promise.all(Object.keys(defs).map(async (e) => [e, (await repo.listar(e)).length]));
  const aj = ajustes();
  cont.innerHTML = `<div class="pila">
    ${ui.migas([{ texto: 'Herramientas' }, { texto: 'Consola de depuración' }])}
    ${ui.encabezadoCampo({ icono: 'consola', rotulo: 'Herramienta del prototipo', titulo: 'Consola de depuración', subtitulo: 'Capa de datos, motor de estados y sistemas externos simulados (HU-01, HU-06, HU-07)',
      chips: [ui.chipDato('Adaptador', config.adaptador), ui.chipDato('Persistencia', config.persistencia), ui.chipDato('Periodo de prueba', config.periodoPrueba)],
      acciones: `<button class="btn btn--borde" id="btn-reset">${icono('restablecer', 18)}Restablecer datos de demostración</button>` })}

    <section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('base')}Entidades cargadas ${ui.marca('PROPUESTA_TECNICA', 'Estructura de datos del prototipo (sección 2.1 y 2.2)')}</h3>
      <p class="tarjeta__sub">${conteos.length} entidades desde <span class="mono">data/manifiesto.json</span>. En ámbar, las modificadas en esta sesión (localStorage); los archivos originales no cambian.</p>
      <div class="consola-entidades">${conteos.map(([e, n]) => `<div class="consola-entidad ${modificadas.includes(e) ? 'consola-entidad--mod' : ''}"><div>${esc(e)}<small>${esc(defs[e].archivo || `${defs[e].archivos.length} archivos en ${defs[e].archivos[0].replace(/[^/]*$/, "")}`)}${defs[e].sistema ? ` · ${esc(defs[e].sistema)}` : ''}</small></div><b>${n}</b></div>`).join('')}</div>
    </section>

    <section class="rejilla rejilla--2">
      <div class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('sincronizar')}Motor de estados ${ui.marca('PROPUESTA_TECNICA', 'Transiciones propuestas; catálogo en contradicción entre 1.9 y 2.0 (F-C-01)')}</h3>
        <p class="tarjeta__sub">Perfil activo: <b>${esc(sesion.perfilActivo().rotulo)}</b> (${esc(sesion.perfilActivo().grupo)}). Cambie de perfil para probar los permisos.</p>
        <div class="rejilla rejilla--2">
          <div class="campo"><label>PAD de prueba</label><select class="control" id="sel-pad"></select></div>
          <div class="campo"><label>&nbsp;</label><label class="interruptor"><input type="checkbox" id="ver-todos"> Ver todos (ignorar ámbito del perfil)</label></div>
        </div>
        <div id="pad-detalle" style="margin-top:14px"></div>
      </div>
      <div class="tarjeta">
        <h3 class="tarjeta__titulo">${icono('base')}Sistemas externos simulados ${ui.marca('SIMULADO', 'Interfaces reales no documentadas (Q-5.1-01, Q-5.1-02)')}</h3>
        <div class="fila" style="margin-bottom:14px">
          <div class="campo" style="width:160px"><label>Demora (ms)</label><input class="control" type="number" min="0" step="100" id="demora" value="${aj.demoraMs}"></div>
          <label class="interruptor" style="margin-top:22px"><input type="checkbox" id="forzar" ${aj.forzarError ? 'checked' : ''}> Forzar error de integración</label>
        </div>
        <div class="fila">
          <select class="control" id="modalidad" style="width:150px"><option value="PREGRADO">Pregrado</option><option value="POSGRADO">Posgrado</option></select>
          <input class="control" id="texto-pad" placeholder="Código o nombre" style="width:180px">
          <button class="btn btn--primario" id="btn-academico">${icono('buscar', 18)}Consultar Academusoft</button>
          <button class="btn btn--suave" id="btn-personas">${icono('usuario', 18)}Consultar personas</button>
        </div>
        <div id="resultado-externo" style="margin-top:14px"></div>
      </div>
    </section>

    <section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('nodos')}Tópicos «cma.*» de los BPMN ${ui.marca('PROPUESTA_TECNICA', 'Un módulo JavaScript por tópico (sección 2.3)')}</h3>
      <div id="tabla-topicos"></div>
    </section>

    <section class="tarjeta">
      <h3 class="tarjeta__titulo">${icono('engranaje')}Reglas configurables ${ui.marca('REQUIERE_VALIDACION', 'Valores de prueba en data/catalogos/reglas.json')}</h3>
      <p class="tarjeta__sub">Se guardan en esta sesión; «Restablecer datos de demostración» vuelve a los valores del JSON.</p>
      <div class="pila" id="reglas" style="gap:10px"></div>
    </section>

    <section class="tarjeta"><h3 class="tarjeta__titulo">${icono('consola')}Registro</h3><pre class="registro-consola" id="registro"></pre></section>
  </div>`;

  const log = (msg) => { const r = cont.querySelector('#registro'); r.textContent = `[${new Date().toLocaleTimeString()}] ${msg}\n${r.textContent}`; };
  log(`Repositorio iniciado con el adaptador «${config.adaptador}». ${conteos.length} entidades.`);

  cont.querySelector('#btn-reset').addEventListener('click', () => {
    ui.modal({ titulo: 'Restablecer datos de demostración', cuerpo: '<p>Se borrarán los cambios guardados en este navegador y se recargarán los JSON originales.</p>',
      pie: '<button class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--primario" id="ok-r">Restablecer</button>' })
      .elemento.querySelector('#ok-r').addEventListener('click', () => repo.restablecer());
  });

  // ---------- Motor de estados ----------
  const selPad = cont.querySelector('#sel-pad');
  const verTodos = cont.querySelector('#ver-todos');
  const programas = await repo.listar('programas');
  const llenarPads = async (mantener) => {
    const todos = await repo.listar('pads');
    const pads = verTodos.checked ? todos : filtrarPorAmbito(todos);
    selPad.innerHTML = pads.length ? pads.map((p) => `<option value="${esc(p.id)}">${esc(p.id)} · ${esc(p.campo)}</option>`).join('') : '<option value="">(sin PAD en el ámbito del perfil)</option>';
    if (mantener && pads.some((p) => p.id === mantener)) selPad.value = mantener;
    log(`Ámbito del perfil: ${pads.length} de ${todos.length} PAD visibles${verTodos.checked ? ' (ver todos)' : ''}.`);
    pintarPad();
  };
  const pintarPad = async () => {
    const det = cont.querySelector('#pad-detalle');
    const pad = selPad.value ? await repo.obtener('pads', selPad.value) : null;
    if (!pad) { det.innerHTML = ui.aviso('El perfil activo no tiene PAD en su ámbito. Active «Ver todos» o cambie de perfil.', 'ambar', 'alerta'); return; }
    const perfil = sesion.perfilActivo();
    const trans = motor.transicionesDisponibles(pad, perfil);
    det.innerHTML = `
      <dl class="definiciones">
        <dt>Estado</dt><dd>${ui.chipEstado(pad.estado)} ${motor.esEditable(pad.estado) ? ui.chip('Edición habilitada', 'verde', 'lapiz') : ui.chip('Edición bloqueada', 'gris', 'candado')}</dd>
        <dt>Tipo</dt><dd>${esc(pad.tipo)}</dd>
        <dt>Programa</dt><dd>${esc(programas.find((p) => p.id === pad.programa)?.nombre || pad.programa)} ${pad.valorPrueba ? ui.marca('PROPUESTA_TECNICA', 'Registro de prueba') : ''}</dd>
        <dt>Responsable</dt><dd>${esc(sesion.persona(pad.responsable)?.nombreCompleto || '—')}</dd>
        <dt>Última actualización</dt><dd>${fmtFecha(pad.fechaActualizacion)} · ${esc(sesion.persona(pad.usuarioActualizacion)?.nombreCompleto || pad.usuarioActualizacion)}</dd>
      </dl>
      <div class="campo" style="margin-top:12px"><label>Comentario para la bitácora</label><input class="control" id="comentario" placeholder="Opcional"></div>
      <p class="subtitulo" style="margin:12px 0 6px">Transiciones desde «${esc(motor.estado(pad.estado)?.nombre)}»:</p>
      <div class="pila" style="gap:8px">${trans.length ? trans.map((t) => `<div class="fila fila--entre" style="padding:8px 10px;border:1px solid var(--borde);border-radius:10px">
          <div><b>${esc(t.nombre)}</b> → ${ui.chipEstado(t.a)} ${ui.marca(t.estadoInfo, t.nota || '')}<div class="texto-3" style="font-size:12px">${esc(t.tareas)} · ${esc(t.topico)}${t.motivo ? ` · <span style="color:var(--rojo-700)">${esc(t.motivo)}</span>` : ''}</div></div>
          <button class="btn btn--sm ${t.motivo ? 'btn--suave' : 'btn--primario'}" data-destino="${esc(t.a)}">Ejecutar</button></div>`).join('') : ui.aviso('No hay transiciones documentadas desde este estado.', '', 'info')}</div>
      <div class="fila" style="margin-top:12px">
        <select class="control" id="destino-libre" style="width:auto">${motor.catalogo().map((e) => `<option value="${esc(e.codigo)}">${esc(e.nombre)}</option>`).join('')}</select>
        <button class="btn btn--suave btn--sm" id="probar-libre">Probar transición arbitraria</button>
        <button class="btn btn--suave btn--sm" id="ver-bitacora">${icono('historial', 16)}Versiones (bitácora)</button>
      </div>`;
    const ejecutar = async (destino) => {
      const r = await motor.cambiarEstado(pad, destino, perfil, { comentario: det.querySelector('#comentario').value });
      if (r.ok) { ui.toast(`Estado actualizado a «${motor.estado(destino).nombre}».`); log(`OK ${pad.id}: ${pad.estado} → ${destino} por ${perfil.grupo}. Bitácora registrada.`); }
      else { ui.toast(r.motivo, 'error', 6000); log(`RECHAZADO ${pad.id} → ${destino}: ${r.motivo}`); }
      llenarPads(pad.id);
    };
    det.querySelectorAll('[data-destino]').forEach((b) => b.addEventListener('click', () => ejecutar(b.dataset.destino)));
    det.querySelector('#probar-libre').addEventListener('click', () => ejecutar(det.querySelector('#destino-libre').value));
    det.querySelector('#ver-bitacora').addEventListener('click', () => verBitacora(pad));
  };
  selPad.addEventListener('change', pintarPad);
  verTodos.addEventListener('change', () => llenarPads(selPad.value));
  await llenarPads();

  // ---------- Sistemas externos ----------
  cont.querySelector('#demora').addEventListener('change', (e) => { definirAjustes({ demoraMs: Math.max(0, Number(e.target.value)) }); log(`Demora simulada: ${e.target.value} ms`); });
  cont.querySelector('#forzar').addEventListener('change', (e) => { definirAjustes({ forzarError: e.target.checked }); log(`Forzar error de integración: ${e.target.checked ? 'sí' : 'no'}`); });
  const res = cont.querySelector('#resultado-externo');
  const consultar = async (fn, sistema, columnas) => {
    res.innerHTML = ui.spinner(`Consultando ${sistema}…`);
    try {
      const r = await fn();
      res.innerHTML = `<div class="fila fila--entre" style="margin-bottom:8px"><b>${r.datos.length} registros</b>${ui.datoSimulado(r.sistema, r.fechaExtracto)}</div><div id="tabla-ext"></div>`;
      ui.montarTabla(res.querySelector('#tabla-ext'), { columnas, filas: r.datos, vacio: 'Sin resultados en el extracto de prueba' });
      log(`${r.topico}: ${r.datos.length} registros (${r.sistema}).`);
    } catch (err) {
      res.innerHTML = ui.aviso(esc(err.message), 'rojo', 'alerta');
      log(`ERROR ${err.message}`);
    }
  };
  cont.querySelector('#btn-academico').addEventListener('click', () => consultar(
    () => consultarPadAcademico({ modalidad: cont.querySelector('#modalidad').value, texto: cont.querySelector('#texto-pad').value }), 'Academusoft',
    [{ id: 'idOrigen', titulo: 'ID origen', ordenable: true }, { id: 'codigo', titulo: 'Código', ordenable: true }, { id: 'nombre', titulo: 'Nombre', ordenable: true },
      { id: 'nombrePrograma', titulo: 'Programa' }, { id: 'ubicacionSemestral', titulo: 'Semestre', ordenable: true }, { id: 'creditos', titulo: 'Créditos', ordenable: true }]));
  cont.querySelector('#btn-personas').addEventListener('click', () => consultar(
    () => consultarPersona(cont.querySelector('#texto-pad').value), 'la fuente de personas',
    [{ id: 'documento', titulo: 'Documento' }, { id: 'nombreCompleto', titulo: 'Nombre', ordenable: true }, { id: 'correo', titulo: 'Correo' }, { id: 'cargo', titulo: 'Cargo', ordenable: true }]));

  const reglas = await repo.listar('reglas');
  cont.querySelector('#reglas').innerHTML = reglas.map((r) => `<div class="fila fila--entre" style="padding:8px 10px;border:1px solid var(--borde);border-radius:10px">
    <div><b class="mono">${esc(r.id)}</b><div class="texto-3" style="font-size:12.5px">${esc(r.descripcion || '')} · ${esc(r.fuente)}</div></div>
    ${typeof r.valor === 'boolean' ? `<label class="interruptor"><input type="checkbox" data-regla="${esc(r.id)}" ${r.valor ? 'checked' : ''}> ${r.valor ? 'Activa' : 'Inactiva'}</label>`
      : `<span class="mono" style="max-width:50%;text-align:right">${esc(Array.isArray(r.valor) ? r.valor.join(', ') : r.valor && typeof r.valor === 'object' ? Object.entries(r.valor).map(([k, v]) => `${k}: ${v}`).join(' · ') : r.valor)}</span>`}</div>`).join('');
  cont.querySelectorAll('[data-regla]').forEach((i) => i.addEventListener('change', async () => {
    const r = reglas.find((x) => x.id === i.dataset.regla);
    await repo.guardar('reglas', { ...r, valor: i.checked });
    i.parentElement.lastChild.textContent = i.checked ? ' Activa' : ' Inactiva';
    log(`Regla ${r.id} = ${i.checked}`);
  }));

  ui.montarTabla(cont.querySelector('#tabla-topicos'), {
    busqueda: { campos: ['topico', 'funcion', 'tareas'], placeholder: 'Buscar tópico…' },
    columnas: [{ id: 'topico', titulo: 'Tópico BPMN', ordenable: true, render: (f) => `<span class="mono">${esc(f.topico)}</span>` },
      { id: 'funcion', titulo: 'Función', render: (f) => `<span class="mono">${esc(f.funcion)}()</span>` }, { id: 'tareas', titulo: 'Tareas' },
      { id: 'externo', titulo: 'Sistema', render: (f) => (f.externo ? ui.datoSimulado(f.externo) : '<span class="texto-3">CMA</span>') },
      { id: 'aviso', titulo: 'Pendiente', render: (f) => (f.aviso ? ui.marca('REQUIERE_VALIDACION', f.aviso) + ` <span class="texto-3">${esc(f.aviso)}</span>` : '') }],
    filas: TOPICOS.map(({ fn, ...t }) => t),
  });
}

export async function verBitacora(pad) {
  const filas = await motor.bitacora(pad.id);
  ui.modal({ titulo: `Versiones · ${pad.campo}`, cuerpo: filas.length ? `<ul class="bitacora">${filas.map((f) => `<li>
      <div class="bitacora__cuando">${fmtFecha(f.fecha)}</div>
      <div class="bitacora__que">${f.estadoAnterior ? `${ui.chipEstado(f.estadoAnterior)} ${icono('flecha', 16)} ` : ''}${ui.chipEstado(f.estadoNuevo)}</div>
      <div class="bitacora__quien">${esc(f.comentario)} · ${esc(f.nombrePersona)} (${esc(f.perfil)})</div></li>`).join('')}</ul>`
    : '<p class="texto-3">Sin cambios registrados para este PAD.</p>' });
}
