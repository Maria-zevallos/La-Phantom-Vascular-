/**
 * PHANTOM VASCULAR - UNMSM
 * Universidad Nacional Mayor de San Marcos
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * main.js
 *
 * Integración del simulador electromagnético,
 * mecánico, hidráulico y vascular.
 *
 * Geometría exclusivamente bifurcada en Y.
 */

import {
    DEFAULT_PARAMS,
    idealParameters,
    helmholtzField,
    magneticMoment,
    magneticTorque,
    radians,
    degrees
} from "./physics.js";

import {
    buildGeometry
} from "./geometry.js";

import {
    runSimulation,
    dynamicToCSV,
    staticToCSV,
    downloadCSV
} from "./simulation.js";

import {
    createVisualization
} from "./visualization.js";

import {
    createCharts
} from "./charts.js";

import {
    createControls
} from "./controls.js";


// ======================================================
// 1. CONFIGURACIÓN GENERAL
// ======================================================

const APP_CONFIG = Object.freeze({

    name: "Phantom Vascular",

    version: "1.1.0",

    institution: "UNMSM",

    geometry: "bifurcation",

    autoRun: true,

    autoPlay: false,

    defaultModel: "real",

    canvasId: "phantomCanvas",

    ambientTemperature: 25

});


// ======================================================
// 2. ESTADO GLOBAL
// ======================================================

const app = {

    controls: null,

    visualization: null,

    charts: null,

    result: null,

    lastState: null,

    activeModel: "real",

    running: false,

    dirty: true,

    initialized: false

};


// ======================================================
// 3. FUNCIONES AUXILIARES
// ======================================================

function getElement(id) {

    return document.getElementById(id);

}


function setText(id, value) {

    const element = getElement(id);

    if (element) {

        element.textContent = value;

    }

}


function formatNumber(value, decimals = 3) {

    if (!Number.isFinite(value)) {

        return "—";

    }

    return value.toFixed(decimals);

}


function formatScientific(value, decimals = 3) {

    if (!Number.isFinite(value)) {

        return "—";

    }

    return value.toExponential(decimals);

}


function formatUnit(value, unit, decimals = 3) {

    if (!Number.isFinite(value)) {

        return "—";

    }

    return `${value.toFixed(decimals)} ${unit}`;

}


// ======================================================
// 4. ESTADO DE LA INTERFAZ
// ======================================================

function setStatus(message, type = "info") {

    const element = getElement("simulationStatus");

    if (!element) return;

    element.textContent = message;

    element.dataset.status = type;

}


function setDirty(value = true) {

    app.dirty = Boolean(value);

    const indicator = getElement("pendingChanges");

    if (indicator) {

        indicator.hidden = !app.dirty;

    }

}


function setRunning(value) {

    app.running = Boolean(value);

    const loading = getElement("simulationLoading");

    if (loading) {

        loading.hidden = !app.running;

    }

}


// ======================================================
// 5. NORMALIZACIÓN DE PARÁMETROS
// ======================================================

function normalizeState(state) {

    const geometryOptions = {

        ...state.geometryOptions,

        bifurcation: true,

        type: "bifurcation"

    };

    const params = {

        ...DEFAULT_PARAMS,

        ...state.params,

        bifurcation: true

    };

    // Geometría vascular permanentemente bifurcada.

    params.branchAngle = Number(

        geometryOptions.branchAngle ??
        params.branchAngle ??
        30

    );

    geometryOptions.branchAngle = params.branchAngle;

    // Conversión de grados a radianes.
    // Los controles trabajan en grados.
    // El integrador numérico trabaja en radianes.

    const initialAngleDegrees = Number(

        params.initialAngle ?? 0

    );

    params.initialAngle = radians(

        Number.isFinite(initialAngleDegrees)
            ? initialAngleDegrees
            : 0

    );

    // Incremento térmico respecto a la temperatura ambiente.

    if (Number.isFinite(params.temperature)) {

        params.temperatureRise =

            params.temperature -
            APP_CONFIG.ambientTemperature;

    }

    // Corriente como parámetro independiente.
    // El voltaje se utiliza como referencia eléctrica.

    params.supplyMode = "current";

    return {

        params,

        geometryOptions,

        visualOptions: {

            ...state.visualOptions

        },

        includeAC: Boolean(

            state.includeAC ||
            params.currentMode === "AC" ||
            state.model === "ac"

        ),

        playbackSpeed:

            state.playbackSpeed || 1,

        model:

            state.model || "real",

        diagnostics:

            state.diagnostics

    };

}


// ======================================================
// 6. MODELO DINÁMICO ACTIVO
// ======================================================

function getActiveDynamic() {

    if (!app.result) return null;

    const dynamic = app.result.dynamic;

    if (app.activeModel === "ideal") {

        return dynamic.ideal;

    }

    if (app.activeModel === "ac") {

        return dynamic.ac || null;

    }

    return dynamic.real;

}


function getActiveParameters() {

    const dynamic = getActiveDynamic();

    if (dynamic?.params) {

        return {

            ...dynamic.params,

            bifurcation: true

        };

    }

    if (!app.result) {

        return {

            ...DEFAULT_PARAMS,

            bifurcation: true

        };

    }

    const params = {

        ...app.result.params,

        bifurcation: true

    };

    if (app.activeModel === "ideal") {

        return {

            ...idealParameters(params),

            bifurcation: true,

            currentMode: "DC",

            enableWallContact: false

        };

    }

    return {

        ...params,

        bifurcation: true,

        currentMode:

            app.activeModel === "ac"
                ? "AC"
                : "DC"

    };

}


// ======================================================
// 7. DIAGNÓSTICO HIDRÁULICO
// ======================================================

function getFlowRegime(reynolds) {

    if (!Number.isFinite(reynolds)) {

        return "Indeterminado";

    }

    if (reynolds === 0) {

        return "Sin flujo";

    }

    if (reynolds < 2300) {

        return "Laminar";

    }

    if (reynolds < 4000) {

        return "Transición";

    }

    return "Turbulento";

}


function updateDiagnostics(diagnostics) {

    if (!diagnostics) return;

    setText(

        "resultFlowRate",

        formatUnit(
            diagnostics.flowRateLitersPerMinute,
            "L/min",
            3
        )

    );

    setText(

        "resultReynolds",

        formatNumber(
            diagnostics.reynolds,
            1
        )

    );

    setText(

        "resultFlowRegime",

        getFlowRegime(diagnostics.reynolds)

    );

    setText(

        "resultPower",

        formatUnit(
            diagnostics.powerPerCoil,
            "W",
            3
        )

    );

    setText(

        "resultTotalPower",

        formatUnit(
            diagnostics.totalCoilPower,
            "W",
            3
        )

    );

    setText(

        "resultRequiredVoltage",

        formatUnit(
            diagnostics.requiredResistiveVoltage,
            "V",
            2
        )

    );

}


// ======================================================
// 8. RESULTADOS FÍSICOS GENERALES
// ======================================================

function updateResults(result) {

    if (!result) return;

    const r = result.results;

    setText(

        "resultField",

        formatUnit(
            r.field * 1000,
            "mT",
            4
        )

    );

    setText(

        "resultIdealField",

        formatUnit(
            r.idealField * 1000,
            "mT",
            4
        )

    );

    setText(

        "resultMoment",

        formatScientific(r.magneticMoment) +
        " A·m²"

    );

    setText(

        "resultTorque",

        formatUnit(
            r.magneticTorque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "resultMaximumTorque",

        formatUnit(
            r.maximumTorque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "resultElasticTorque",

        formatUnit(
            r.elasticTorque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "resultFluidTorque",

        formatUnit(
            r.fluidTorque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "resultWallTorque",

        formatUnit(
            r.wallTorque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "resultNetTorque",

        formatUnit(
            r.netTorque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "resultAngle",

        formatUnit(
            r.thetaDegrees,
            "°",
            4
        )

    );

    setText(

        "resultIdealAngle",

        formatUnit(
            r.idealThetaDegrees,
            "°",
            4
        )

    );

    setText(

        "resultStiffness",

        formatScientific(r.stiffness) +
        " N·m/rad"

    );

    setText(

        "resultInertia",

        formatScientific(r.inertia) +
        " kg·m²"

    );

    setText(

        "resultCurrent",

        formatUnit(
            r.current,
            "A",
            3
        )

    );

    setText(

        "resultElectricalTau",

        formatUnit(
            r.electricalTau * 1000,
            "ms",
            3
        )

    );

    // Geometría única del simulador.

    setText(

        "resultGeometry",

        "Bifurcación vascular en Y"

    );

    setText(

        "resultCurrentMode",

        result.params.currentMode === "AC"
            ? "Corriente alterna"
            : "Corriente continua"

    );

    const geometry = result.geometry;

    if (geometry?.catheter?.tip) {

        setText(

            "resultDisplacement",

            formatUnit(
                geometry.catheter.tip.x * 1000,
                "mm",
                4
            )

        );

    }

    updateNavigation(geometry);

    updateCriticalCurrents(result);

    updateDiagnostics(

        app.lastState?.diagnostics

    );

}


// ======================================================
// 9. INFORMACIÓN DE NAVEGACIÓN VASCULAR
// ======================================================

function updateNavigation(geometry) {

    if (!geometry) return;

    const navigation = geometry.navigation;

    setText(

        "resultNavigation",

        navigation?.label || "Sin información"

    );

    const indicator = getElement(

        "navigationIndicator"

    );

    if (indicator) {

        indicator.dataset.branch =

            navigation?.branch || "unknown";

        indicator.dataset.reached = String(

            Boolean(navigation?.reached)

        );

    }

}


function updateCriticalCurrents(result) {

    function formatCritical(value) {

        if (Number.isFinite(value)) {

            return formatUnit(
                value,
                "A",
                3
            );

        }

        if (Number.isFinite(value?.current)) {

            return formatUnit(
                value.current,
                "A",
                3
            );

        }

        return "No alcanzada";

    }

    setText(

        "resultCriticalRight",

        formatCritical(
            result.criticalCurrentRight
        )

    );

    setText(

        "resultCriticalLeft",

        formatCritical(
            result.criticalCurrentLeft
        )

    );

}


// ======================================================
// 10. ACTUALIZACIÓN DE CADA FOTOGRAMA
// ======================================================

function updateFrame(frame) {

    if (!frame || !app.result || !app.lastState) {

        return;

    }

    const params = getActiveParameters();

    const current = frame.current;

    const theta = frame.theta;

    // Campo magnético instantáneo.

    const field = helmholtzField(

        params.coilTurns,

        current,

        params.coilRadius

    ) * params.fieldEfficiency;

    // Momento magnético distal.

    const moment = magneticMoment(

        params.microTurns,

        params.microCurrent,

        params.microRadius

    );

    // Torque magnético instantáneo.

    const torque = magneticTorque(

        moment,

        field,

        radians(params.fieldAngle),

        theta

    );

    // Reconstrucción de la geometría bifurcada.

    const geometry = buildGeometry(

        theta,

        params,

        app.lastState.geometryOptions

    );

    setText(

        "liveTime",

        formatUnit(
            frame.time,
            "s",
            3
        )

    );

    setText(

        "liveAngle",

        formatUnit(
            degrees(theta),
            "°",
            4
        )

    );

    setText(

        "liveCurrent",

        formatUnit(
            current,
            "A",
            4
        )

    );

    setText(

        "liveField",

        formatUnit(
            field * 1000,
            "mT",
            4
        )

    );

    setText(

        "liveTorque",

        formatUnit(
            torque * 1e6,
            "µN·m",
            5
        )

    );

    setText(

        "liveDisplacement",

        formatUnit(

            geometry.catheter.tip.x * 1000,

            "mm",

            4

        )

    );

    const dynamic = getActiveDynamic();

    const duration = dynamic

        ? dynamic.time[dynamic.time.length - 1]

        : 0;

    app.controls.updateTimeline(

        frame.time,

        duration

    );

    updateNavigation(geometry);

}


// ======================================================
// 11. MODELOS DE VISUALIZACIÓN
// ======================================================

function loadActiveModel() {

    if (!app.result || !app.lastState) return;

    const dynamic = getActiveDynamic();

    if (!dynamic) {

        setStatus(

            "Ejecuta nuevamente la simulación " +
            "para generar la respuesta AC.",

            "warning"

        );

        return;

    }

    const params = getActiveParameters();

    app.visualization.loadSimulation(

        dynamic,

        params,

        app.lastState.geometryOptions

    );

    app.visualization.setPlaybackSpeed(

        app.controls.playbackSpeed

    );

    const names = {

        ideal: "Modelo ideal DC",

        real: "Modelo con pérdidas DC",

        ac: "Modelo de corriente alterna"

    };

    setText(

        "activeModelLabel",

        names[app.activeModel]

    );

    app.controls.updateTimeline(

        0,

        dynamic.time[dynamic.time.length - 1]

    );

}


function changeModel(model) {

    if (!["ideal", "real", "ac"].includes(model)) {

        return;

    }

    if (

        model === "ac" &&

        app.result &&

        !app.result.dynamic.ac

    ) {

        app.visualization.pause();

        setDirty(true);

        setStatus(

            "Ejecuta la simulación para generar " +
            "la respuesta AC.",

            "warning"

        );

        return;

    }

    app.activeModel = model;

    loadActiveModel();

}


// ======================================================
// 12. VALIDACIÓN DE RESULTADOS NUMÉRICOS
// ======================================================

function validateResults(result) {

    if (!result?.results) {

        throw new Error(

            "No se generaron resultados físicos."

        );

    }

    if (!result.params?.bifurcation) {

        throw new Error(

            "La geometría debe ser bifurcada."

        );

    }

    if (!Number.isFinite(result.results.theta)) {

        throw new Error(

            "La solución angular no es finita."

        );

    }

    for (const name of ["ideal", "real", "ac"]) {

        const data = result.dynamic[name];

        if (!data) continue;

        if (!data.time.length) {

            throw new Error(

                `El modelo ${name} no generó datos.`

            );

        }

        for (const key of [

            "time",

            "theta",

            "omega",

            "current",

            "magneticField",

            "magneticTorque",

            "wallTorque",

            "totalTorque",

            "tipX",

            "tipY",

            "clearance"

        ]) {

            const values = data[key];

            if (

                !values ||

                values.length !== data.time.length ||

                !Array.from(values).every(Number.isFinite)

            ) {

                throw new Error(

                    `Resultado inválido: ${name}.${key}. ` +

                    "Revisa los parámetros y el paso temporal."

                );

            }

        }

    }

}


// ======================================================
// 13. EJECUCIÓN PRINCIPAL DEL SIMULADOR
// ======================================================

async function executeSimulation(rawState) {

    if (app.running) return;

    setRunning(true);

    app.visualization.pause();

    setStatus(

        "Resolviendo el modelo vascular bifurcado...",

        "loading"

    );

    const startTime = performance.now();

    try {

        const state = normalizeState(rawState);

        // Ejecutar el modelo electromagnético y mecánico.

        const result = runSimulation(

            state.params,

            state.geometryOptions,

            state.includeAC

        );

        validateResults(result);

        app.lastState = state;

        app.result = result;

        app.activeModel =

            state.params.currentMode === "AC"

                ? "ac"

                : state.model;

        if (

            app.activeModel === "ac" &&

            !result.dynamic.ac

        ) {

            app.activeModel = "real";

        }

        // Actualizar las siete gráficas científicas.

        app.charts.updateAll(result);

        // Actualizar las capas de visualización.

        app.visualization.setOptions(

            state.visualOptions

        );

        // Actualizar resultados físicos generales.

        updateResults(result);

        // Cargar el modelo dinámico seleccionado.
        // setModel emite el evento onModelChange.

        app.controls.setModel(

            app.activeModel

        );

        setDirty(false);

        const elapsed =

            performance.now() - startTime;

        setText(

            "calculationTime",

            formatUnit(
                elapsed,
                "ms",
                1
            )

        );

        setStatus(

            "Simulación vascular bifurcada completada.",

            "success"

        );

        if (APP_CONFIG.autoPlay) {

            app.visualization.play();

        }

        return result;

    } catch (error) {

        console.error(

            "Error en Phantom Vascular:",

            error

        );

        setDirty(true);

        setStatus(

            error.message,

            "error"

        );

        throw error;

    } finally {

        setRunning(false);

    }

}


// ======================================================
// 14. CAMBIOS EN LOS CONTROLES
// ======================================================

function handleParameterChange(

    rawState,

    key,

    validation

) {

    const state = normalizeState(rawState);

    setDirty(true);

    app.visualization.pause();

    updateDiagnostics(

        state.diagnostics

    );

    if (!validation.valid) {

        setStatus(

            "Revisa los parámetros ingresados.",

            "error"

        );

        return;

    }

    // Vista preliminar de la geometría.
    // El cálculo dinámico se realiza al ejecutar.

    const geometryKeys = [

        "bifurcation",

        "branchAngle",

        "branchLength",

        "vesselDiameter",

        "catheterLength",

        "outerDiameter",

        "initialAngle",

        "geometry",

        "preset",

        "reset",

        "external"

    ];

    if (geometryKeys.includes(key)) {

        // initialAngle ya está convertido a radianes.

        app.visualization.setScene(

            state.params.initialAngle || 0,

            state.params,

            state.geometryOptions,

            state.params.coilCurrent

        );

    }

    setText(

        "resultGeometry",

        "Bifurcación vascular en Y"

    );

    setStatus(

        "Parámetros modificados. Ejecuta la simulación.",

        "warning"

    );

}


// ======================================================
// 15. REPRODUCCIÓN Y PAUSA
// ======================================================

function playSimulation() {

    if (!app.result || app.dirty) {

        setStatus(

            "Ejecuta la simulación antes de reproducir.",

            "warning"

        );

        return;

    }

    app.visualization.play();

    setStatus(

        "Reproduciendo simulación vascular.",

        "info"

    );

}


function pauseSimulation() {

    app.visualization?.pause();

    setStatus(

        "Simulación pausada.",

        "info"

    );

}


function seekSimulation(time) {

    if (!app.result || app.dirty) return;

    app.visualization.seek(time);

}


// ======================================================
// 16. CONTROL DEL ZOOM
// ======================================================

function handleZoom(action) {

    switch (action) {

        case "in":

            app.visualization.zoomIn();

            break;

        case "out":

            app.visualization.zoomOut();

            break;

        case "reset":

            app.visualization.resetZoom();

            break;

    }

}


// ======================================================
// 17. EXPORTACIÓN DE RESULTADOS
// ======================================================

function handleExport(type, chartName = null) {

    // La configuración puede exportarse sin ejecutar.

    if (type === "configuration") {

        app.controls.exportConfiguration();

        return;

    }

    if (!app.result || app.dirty) {

        setStatus(

            "Ejecuta la simulación antes de exportar.",

            "warning"

        );

        return;

    }

    const prefix =

        `phantom_bifurcado_${app.activeModel}`;

    switch (type) {

        case "csv": {

            const dynamic = getActiveDynamic();

            if (!dynamic) return;

            downloadCSV(

                dynamicToCSV(dynamic),

                `${prefix}_dinamica.csv`

            );

            break;

        }

        case "static": {

            downloadCSV(

                staticToCSV(app.result.staticCurve),

                "phantom_bifurcado_estatica.csv"

            );

            break;

        }

        case "png": {

            app.visualization.exportPNG(

                `${prefix}.png`

            );

            break;

        }

        case "chart": {

            app.charts.exportPNG(

                chartName,

                `phantom_bifurcado_${chartName}.png`

            );

            break;

        }

    }

}


// ======================================================
// 18. BOTONES COMPLEMENTARIOS
// ======================================================

function bindAdditionalButtons() {

    getElement("exportStaticCSV")

        ?.addEventListener("click", () => {

            handleExport("static");

        });

    getElement("exportConfiguration")

        ?.addEventListener("click", () => {

            handleExport("configuration");

        });

    getElement("exportAllCharts")

        ?.addEventListener("click", () => {

            if (!app.result || app.dirty) {

                setStatus(

                    "Ejecuta primero la simulación.",

                    "warning"

                );

                return;

            }

            for (const name of

                Object.keys(app.charts.charts)) {

                app.charts.exportPNG(

                    name,

                    `phantom_bifurcado_${name}.png`

                );

            }

        });

    getElement("fullscreenSimulation")

        ?.addEventListener("click", async () => {

            const panel = getElement(

                "visualizationPanel"

            );

            if (!panel) return;

            try {

                if (document.fullscreenElement) {

                    await document.exitFullscreen();

                } else {

                    await panel.requestFullscreen();

                }

            } catch (error) {

                setStatus(

                    "Pantalla completa no disponible.",

                    "warning"

                );

            }

        });

}


// ======================================================
// 19. RESTAURACIÓN DEL SIMULADOR
// ======================================================

function resetSimulation() {

    app.visualization.pause();

    app.visualization.resetZoom();

    app.visualization.reset();

    app.charts.clear();

    app.result = null;

    app.lastState = null;

    app.activeModel = "real";

    setDirty(true);

    for (const element of

        document.querySelectorAll("[data-result]")) {

        element.textContent = "—";

    }

    const indicator = getElement(

        "navigationIndicator"

    );

    if (indicator) {

        indicator.dataset.branch = "unknown";

        indicator.dataset.reached = "false";

    }

    setText(

        "resultGeometry",

        "Bifurcación vascular en Y"

    );

    setText(

        "activeModelLabel",

        "Modelo con pérdidas DC"

    );

    setText(

        "calculationTime",

        "—"

    );

    app.controls.updateTimeline(0);

    setStatus(

        "Configuración bifurcada restaurada. " +

        "Ejecuta nuevamente la simulación.",

        "info"

    );

}


// ======================================================
// 20. INICIALIZACIÓN GENERAL
// ======================================================

function initializeApp() {

    if (app.initialized) return;

    try {

        // ----------------------------------------------
        // VISUALIZACIÓN VASCULAR
        // ----------------------------------------------

        app.visualization = createVisualization(

            APP_CONFIG.canvasId

        );

        app.visualization.onFrame = updateFrame;

        // ----------------------------------------------
        // GRÁFICAS CIENTÍFICAS
        // ----------------------------------------------

        app.charts = createCharts();

        // ----------------------------------------------
        // PARÁMETROS INICIALES
        // ----------------------------------------------

        app.controls = createControls({

            params: {

                ...DEFAULT_PARAMS,

                // Bobinas externas.

                coilCurrent: 3.6,

                coilTurns: 150,

                coilRadius: 0.05,

                voltage: 30,

                // Microbobina distal.

                microTurns: 2000,

                microCurrent: 0.05,

                // Phantom vascular.

                vesselDiameter: 0.01,

                vesselLength: 3.0,

                bifurcation: true,

                branchAngle: 30,

                // Sistema hidráulico.

                flowVelocity: 0.15,

                // Condiciones térmicas.

                temperature: 25,

                temperatureRise: 0,

                // Alimentación.

                currentMode: "DC",

                // Condiciones mecánicas.

                enableWallContact: true,

                initialAngle: 0

            },

            // Geometría exclusivamente bifurcada.

            geometryOptions: {

                bifurcation: true,

                type: "bifurcation",

                branchAngle: 30,

                branchLength: 0.055

            },

            // Eventos principales.

            onChange: handleParameterChange,

            onRun: executeSimulation,

            onReset: resetSimulation,

            onVisualChange: options => {

                app.visualization.setOptions(

                    options

                );

            },

            onPlay: playSimulation,

            onPause: pauseSimulation,

            onSeek: seekSimulation,

            onZoom: handleZoom,

            onExport: handleExport,

            onModelChange: changeModel,

            onSpeedChange: speed => {

                app.visualization.setPlaybackSpeed(

                    speed

                );

            }

        });

        // ----------------------------------------------
        // ESCENA BIFURCADA INICIAL
        // ----------------------------------------------

        const initialState = normalizeState(

            app.controls.getState()

        );

        app.visualization.setScene(

            initialState.params.initialAngle || 0,

            initialState.params,

            initialState.geometryOptions,

            initialState.params.coilCurrent

        );

        updateDiagnostics(

            initialState.diagnostics

        );

        setText(

            "resultGeometry",

            "Bifurcación vascular en Y"

        );

        bindAdditionalButtons();

        app.initialized = true;

        setText(

            "appVersion",

            `v${APP_CONFIG.version}`

        );

        setStatus(

            "Simulador vascular bifurcado inicializado.",

            "success"

        );

        console.info(

            "Phantom Vascular - UNMSM",

            APP_CONFIG.version

        );

        console.info(

            "Geometría activa: bifurcación vascular en Y"

        );

        // Ejecutar automáticamente al cargar.

        if (APP_CONFIG.autoRun) {

            app.controls.run();

        }

    } catch (error) {

        console.error(

            "Error de inicialización:",

            error

        );

        setStatus(

            "Error al inicializar: " + error.message,

            "error"

        );

    }

}


// ======================================================
// 21. LIBERACIÓN DE RECURSOS
// ======================================================

function destroyApp() {

    app.visualization?.destroy();

    app.charts?.destroy();

    app.controls?.destroy();

    app.initialized = false;

}


// ======================================================
// 22. ACCESO PARA DEPURACIÓN
// ======================================================

window.phantomApp = {

    getState() {

        return app.controls?.getState();

    },

    getResults() {

        return app.result;

    },

    getGeometry() {

        return "bifurcation";

    },

    run() {

        return app.controls?.run();

    },

    play() {

        playSimulation();

    },

    pause() {

        pauseSimulation();

    },

    exportCSV() {

        handleExport("csv");

    }

};


// ======================================================
// 23. INICIO DE LA APLICACIÓN
// ======================================================

if (document.readyState === "loading") {

    document.addEventListener(

        "DOMContentLoaded",

        initializeApp,

        {
            once: true
        }

    );

} else {

    initializeApp();

}


window.addEventListener(

    "beforeunload",

    destroyApp

);


// ======================================================
// FIN DE MAIN.JS
// ======================================================
