# Prototipo CMA 3.0 — Campo Multidimensional de Aprendizaje

Prototipo funcional en HTML, CSS y JavaScript puro (sin compilación), construido por incrementos
según «Historias de Usuario CMA 3.0 - Prototipo» (77 historias, 9 incrementos).

## Cómo abrirlo
Necesita un servidor estático (los módulos ES y la lectura de JSON no funcionan con doble clic):

```bash
cd prototipo
python -m http.server 8000      # o: npx http-server -p 8000
# abrir http://localhost:8000
```

## Estado
| Incremento | Historias | Estado |
|---|---|---|
| 0. Base visual, datos y simulación | HU-01 a HU-07 | Aprobado |
| 1. CADI fases A y B: parametrización y registro de PAD | HU-08 a HU-15 | Aprobado |
| 2. CADI: Mis campos y planeación «Este es tu CADI» | HU-16 a HU-22 | Aprobado |
| 3. CADI fase C: Estructura (problema, experiencias, actividades, recursos) | HU-23 a HU-35 | Aprobado |
| 4. CADI: acciones formativas y finalización | HU-36 a HU-39 | Aprobado |
| 5. CADI: revisión, aprobación y virtualización (fases D y E) | HU-40 a HU-46 | Aprobado |
| 6. CAI Ruta de Aprendizaje y Genérico | HU-47 a HU-59 | Aprobado |
| 7. CAC: planeación, articulación y reconocimientos | HU-60 a HU-72 | Aprobado |
| 8. Transversal: analítica, recursos, competencias y demostración | HU-73 a HU-77 | Construido, en revisión |

## Estructura (sección 2.1)
- `index.html` — SPA con menú lateral, encabezado y contenedor de vistas.
- `css/tokens.css` — colores, tipografía, radios y sombras (únicos valores visuales). `layout.css`, `componentes.css`, `vistas.css`.
- `js/config.js` — adaptador de datos (`json` | `api`), demora simulada, interruptor de errores.
- `js/datos/repositorio.js` — única puerta a los datos: `listar`, `obtener`, `guardar`, `eliminar`.
- `js/datos/adaptador-json.js` — lee `data/` según `data/manifiesto.json`; guarda cambios en localStorage.
- `js/datos/adaptador-api.js` — misma interfaz, vacía (interfaz real pendiente, Q-5.1-01).
- `js/servicios/` — una función por tópico «cma.*» de los BPMN (registro en `topicos.js`), agrupadas por dominio.
- `js/flujo/maquina-estados.js` — estados, transiciones por perfil y bitácora.
- `js/nucleo/` — sesión (perfil simulado), permisos, enrutador y utilidades.
- `js/componentes/` — íconos, componentes de la línea gráfica y plantilla.
- `js/vistas/` — una vista por pantalla.
- `data/catalogos`, `data/externos` (Academusoft, CGCA, Moodle, personas, Banco de Problemas), `data/cma`.

## Reemplazar datos de prueba por datos reales
1. Reemplazar los archivos de `data/externos/` por extractos con la misma estructura (conservar `idOrigen`), o
2. Implementar `js/datos/adaptador-api.js` y cambiar `adaptador: 'json'` por `'api'` en `js/config.js`.

Los registros llevan `id`, `idOrigen`, `fuente`, `estado`, `fechaCreacion`, `fechaActualizacion`,
`usuarioActualizacion`; los valores sin respaldo documental llevan `valorPrueba: true`.

## Rutas del incremento 1
- `#/administracion` → Parametrización CADI (perfil Administrador CADI): listado, asistente, ruta manual, sincronizar con Académico.
- `#/planeacion` → Administración de PAD (perfiles administradores), `#/planeacion/nuevo` registro de PAD, `#/planeacion/:id/editar`.
- `#/depuracion` → «Reglas configurables» (campos propuestos M03, obligatorios de prueba).

## Rutas del incremento 2
- `#/campos` → Mis campos (perfil Gestor del Conocimiento; otros perfiles consultan su ámbito).
- `#/campos/:id` → tablero del campo (M01); `/contexto` (M02), `/pad` justificación (M03), `/rea` (M04), `/fases` fases de la MCA.
- Las planeaciones viven en `data/cma/planeaciones/<pad>.json`; el manifiesto admite `archivos: [...]` para entidades de varios archivos.
- Catálogos nuevos: `verbos.json`, `fases-mca.json`, `etapas-problema.json`, `apartados-cadi.json`. Reglas nuevas: `ia-justificacion-posgrado`, `ia-redaccion-rea`.

## Rutas del incremento 3
- `#/campos/:id/problema` → Solución de problema / Experiencia de aprendizaje (M06), mapa del problema, etapas y control G_C05.
- `#/campos/:id/actividad/:act` → asistente de actividad (`nueva` con `?etapa=N` o `?experiencia=id`, `&volver=`): información general e idioma, lugares, recursos CGCA/externos/propios, software, fases 4 y 5, instrumentos, fases 7 y 8, competencias (Pregrado).
- `#/campos/:id/actividades` → lienzo por etapas, línea de tiempo, cronograma editable y tabla de actividades (M05).
- `#/campos/:id/recursos` → recursos consolidados de todas las actividades.
- Catálogos nuevos (valores de prueba salvo dimensiones MEDIT): `dimensiones`, `unidades-regionales`, `lineas-traslocales`, `software`, `instrumentos`, `lengua-extranjera`, `competencias-saberpro`, `competencias-especificas`.
- `pad-0025` es un PAD de prueba parametrizado en inglés (escenario 1 de lengua extranjera).

## Rutas del incremento 4
- `#/campos/:id/acciones` → acciones formativas: postulado de Persona Transhumana, mínimo dos mejoras y transformaciones (G_C08); botón «Finalizar planeación».
- «Finalizar planeación» (tablero y acciones) valida los apartados obligatorios (T_C24): con pendientes abre un modal agrupado por etapa con enlaces; sin pendientes pide confirmación y pasa el PAD a «En revisión» (o «En revisión (observado)») con la edición bloqueada y registro en la bitácora.
- `#/campos/:id/documento` → documento imprimible de la planeación («Guardar como PDF»); se abre desde el menú «⋮» del encabezado del campo o desde «Descargar PDF» en Administración del PAD.
- Escenarios de demostración en `data/escenarios/` (lanzador ▦): «CADI incompleto» (REA al 90 % y etapa 4 sin actividad) y «CADI con estructura completa» (solo faltan las acciones formativas). «Restablecer datos de demostración» los deshace.
- Catálogos nuevos (valores de prueba): `postulados.json`, `mejoras.json`. Regla nueva: `minimos-problema-experiencias` (desactivada, F-Q-12).

## Rutas del incremento 5
- `#/campos` para Revisor Facultad, Revisor Posgrados y Revisor EFAD muestra la bandeja de revisión de su nivel; para Virtualidad, la bandeja de PAD por virtualizar. «Ver todos los campos del ámbito» abre la lista de consulta (`#/campos?vista=todos`).
- `#/campos/:id/revision` → pestaña Revisión: el revisor agrega observaciones por apartado, devuelve o aprueba; el profesor ve las observaciones, las marca como atendidas y vuelve a finalizar. Las pestañas y el tablero marcan los apartados con observaciones sin atender.
- `#/campos/:id/publicacion` → pestaña Publicación: «Simular montaje» en Moodle, registro obligatorio del ID del curso y cierre en «Aprobado–Virtualizado», con la trazabilidad completa.
- Escenarios nuevos: «CADI en revisión» y «Recorrido CADI completo» (deja pad-0018 al inicio y borra sus observaciones, correspondencias y cambios de estado posteriores al registro).
- Transiciones nuevas en `estados.json`: aprobación de Posgrados, observación EFAD y virtualización sin EFAD (solo con la regla `efad-no-revisa-posgrado`). Reglas nuevas: `coordinador-puede-observar` (desactivada, F-C-03), `estado-aprobacion-posgrado` (F-Q-16), `efad-no-revisa-posgrado` (desactivada, F-Q-01). Se cambian en la consola de depuración.

## Rutas del incremento 6 (CAI)
- `#/administracion/parametrizacion-cai` → Parametrización CAI (Administrador CAI): Ruta de Aprendizaje asociada al pensum (consulta PAD CAI de Académico) o Genérico, en español o inglés.
- `#/planeacion/cai` → Administración del CAI: registro por tipo (Ruta: facultad/programa o «Transversal» y líder; Genérico: oficina a cargo y correo del área) y competencias opcionales con nivel.
- `#/campos/:id` dispara la vista según el tipo de campo (CADI o CAI). Rutas CAI: `/general` (información, justificación ≤ 4000, REA general), `/estructura` (Diagnóstico, Nivelatorio y momentos adicionales), `/momento/:m`, `/momento/:m/actividad/:act` (asistente de 6 pasos con lugar por semana), `/acciones`, `/revision`, `/publicacion`, `/documento` (completo o `?momento=`).
- Revisión de un solo nivel «General (CAI)» (Administrador CAI y Revisor General); aprobación al estado de la regla `estado-aprobacion-cai` (F-Q-19); virtualización con la regla `virtualizacion-cai` y selección de instancia Moodle (Pregrado, Posgrado o Institución).
- Datos nuevos: `oficinas.json`, `competencias-cai.json`, PAD CAI de Académico y pensum CAI, `pad-cai-001` (Ruta, parcial) y `pad-cai-002` (Genérico). Escenarios «CAI Ruta listo para acciones» y «CAI Genérico en revisión». Reglas: obligatorios por tipo y duraciones de prueba.
- El idioma del campo (ES/EN) cambia rótulos de la planeación CAI.

## Rutas del incremento 7 (CAC)
- `#/planeacion/cac` → Administración del CAC (Administrador CAC): listado y asistente semilla → asociaciones → datos (idioma, denominación, código, facultad, unidad, líder) → resumen. Crea parametrización, PAD tipo CAC y planeación vacía.
- `#/campos/:id` (CAC, Líder del CAC): tablero con 4 etapas. `/general` (justificación con IA, problema del Banco, aportes, postulado transhumanista, enfoque), `/estructura` (momentos), `/momento/:m`, `/momento/:m/experiencia/:e` (datos, grupo y población objetivo, líder, 9 fases), `/momento/:m/experiencia/:e/actividad/:a` (asistente de 6 pasos con lugar por sesión), `/articulacion`, `/reconocimientos`, `/reconocimientos/:sol` (formato MIUF085), `/publicacion` (finalizar, publicar, consultar participación y generar).
- `#/credenciales` → bandeja de Vo.Bo. (Coordinador CAC, Decano, Dirección de Interacción Social, en ese orden) y reconocimientos generados; `#/credenciales/:sol` detalle con firma o devolución.
- Escenarios nuevos: «CAC con las cuatro etapas completas» (`cac-listo`) y «Recorrido CAC desde el inicio» (`recorrido-cac`).
- Reglas nuevas: `estado-finalizacion-cac`, `estado-publicacion-cac`, `plataforma-ejecucion-cac` (Moodle o APP CAC, por validar) y `finalizar-requiere-reconocimiento-cac`.

## Rutas del incremento 8 (transversal)
- `#/analitica` → catálogo de reportes con búsqueda (HU-73). `#/analitica/reporte/:id`: estado y usuario de edición, CGCA sin enlace, campos obligatorios vacíos, historial de estados (versiones, cambios y ediciones de la sesión, evolución por mes), tiempo sin edición (periodo configurable), campos en versión desactualizada y lugares seleccionados (variantes CADI 2025, CADI 2026 y 2.0). Todos exportan CSV.
- `#/analitica/tablero` → panel institucional CADI (HU-74): filtros PAD o código, nivel, facultad y análisis específico; indicadores, panorama, cruce CADI × Moodle, comparativo por facultad ordenable, distribución de estados 1.9 y 2.0, hallazgo de CADI 1.9 sin PAD y detalle con CSV. `#/analitica/programa` → reporte por programa con tabla paginada, búsqueda y PDF (impresión del navegador).
- `#/administracion/competencias` (Administrador de parametrización, HU-75): competencias y capacidades con filtros, crear, consultar, editar, activar o inactivar; el formulario pregunta si se requieren afirmaciones, evidencias y niveles. `/niveles`: grupos de niveles de desempeño y descriptores. El CAI solo ofrece las activas.
- `#/recursos` (Administrador de recursos, HU-76): proveedores con crear, editar, actualizar archivo (carga simulada), descargar recursos (CSV), ver recursos, historial de cambios, historial de cargas e inactivar con confirmación. `#/recursos/:prov`: recursos con filtro de estado, búsqueda, selección múltiple y cambio de estado. `#/recursos/:prov/cargas`: ejecuciones con «Ver error». Los demás perfiles consultan en solo lectura.
- `#/demostracion` (todos los perfiles; también en el lanzador y en Administración, HU-77): escenarios CADI desde cero, incompleto, en revisión, con observaciones, CAI Ruta, CAI Genérico, CAC completo y CAC desde la planeación; fase BPMN actual, siguiente tarea, perfil que la ejecuta, «Cambiar a ese perfil» y «Restablecer». `#/demostracion/pendientes`: elementos marcados por validar, faltantes, contradicciones y valores de prueba, de los datos y de las pantallas.
- Datos nuevos: `externos/historico/cadi-1x.json` (CADI 1.0 y 1.9 de prueba), 12 PAD académicos de prueba, cursos Moodle con código de PAD, proveedores y recursos enriquecidos, `cma/cargas-recursos.json`, `cma/historial-recursos.json`, `catalogos/grupos-niveles.json`, `catalogos/reportes.json`, `catalogos/guia-demostracion.json` y el escenario «CADI con observaciones».
- Reglas nuevas: `dias-sin-edicion` (30, por validar) y `cobertura-incluye-v20` (desactivada, por validar).

## Herramientas
- `#/componentes` — galería de componentes (HU-05).
- `#/depuracion` — entidades cargadas, motor de estados con permisos y bitácora, sistemas simulados y tópicos.
- Lanzador (ícono de cuadrícula) → «Restablecer datos de demostración».

## Decisiones vigentes
- Nombres de personas ficticios en `data/externos/personas/funcionarios.json` (D-18), en lugar de los de los mockups.
- Donde el mockup contradice la documentación se aplica lo documentado conservando el diseño (sección 2.7).
- Tipografía Outfit (licencia SIL OFL) como equivalente libre; paleta muestreada de los mockups (Q-HU-06).
- Parametrización CADI vive en Administración; la administración de PAD en Planeación.
- Registro de PAD: Pregrado (Admin General, Decano, Coordinador); Posgrado (Director y Coordinador de Posgrado).
- La lista de campos obligatorios del PAD es una regla de prueba editable (`data/catalogos/reglas.json`).
- Descargas y «Revisar» se habilitan en incrementos posteriores.
- Completitud = apartados obligatorios completos / obligatorios (D-11). La lista de 7 obligatorios sale de HU-38 CA2 y está marcada por validar.
- Etapas del problema con los nombres de E2 RF-CADIP-009 (D-01); las 9 fases de la MCA van en su propia pestaña.
- Avance general, Colaboración, Trazabilidad y Calidad de datos se muestran «por definir» (D-11). Evidencias queda fuera del alcance (D-12).
- La IA (justificación Posgrado y redacción de REA) es simulada: arma la propuesta con lo escrito y nunca la aplica sin revisión.
- pad-0018 se mantiene «En edición» para poder editar la planeación (el mockup M01 lo muestra «En revisión»).
- Cuatro etapas por campo con una actividad cada una; el REA de la actividad se toma del REA de la solución o experiencia de origen.
- PAD en español: lengua extranjera «No» o «Parcialmente» (justificación ≥ 50 palabras); PAD en inglés: «Totalmente» y nivel 5 forzados.
- Objetivos de las etapas y secciones de la semana no documentados: se muestran «por definir».
- Pantallas pequeñas (≤ 760 px): el menú lateral se abre con el botón de menú del encabezado; pestañas, pasos y tablas se desplazan en horizontal; los bloques se apilan (`css/movil.css`, propuesta técnica: los mockups solo muestran escritorio).
- Los adjuntos (recursos propios, instrumentos) solo guardan el nombre del archivo; vista y descarga simuladas.
- Mejoras: se usa «seleccionar» porque el profesor elige de una lista (E1 RF-CADIP-032 y RF-CADIPOS-035, «mejoras de aprendizaje aplicables»); E2 RF-CADIP-025 dice «registrar». Decisión del 17-12-2026. El catálogo sigue con valores de prueba (Q-4.2-05).
- Antes de pasar a «En revisión» se pide confirmación (propuesta del prototipo); el paso automático sigue por validar (F-Q-03).
- El PDF usa la impresión del navegador; las URL del CGCA quedan visibles y enlazadas.
- Orden de revisión Facultad (Pregrado) o Posgrados → EFAD → Virtualidad (propuesta, F-Q-01). Posgrados aprueba a «Aprobado–Facultad» por defecto (F-Q-16).
- Las observaciones se acumulan como «sin enviar» y se envían al devolver; «Aprobar» se deshabilita mientras haya observaciones sin enviar. Al devolver se notifica al profesor en la campana.
- El coordinador puede registrar observaciones; devolver depende de la regla de prueba `coordinador-puede-observar` (contradicción F-C-03).
- El montaje en Moodle es manual y fuera del CMA; el prototipo lo simula y no ofrece exportación (F-Q-08).
- CAI: el responsable del Genérico se toma de la oficina (dato de prueba, F-Q-24); la parametrización independiente del CAI se hace por analogía con CADI y está por validar; Diagnóstico y Nivelatorio son fijos y no se eliminan.
- CAI: la virtualización está marcada «por validar» y se habilita con regla; las duraciones (48/144/96 horas, 16 semanas Ruta, 2 a 4 Genérico) son valores de prueba editables.
- CAC: catálogos documentados en E2 (postulados transhumanistas RF-CAC-005, población objetivo interna/externa RF-CAC-EXP-004, tipos de aporte y enfoques de evidencia). La lista de postulados de E2 podría reemplazar el catálogo de prueba de CADI (Q-4.2-05). Los ámbitos del CAC siguen como valores de prueba (F-Q-33).
- CAC: el solicitante del reconocimiento es el Líder (F-Q-28); Vo.Bo. Coordinador → Decano → Dirección de Interacción Social (F-Q-30); estados «Planeación finalizada» y «Publicado para ejecución» provisionales (F-Q-09).
- CAC: la etapa 4 se cuenta completa con al menos una solicitud aprobada; una insignia por experiencia; lugar por sesión; el Decano de prueba pertenece a la Facultad de Ciencias Agropecuarias.
- CAC: la interfaz queda en español con un distintivo del idioma; el contenido se registra en el idioma elegido.
- Analítica: el universo de PAD es la unión de los PAD de Académico y los PAD CADI del CMA por código; la cobertura cuenta CADI 1.0 o 1.9 (la 2.0 se suma con la regla `cobertura-incluye-v20`). Los CADI 1.9 sin código académico se cuentan aparte y no entran en los porcentajes por facultad (E2 regla 4).
- Analítica: «versión desactualizada» se interpreta como diferencia entre el PAD del CMA y el PAD vigente en Académico; las variantes CADI 2025 y 2026 filtran por el año de edición de la planeación; las ediciones se cuentan desde el inicio de la sesión. Las tres interpretaciones están por validar.
- Gráficos del tablero: barras de una sola serie en un tono, con valor en texto; los conteos nunca son fijos (E2 regla 6).
- Competencias: al usar un grupo de niveles, la competencia copia sus descriptores; editar el grupo actualiza las competencias que lo usan.
- Recursos: «Tipo de ubicación» (URL o archivo) decide si aparece «Actualizar archivo»; la carga valida solo la extensión (.csv, .xls, .xlsx). La inclusión del módulo en el MVP sigue por validar (P7 7.2.2).
- «Gestión de responsables de campos» (Responsable de Campos) no tiene historia en el plan y queda fuera del prototipo.

## Ecosistema MEDIT

Este prototipo se conecta con los otros tres (Centro de Control, Portal Institucional, CMA 3.0 y Verificador) por medio de `js/ecosistema.js`, un archivo idéntico en los cuatro repositorios. Si cambias uno, copia los otros.

Los cambios de estado de los PAD quedan en la auditoría de MEDIT. El portal muestra el estado y las observaciones de `pad-0018` al profesor, y al estudiante cuando queda virtualizado. Si MEDIT desactiva el módulo CMA 3.0, aparece un aviso en lugar de la aplicación. El enlace `#/inicio?perfil=GestorConocimiento` entra con ese perfil. El lanzador de aplicaciones abre los otros sitios.

- **Menú común.** La franja superior lleva a las otras plataformas. Se esconde al bajar o con su flecha, y vuelve con la pestaña que queda arriba.
- **Sigue funcionando solo.** Sin datos de los otros sitios, todos los módulos se consideran activos.
- **Alcance.** Los sitios comparten datos en el mismo navegador. Lo que se cambia en un computador no se ve en otro dispositivo; en la versión real lo resuelve el API del ecosistema.
- **Probarlo en el computador.** Deja las cuatro carpetas juntas, ejecuta `python -m http.server 8090` en la carpeta que las contiene y abre `http://localhost:8090/prototipo-medit/#ecosistema`.
- **Volver atrás.** La etiqueta `punto-recuperacion-2026-12-30` guarda la versión anterior a la integración. Para recuperarla sin borrar el historial: `git restore --source=punto-recuperacion-2026-12-30 --staged --worktree .` y luego un commit.
