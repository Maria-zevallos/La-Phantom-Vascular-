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

    version: "1.0.0",

    institution: "UNMSM",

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

        ...state.geometryOptions

    };

    const params = {

        ...DEFAULT_PARAMS,

        ...state.params

    };

    // El módulo geometry.js utiliza estos parámetros
    // físicos para seleccionar la geometría vascular.

    params.bifurcation = Boolean(

        geometryOptions.bifurcation

    );

    params.branchAngle = Number(

        geometryOptions.branchAngle ??

        params.branchAngle ??

        30

    );

    // La temperatura del control es absoluta,
    // mientras physics.js utiliza el incremento térmico.

    if (Number.isFinite(params.temperature)) {

        params.temperatureRise =

            params.temperature -

            APP_CONFIG.ambientTemperature;

    }

    // La corriente se controla directamente.
    // El voltaje sirve como referencia eléctrica.

    params.supplyMode = "current";

    geometryOptions.type = params.bifurcation

        ? "bifurcation"

        : "straight";

    return {

        params,

        geometryOptions,

        visualOptions: {

            ...state.visualOptions

        },

        includeAC:

            state.includeAC ||

            params.currentMode === "AC" ||

            state.model === "ac",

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

        return { ...dynamic.params };

    }

    if (!app.result) {

        return { ...DEFAULT_PARAMS };

    }

    const params = {

        ...app.result.params

    };

    if (app.activeModel === "ideal") {

        return {

            ...idealParameters(params),

            currentMode: "DC",

            enableWallContact: false

        };

    }

    return {

        ...params,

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
// 8. RESULTADOS GENERALES
// ======================================================

function updateResults(result) {

    if (!result) return;

    const r = result.results;

    setText(

        "resultField",

        formatUnit(r.field * 1000, "mT", 4)

    );

    setText(

        "resultIdealField",

        formatUnit(r.idealField * 1000, "mT", 4)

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

        formatUnit(r.thetaDegrees, "°", 4)

    );

    setText(

        "resultIdealAngle",

        formatUnit(r.idealThetaDegrees, "°", 4)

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

        formatUnit(r.current, "A", 3)

    );

    setText(

        "resultElectricalTau",

        formatUnit(

            r.electricalTau * 1000,

            "ms",

            3

        )

    );

    setText(

        "resultGeometry",

        result.params.bifurcation

            ? "Bifurcación en Y"

            : "Conducto recto"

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
// 9. INFORMACIÓN DE BIFURCACIÓN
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

            return formatUnit(value, "A", 3);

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

        result.params.bifurcation

            ? formatCritical(

                result.criticalCurrentRight

            )

            : "No aplica"

    );

    setText(

        "resultCriticalLeft",

        result.params.bifurcation

            ? formatCritical(

                result.criticalCurrentLeft

            )

            : "No aplica"

    );

}


// ======================================================
// 10. ACTUALIZACIÓN DE CADA FOTOGRAMA
// ======================================================

function updateFrame(frame) {

    if (!frame || !app.result) return;

    const params = getActiveParameters();

    const current = frame.current;

    const theta = frame.theta;

    const field = helmholtzField(

        params.coilTurns,

        current,

        params.coilRadius

    ) * params.fieldEfficiency;

    const moment = magneticMoment(

        params.microTurns,

        params.microCurrent,

        params.microRadius

    );

    const torque = magneticTorque(

        moment,

        field,

        radians(params.fieldAngle),

        theta

    );

    const geometry = buildGeometry(

        theta,

        params,

        app.lastState.geometryOptions

    );

    setText(

        "liveTime",

        formatUnit(frame.time, "s", 3)

    );

    setText(

        "liveAngle",

        formatUnit(degrees(theta), "°", 4)

    );

    setText(

        "liveCurrent",

        formatUnit(current, "A", 4)

    );

    setText(

        "liveField",

        formatUnit(field * 1000, "mT", 4)

    );

    setText(

        "liveTorque",

        formatUnit(torque * 1e6, "µN·m", 5)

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
// 11. CAMBIAR MODELO DE VISUALIZACIÓN
// ======================================================

function loadActiveModel() {

    if (!app.result) return;

    const dynamic = getActiveDynamic();

    if (!dynamic) {

        setStatus(

            "Activa la comparación AC y ejecuta " +

            "nuevamente la simulación.",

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
// 13. EJECUCIÓN PRINCIPAL
// ======================================================

async function executeSimulation(rawState) {

    if (app.running) return;

    setRunning(true);

    app.visualization.pause();

    setStatus(

        "Resolviendo ecuaciones físicas...",

        "loading"

    );

    const startTime = performance.now();

    try {

        const state = normalizeState(rawState);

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

        app.charts.updateAll(result);

        app.visualization.setOptions(

            state.visualOptions

        );

        app.controls.setModel(

            app.activeModel

        );

        updateResults(result);

        setDirty(false);

        const elapsed =

            performance.now() - startTime;

        setText(

            "calculationTime",

            formatUnit(elapsed, "ms", 1)

        );

        setStatus(

            "Simulación completada correctamente.",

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

    // Vista preliminar geométrica.
    // Los resultados dinámicos se recalculan
    // al presionar Ejecutar simulación.

    const geometryKeys = [

        "bifurcation",

        "branchAngle",

        "branchLength",

        "vesselDiameter",

        "catheterLength",

        "outerDiameter",

        "geometry",

        "preset",

        "reset"

    ];

    if (geometryKeys.includes(key)) {

        app.visualization.setScene(

            radians(state.params.initialAngle || 0),

            state.params,

            state.geometryOptions,

            state.params.coilCurrent

        );

    }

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

        "Reproduciendo simulación.",

        "info"

    );

}


function pauseSimulation() {

    app.visualization.pause();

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

    if (!app.result || app.dirty) {

        setStatus(

            "Ejecuta la simulación antes de exportar.",

            "warning"

        );

        return;

    }

    const geometry = app.result.params.bifurcation

        ? "bifurcado"

        : "recto";

    const prefix =

        `phantom_${geometry}_${app.activeModel}`;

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

                `phantom_${geometry}_estatica.csv`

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

                `phantom_${chartName}.png`

            );

            break;

        }

        case "configuration": {

            app.controls.exportConfiguration();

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

            app.controls.exportConfiguration();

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

                app.charts.exportPNG(name);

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

    app.activeModel = "real";

    setDirty(true);

    for (const element of

        document.querySelectorAll("[data-result]")) {

        element.textContent = "—";

    }

    setStatus(

        "Configuración restaurada. Ejecuta nuevamente.",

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
        // VISUALIZACIÓN
        // ----------------------------------------------

        app.visualization = createVisualization(

            APP_CONFIG.canvasId

        );

        app.visualization.onFrame = updateFrame;


        // ----------------------------------------------
        // GRÁFICAS
        // ----------------------------------------------

        app.charts = createCharts();


        // ----------------------------------------------
        // CONTROLES
        // ----------------------------------------------

        app.controls = createControls({

            params: {

                ...DEFAULT_PARAMS,

                coilCurrent: 3.6,

                coilTurns: 150,

                coilRadius: 0.05,

                voltage: 30,

                microTurns: 2000,

                microCurrent: 0.05,

                vesselDiameter: 0.01,

                flowVelocity: 0.15,

                temperature: 25,

                temperatureRise: 0,

                currentMode: "DC",

                enableWallContact: true

            },

            geometryOptions: {

                bifurcation: false,

                branchAngle: 30

            },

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
        // ESCENA INICIAL
        // ----------------------------------------------

        const initialState = normalizeState(

            app.controls.getState()

        );

        app.visualization.setScene(

            radians(

                initialState.params.initialAngle || 0

            ),

            initialState.params,

            initialState.geometryOptions,

            initialState.params.coilCurrent

        );

        updateDiagnostics(

            initialState.diagnostics

        );

        bindAdditionalButtons();

        app.initialized = true;

        setText(

            "appVersion",

            `v${APP_CONFIG.version}`

        );

        setStatus(

            "Simulador inicializado.",

            "success"

        );

        console.info(

            "Phantom Vascular - UNMSM",

            APP_CONFIG.version

        );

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

        { once: true }

    );

} else {

    initializeApp();

}

window.addEventListener(

    "beforeunload",

    destroyApp

);
