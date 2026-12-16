/** Galería interna #/componentes con todos los componentes de la línea gráfica (HU-05 CA4). */
import * as repo from '../datos/repositorio.js';
import { esc } from '../nucleo/util.js';
import { icono, nombresIconos } from '../componentes/iconos.js';
import * as ui from '../componentes/ui.js';

export async function render(cont) {
  const estados = await repo.listar('estados');
  const infos = await repo.listar('estadosInformacion');
  cont.innerHTML = `<div class="galeria pila">
    ${ui.migas([{ texto: 'Herramientas', ruta: '#/depuracion' }, { texto: 'Componentes' }])}
    ${ui.encabezadoCampo({ icono: 'componentes', rotulo: 'Línea gráfica del prototipo', titulo: 'Componentes reutilizables', subtitulo: 'HU-05 · Todos los valores visuales vienen de css/tokens.css',
      chips: [ui.chipDato('Mockups', 'M00–M06'), ui.chipDato('Paleta', 'por validar (Q-HU-06)')],
      acciones: `<button class="btn btn--suave" id="d-modal">${icono('usuarios', 18)}Equipo (2)</button><button class="btn btn--suave" id="d-toast">${icono('historial', 18)}Versiones</button>` })}

    <section class="tarjeta"><h2>Encabezado de campo, migas de pan y chips de dato</h2>
      ${ui.migas([{ texto: 'Mis campos', ruta: '#/campos' }, { texto: 'CADI', ruta: '#/campos' }, { texto: 'Planeación' }])}
      ${ui.encabezadoCampo({ rotulo: 'Campo de Aprendizaje (CADI)', titulo: 'Brecha digital entre zonas urbanas y rurales',
        chips: [ui.chipDato('Programa', 'Ingeniería de Sistemas'), ui.chipDato('Nivel', 'Pregrado'), ui.chipEstado('EN_EDICION', { prefijo: 'Estado: ' })] })}
      ${ui.aviso('Ejemplo con datos de prueba. Los chips «Área» y «Versión» del mockup no se usan: el área no está documentada y no hay requisito de versionado editable (D-10).', '', 'info')}
    </section>

    <section class="tarjeta"><h2>Pestañas</h2>
      ${ui.pestanas([{ id: 'ctx', texto: 'Contexto académico', icono: 'birrete' }, { id: 'pad', texto: 'PAD', icono: 'documento' }, { id: 'rea', texto: 'REA', icono: 'diana' },
        { id: 'prob', texto: 'Problema / Experiencia', icono: 'bandera' }, { id: 'act', texto: 'Actividades', icono: 'lista' }, { id: 'rec', texto: 'Recursos', icono: 'libro' },
        { id: 'evi', texto: 'Evidencias', icono: 'imagen', deshabilitada: true, nota: 'Fuera del alcance: la evidencia ocurre en Moodle (D-12)' }, { id: 'rev', texto: 'Revisión', icono: 'lupa' }, { id: 'pub', texto: 'Publicación', icono: 'enviar' }], 'ctx')}
      <p class="subtitulo" id="pestana-activa">Pestaña activa: ctx</p>
    </section>

    <section class="rejilla rejilla--3">
      <div class="tarjeta"><h2>Indicador circular y barra</h2>
        <div class="kpi">${ui.circular(87)}<div><p class="kpi__titulo">Completitud de la planeación</p><p class="subtitulo">Apartados completos / obligatorios ${ui.marca('PROPUESTA_TECNICA', 'D-11: solo se calcula la completitud')}</p></div></div>
        <div style="margin-top:16px" class="pila">${ui.barra(100)}${ui.barra(67, 'azul')}${ui.barra(40, 'lila')}</div>
      </div>
      <div class="tarjeta"><h2>Chips de estado (catálogo)</h2>
        <div class="fila" style="gap:8px">${estados.map((e) => ui.chipEstado(e.codigo)).join('')}</div>
        <p class="subtitulo" style="margin-top:10px">Tachados: estados de CMA 1.9 inactivos (F-Q-02).</p>
        <h2 style="margin-top:16px">Chips de avance</h2>
        <div class="fila" style="gap:8px">${ui.chip('Completado', 'verde', 'checkCirculo')}${ui.chip('En curso', 'lila', 'reloj')}${ui.chip('Pendiente', 'gris', 'reloj')}${ui.chip('Validado', 'verde', 'check')}</div>
      </div>
      <div class="tarjeta"><h2>Marcas de información y dato simulado</h2>
        <div class="fila" style="gap:8px">${infos.map((i) => ui.marca(i.id, i.descripcion)).join('')}</div>
        <div style="margin-top:14px">${ui.datoSimulado('Academusoft', '2026-02-01T09:00:00')}</div>
        <div style="margin-top:14px">${ui.spinner('Consultando Academusoft…')}</div>
      </div>
    </section>

    <section class="tarjeta"><h2>Tabla con filtros y orden</h2><div id="d-tabla"></div></section>

    <section class="tarjeta"><h2>Formulario con validación</h2>
      <form id="d-form" class="rejilla rejilla--2" novalidate>
        <div class="campo"><label class="obligatorio">${icono('birrete', 18)}Programa académico</label>
          <select class="control" data-obligatorio><option value="">Seleccione…</option><option>Ingeniería de Sistemas</option><option>Ingeniería Industrial</option></select></div>
        <div class="campo"><label class="obligatorio">${icono('capas', 18)}Plan de estudios</label><input class="control" data-obligatorio value="Plan 2024-1"></div>
        <div class="campo"><label class="obligatorio">${icono('base', 18)}Créditos</label>${ui.numero('creditos', 3, { min: 1, max: 12 })}</div>
        <div class="campo"><label class="obligatorio">${icono('usuarios', 18)}Responsables</label><div id="d-multiple" data-obligatorio></div></div>
        <div class="campo" style="grid-column:1/-1"><label class="obligatorio">${icono('documento', 18)}Justificación</label>
          <textarea class="control" data-obligatorio data-max="1000" placeholder="Describa la justificación…"></textarea>
          <span class="campo__ayuda">Límite de prueba de 1.000 caracteres como en M02; el límite real es configurable (D-06).</span></div>
        <div class="fila" style="grid-column:1/-1;justify-content:flex-end"><button type="button" class="btn btn--borde">${icono('guardar', 18)}Guardar borrador</button><button class="btn btn--primario">${icono('flecha', 18)}Validar</button></div>
      </form>
    </section>

    <section class="rejilla rejilla--2">
      <div class="tarjeta"><h2>Línea de tiempo semanal</h2>
        ${ui.lineaTiempo([{ nombre: 'Actividad de prueba 1', semanaInicio: 1, duracion: 1 }, { nombre: 'Actividad de prueba 2', semanaInicio: 2, duracion: 2 }, { nombre: 'Actividad de prueba 3', semanaInicio: 4, duracion: 3 }, { nombre: 'Actividad de prueba 4', semanaInicio: 7, duracion: 2 }], 8)}
        <p class="subtitulo" style="margin-top:8px">Semanas 1…n sin fechas de calendario (D-14).</p>
      </div>
      ${ui.panelAsistente({ descripcion: 'Sugerencias para mejorar la planeación del campo.', sugerencias: [
        { icono: 'documento', titulo: 'Sugerencia de prueba', texto: 'Texto de ejemplo para el componente; no proviene de un modelo de IA.' },
        { icono: 'nodos', titulo: 'Coherencia (simulada)', texto: 'El panel nunca aplica cambios automáticos.' }] })}
    </section>

    <section class="rejilla rejilla--2">
      <div class="tarjeta"><h2>Avisos</h2><div class="pila">
        ${ui.aviso('Información general del proceso.')}${ui.aviso('Recomendación del asistente.', 'lila', 'chispa')}${ui.aviso('Requiere validación institucional.', 'ambar', 'alerta')}${ui.aviso('No se permite combinar Universidad con Experiencia formativa.', 'rojo', 'alerta')}</div></div>
      <div class="tarjeta"><h2>Botones, modal y aviso emergente</h2>
        <div class="fila"><button class="btn btn--primario" id="d-modal2">Abrir modal</button><button class="btn btn--borde" id="d-toast2">Mostrar aviso</button><button class="btn btn--suave" id="d-toast3">Aviso de error</button><button class="btn btn--lila">${icono('chispa', 18)}Lila</button><button class="btn btn--primario" disabled>Deshabilitado</button></div>
        <h2 style="margin-top:18px">Bitácora</h2>
        <ul class="bitacora"><li><div class="bitacora__cuando">10 nov 2025, 11:02</div><div class="bitacora__que">${ui.chipEstado('EN_EDICION')}</div><div class="bitacora__quien">Registro del PAD · persona de prueba</div></li>
          <li><div class="bitacora__cuando">25 nov 2025, 10:24</div><div class="bitacora__que">${ui.chipEstado('EN_EDICION')} → ${ui.chipEstado('EN_REVISION')}</div><div class="bitacora__quien">Finalizar planeación · persona de prueba</div></li></ul>
      </div>
    </section>

    <section class="tarjeta"><h2>Íconos</h2><div class="galeria-iconos">${nombresIconos().map((n) => `<div>${icono(n, 24)}${esc(n)}</div>`).join('')}</div></section>
  </div>`;

  ui.montarPestanas(cont, (id) => { cont.querySelector('#pestana-activa').textContent = `Pestaña activa: ${id}`; });
  const personas = await repo.listar('funcionarios');
  const programas = await repo.listar('programas');
  ui.montarTabla(cont.querySelector('#d-tabla'), {
    busqueda: { campos: ['nombreCompleto', 'cargo'], placeholder: 'Buscar persona…' },
    filtros: [{ id: 'programa', etiqueta: 'Programa', campo: 'programa', opciones: programas.map((p) => ({ valor: p.id, texto: p.nombre })) }],
    columnas: [{ id: 'nombreCompleto', titulo: 'Nombre', ordenable: true }, { id: 'cargo', titulo: 'Cargo', ordenable: true },
      { id: 'programa', titulo: 'Programa', ordenable: true, render: (f) => esc(programas.find((p) => p.id === f.programa)?.nombre || '—') },
      { id: 'fuente', titulo: 'Fuente', render: () => ui.datoSimulado('Fuente de personas') }],
    filas: personas.slice(0, 10),
  });
  ui.montarContadores(cont);
  ui.montarNumeros(cont);
  ui.montarSelectorMultiple(cont.querySelector('#d-multiple'), { opciones: personas.slice(0, 6).map((p) => ({ valor: p.id, texto: p.nombreCompleto })), seleccion: ['per-001'], placeholder: 'Seleccione responsables…' });
  cont.querySelector('#d-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = ui.validarFormulario(e.target);
    ui.toast(p.length ? `Faltan ${p.length} campos obligatorios.` : 'Formulario válido.', p.length ? 'error' : 'ok');
  });
  const abrir = () => ui.modal({ titulo: 'Modal de ejemplo', cuerpo: '<p>Contenido del modal. Se cierra con Esc, con la X o haciendo clic fuera.</p>', pie: '<button class="btn btn--primario" data-cerrar>Entendido</button>' });
  cont.querySelector('#d-modal').addEventListener('click', abrir);
  cont.querySelector('#d-modal2').addEventListener('click', abrir);
  cont.querySelector('#d-toast').addEventListener('click', () => ui.toast('La bitácora se muestra en «Versiones» desde el Incremento 2.', 'aviso'));
  cont.querySelector('#d-toast2').addEventListener('click', () => ui.toast('Cambios guardados.'));
  cont.querySelector('#d-toast3').addEventListener('click', () => ui.toast('Error simulado de integración con Academusoft.', 'error'));
}
