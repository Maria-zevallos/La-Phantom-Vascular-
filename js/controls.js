/**
 * PHANTOM VASCULAR - UNMSM
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * controls.js
 *
 * Gestión de parámetros físicos y controles interactivos.
 * Geometría exclusivamente bifurcada en Y.
 */

import { DEFAULT_PARAMS } from "./physics.js";
import { GEOMETRY_DEFAULTS } from "./geometry.js";
import { SIMULATION_DEFAULTS } from "./simulation.js";


// ======================================================
// 1. CONTROLES FÍSICOS
// ======================================================

export const CONTROL_SCHEMA = Object.freeze({

    // Sistema electromagnético

    coilCurrent: {
        label: "Corriente externa",
        min: 0,
        max: 5,
        step: 0.01,
        unit: "A",
        factor: 1,
        decimals: 2
    },

    voltage: {
        label: "Voltaje de alimentación",
        min: 0,
        max: 30,
        step: 0.1,
        unit: "V",
        factor: 1,
        decimals: 1
    },

    coilTurns: {
        label: "Vueltas por bobina",
        min: 10,
        max: 1000,
        step: 1,
        unit: "",
        factor: 1,
        decimals: 0
    },

    coilRadius: {
        label: "Radio de las bobinas",
        min: 2,
        max: 15,
        step: 0.1,
        unit: "cm",
        factor: 0.01,
        decimals: 1
    },

    coilResistance: {
        label: "Resistencia eléctrica",
        min: 0.1,
        max: 50,
        step: 0.1,
        unit: "Ω",
        factor: 1,
        decimals: 2
    },

    coilInductance: {
        label: "Inductancia",
        min: 0.1,
        max: 100,
        step: 0.1,
        unit: "mH",
        factor: 0.001,
        decimals: 2
    },

    fieldEfficiency: {
        label: "Eficiencia magnética",
        min: 0,
        max: 100,
        step: 1,
        unit: "%",
        factor: 0.01,
        decimals: 0
    },

    fieldAngle: {
        label: "Orientación del campo",
        min: -180,
        max: 180,
        step: 1,
        unit: "°",
        factor: 1,
        decimals: 0
    },

    frequency: {
        label: "Frecuencia AC",
        min: 1,
        max: 120,
        step: 1,
        unit: "Hz",
        factor: 1,
        decimals: 0
    },

    // Microbobina distal

    microTurns: {
        label: "Vueltas de la microbobina",
        min: 100,
        max: 5000,
        step: 10,
        unit: "",
        factor: 1,
        decimals: 0
    },

    microCurrent: {
        label: "Corriente distal",
        min: 0,
        max: 100,
        step: 1,
        unit: "mA",
        factor: 0.001,
        decimals: 0
    },

    microRadius: {
        label: "Radio distal",
        min: 0.1,
        max: 3,
        step: 0.1,
        unit: "mm",
        factor: 0.001,
        decimals: 1
    },

    // Propiedades mecánicas

    catheterLength: {
        label: "Longitud flexible",
        min: 5,
        max: 100,
        step: 1,
        unit: "mm",
        factor: 0.001,
        decimals: 0
    },

    outerDiameter: {
        label: "Diámetro exterior",
        min: 0.2,
        max: 5,
        step: 0.1,
        unit: "mm",
        factor: 0.001,
        decimals: 1
    },

    innerDiameter: {
        label: "Diámetro interior",
        min: 0,
        max: 4.9,
        step: 0.1,
        unit: "mm",
        factor: 0.001,
        decimals: 1
    },

    youngModulus: {
        label: "Módulo de Young",
        min: 1,
        max: 2000,
        step: 1,
        unit: "MPa",
        factor: 1e6,
        decimals: 0
    },

    stiffnessFactor: {
        label: "Factor de rigidez",
        min: 0.1,
        max: 20,
        step: 0.1,
        unit: "",
        factor: 1,
        decimals: 1
    },

    dampingRatio: {
        label: "Amortiguamiento",
        min: 0,
        max: 2,
        step: 0.01,
        unit: "",
        factor: 1,
        decimals: 2
    },

    // Sistema hidráulico

    vesselDiameter: {
        label: "Diámetro vascular",
        min: 5,
        max: 30,
        step: 0.5,
        unit: "mm",
        factor: 0.001,
        decimals: 1
    },

    flowVelocity: {
        label: "Velocidad del fluido",
        min: 0,
        max: 1,
        step: 0.01,
        unit: "m/s",
        factor: 1,
        decimals: 2
    },

    fluidViscosity: {
        label: "Viscosidad dinámica",
        min: 0.5,
        max: 10,
        step: 0.1,
        unit: "mPa·s",
        factor: 0.001,
        decimals: 2
    },

    fluidDensity: {
        label: "Densidad del fluido",
        min: 800,
        max: 1200,
        step: 1,
        unit: "kg/m³",
        factor: 1,
        decimals: 0
    },

    // Pérdidas y contacto

    frictionCoefficient: {
        label: "Coeficiente de fricción",
        min: 0,
        max: 1,
        step: 0.01,
        unit: "",
        factor: 1,
        decimals: 2
    },

    temperature: {
        label: "Temperatura",
        min: 15,
        max: 80,
        step: 1,
        unit: "°C",
        factor: 1,
        decimals: 0
    },

    wallStiffness: {
        label: "Rigidez de contacto",
        min: 0,
        max: 50,
        step: 0.1,
        unit: "N/m",
        factor: 1,
        decimals: 1
    },

    wallDamping: {
        label: "Amortiguamiento de pared",
        min: 0,
        max: 20,
        step: 0.1,
        unit: "µN·m·s/rad",
        factor: 1e-6,
        decimals: 1
    },

    // Configuración numérica

    duration: {
        label: "Tiempo de simulación",
        min: 0.5,
        max: 10,
        step: 0.5,
        unit: "s",
        factor: 1,
        decimals: 1
    },

    timeStep: {
        label: "Paso temporal máximo",
        min: 0.01,
        max: 2,
        step: 0.01,
        unit: "ms",
        factor: 0.001,
        decimals: 2
    },

    initialAngle: {
        label: "Ángulo inicial",
        min: -30,
        max: 30,
        step: 1,
        unit: "°",
        factor: 1,
        decimals: 0
    }

});


// ======================================================
// 2. GEOMETRÍA BIFURCADA
// ======================================================

export const GEOMETRY_SCHEMA = Object.freeze({

    branchAngle: {
        label: "Ángulo de bifurcación",
        min: 15,
        max: 60,
        step: 1,
        unit: "°",
        factor: 1,
        decimals: 0
    },

    branchLength: {
        label: "Longitud de las ramas",
        min: 10,
        max: 100,
        step: 1,
        unit: "mm",
        factor: 0.001,
        decimals: 0
    }

});


// ======================================================
// 3. CONFIGURACIONES PREDEFINIDAS
// ======================================================

export const PRESETS = Object.freeze({

    experimental: {

        label: "Parámetros experimentales en bifurcación",

        params: {

            coilCurrent: 3.6,
            voltage: 30,
            coilTurns: 60,
            coilRadius: 0.05,
            microTurns: 2000,
            vesselDiameter: 0.01,
            currentMode: "DC",
            fieldAngle: 90,
            enableWallContact: true,
            bifurcation: true

        },

        geometry: {

            bifurcation: true,
            type: "bifurcation",
            branchAngle: 30

        }

    },

    optimized: {

        label: "Configuración de 150 vueltas",

        params: {

            coilCurrent: 3.6,
            voltage: 30,
            coilTurns: 150,
            coilRadius: 0.05,
            microTurns: 2000,
            vesselDiameter: 0.01,
            currentMode: "DC",
            fieldAngle: 90,
            enableWallContact: true,
            bifurcation: true

        },

        geometry: {

            bifurcation: true,
            type: "bifurcation",
            branchAngle: 30

        }

    },

    bifurcation: {

        label: "Phantom bifurcado de 30°",

        params: {

            coilCurrent: 3.6,
            coilTurns: 150,
            coilRadius: 0.05,
            microTurns: 2000,
            vesselDiameter: 0.01,
            fieldAngle: 90,
            currentMode: "DC",
            enableWallContact: true,
            bifurcation: true

        },

        geometry: {

            bifurcation: true,
            type: "bifurcation",
            branchAngle: 30,
            branchLength: 0.055

        }

    },

    alternating: {

        label: "Corriente alterna de 60 Hz",

        params: {

            coilCurrent: 3,
            coilTurns: 150,
            coilRadius: 0.05,
            microTurns: 2000,
            currentMode: "AC",
            frequency: 60,
            enableWallContact: true,
            bifurcation: true

        },

        geometry: {

            bifurcation: true,
            type: "bifurcation",
            branchAngle: 30

        }

    }

});


// ======================================================
// 4. CAPAS DE VISUALIZACIÓN
// ======================================================

export const DEFAULT_VISUAL_OPTIONS = Object.freeze({

    showGrid: true,
    showCoils: true,
    showField: true,
    showMoment: true,
    showTorque: true,
    showFlow: true,
    showScale: true,
    showContacts: true

});


// ======================================================
// 5. FUNCIONES AUXILIARES
// ======================================================

function clamp(value, min, max) {

    return Math.min(max, Math.max(min, value));

}


function formatValue(value, schema) {

    if (!Number.isFinite(value)) return "—";

    const displayedValue = value / schema.factor;

    return (
        displayedValue.toFixed(schema.decimals) +
        (schema.unit ? ` ${schema.unit}` : "")
    );

}


function clone(value) {

    return JSON.parse(JSON.stringify(value));

}


// ======================================================
// 6. CLASE PRINCIPAL
// ======================================================

export class PhantomControls {

    constructor(options = {}) {

        this.root = options.root || document;

        this.params = {

            ...DEFAULT_PARAMS,
            ...SIMULATION_DEFAULTS,

            voltage: 30,
            temperature: 25,

            ...options.params,

            bifurcation: true

        };

        this.geometryOptions = {

            ...GEOMETRY_DEFAULTS,

            branchAngle: 30,
            branchLength: 0.055,

            ...options.geometryOptions,

            bifurcation: true,
            type: "bifurcation"

        };

        this.visualOptions = {

            ...DEFAULT_VISUAL_OPTIONS,
            ...options.visualOptions

        };

        this.enforceBifurcation();

        this.initialState = {

            params: clone(this.params),
            geometryOptions: clone(this.geometryOptions),
            visualOptions: clone(this.visualOptions)

        };

        this.includeAC = this.params.currentMode === "AC";

        this.playbackSpeed = 1;

        this.model = "real";

        this.busy = false;

        this.listeners = [];

        this.callbacks = {

            onChange: options.onChange || null,
            onRun: options.onRun || null,
            onReset: options.onReset || null,
            onVisualChange: options.onVisualChange || null,
            onPlay: options.onPlay || null,
            onPause: options.onPause || null,
            onSeek: options.onSeek || null,
            onExport: options.onExport || null,
            onZoom: options.onZoom || null,
            onModelChange: options.onModelChange || null,
            onSpeedChange: options.onSpeedChange || null

        };

        this.initialize();

    }


// ======================================================
// 7. GEOMETRÍA OBLIGATORIAMENTE BIFURCADA
// ======================================================

    enforceBifurcation() {

        this.params.bifurcation = true;

        this.geometryOptions.bifurcation = true;

        this.geometryOptions.type = "bifurcation";

        this.params.branchAngle =
            this.geometryOptions.branchAngle;

    }


    setBifurcation() {

        // Se conserva esta función por compatibilidad.
        // No permite cambiar a una geometría recta.

        this.enforceBifurcation();

        this.syncGeometryMode();

        this.notifyChange("bifurcation");

    }


    syncGeometryMode() {

        this.enforceBifurcation();

        // Eliminar cualquier selector antiguo.

        const checkbox = this.find("#enableBifurcation");

        if (checkbox) {

            checkbox.checked = true;
            checkbox.disabled = true;
            checkbox.hidden = true;

        }

        for (const element of
            this.findAll("[data-vessel-type]")) {

            element.hidden = true;

            element.setAttribute(
                "aria-pressed",
                String(
                    element.dataset.vesselType === "bifurcation"
                )
            );

        }

        // Los controles de las ramas siempre son visibles.

        for (const element of
            this.findAll("[data-bifurcation-only]")) {

            element.hidden = false;

        }

    }


// ======================================================
// 8. REGISTRO DE EVENTOS
// ======================================================

    listen(element, event, callback) {

        if (!element) return;

        element.addEventListener(event, callback);

        this.listeners.push({

            element,
            event,
            callback

        });

    }


    find(selector) {

        return this.root.querySelector(selector);

    }


    findAll(selector) {

        return Array.from(
            this.root.querySelectorAll(selector)
        );

    }


    emit(name, ...args) {

        const callback = this.callbacks[name];

        if (typeof callback === "function") {

            return callback(...args);

        }

    }


// ======================================================
// 9. INICIALIZACIÓN
// ======================================================

    initialize() {

        this.bindPhysicalControls();

        this.bindGeometryControls();

        this.bindVisualControls();

        this.bindModeControls();

        this.bindButtons();

        this.bindPresets();

        this.bindPlayback();

        this.syncAll();

    }


// ======================================================
// 10. CONTROLES FÍSICOS
// ======================================================

    bindPhysicalControls() {

        for (const [key, schema] of
            Object.entries(CONTROL_SCHEMA)) {

            const elements = this.findAll(
                `[data-param="${key}"]`
            );

            for (const element of elements) {

                if (element.type === "range") {

                    element.min = schema.min;
                    element.max = schema.max;
                    element.step = schema.step;

                }

                const event = element.type === "range"
                    ? "input"
                    : "change";

                this.listen(element, event, () => {

                    if (element.value === "") return;

                    const raw = Number(element.value);

                    if (!Number.isFinite(raw)) return;

                    this.params[key] = clamp(
                        raw,
                        schema.min,
                        schema.max
                    ) * schema.factor;

                    this.syncPhysicalControl(key);

                    this.notifyChange(key);

                });

            }

        }

        // Parámetros booleanos.

        for (const element of
            this.findAll("[data-param-boolean]")) {

            const key = element.dataset.paramBoolean;

            this.listen(element, "change", () => {

                this.params[key] = element.checked;

                this.enforceBifurcation();

                this.notifyChange(key);

            });

        }

    }


// ======================================================
// 11. CONTROLES GEOMÉTRICOS
// ======================================================

    bindGeometryControls() {

        for (const [key, schema] of
            Object.entries(GEOMETRY_SCHEMA)) {

            const elements = this.findAll(
                `[data-geometry="${key}"]`
            );

            for (const element of elements) {

                element.min = schema.min;
                element.max = schema.max;
                element.step = schema.step;

                this.listen(element, "input", () => {

                    const raw = Number(element.value);

                    if (!Number.isFinite(raw)) return;

                    this.geometryOptions[key] = clamp(
                        raw,
                        schema.min,
                        schema.max
                    ) * schema.factor;

                    this.enforceBifurcation();

                    this.syncGeometryControl(key);

                    this.notifyChange(key);

                });

            }

        }

        // No se registran eventos para geometría recta.

        this.syncGeometryMode();

    }


// ======================================================
// 12. CAPAS VISUALES
// ======================================================

    bindVisualControls() {

        for (const element of
            this.findAll("[data-visual]")) {

            const key = element.dataset.visual;

            this.listen(element, "change", () => {

                this.visualOptions[key] = element.checked;

                this.emit(
                    "onVisualChange",
                    { ...this.visualOptions }
                );

            });

        }

    }


// ======================================================
// 13. MODOS DE CORRIENTE DC Y AC
// ======================================================

    bindModeControls() {

        const mode = this.find("#currentMode");

        this.listen(mode, "change", () => {

            this.setCurrentMode(mode.value);

        });

        for (const element of
            this.findAll("[data-current-mode]")) {

            this.listen(element, "click", () => {

                this.setCurrentMode(
                    element.dataset.currentMode
                );

            });

        }

        const compareAC = this.find("#compareAC");

        this.listen(compareAC, "change", () => {

            this.includeAC = compareAC.checked;

            // Actualizar también los controles de frecuencia.

            this.syncCurrentMode();

            this.notifyChange("compareAC");

        });

    }


    setCurrentMode(mode) {

        if (!["DC", "AC"].includes(mode)) return;

        this.params.currentMode = mode;

        this.syncCurrentMode();

        this.notifyChange("currentMode");

    }


    syncCurrentMode() {

        const mode = this.params.currentMode;

        const select = this.find("#currentMode");

        if (select) {

            select.value = mode;

        }

        for (const element of
            this.findAll("[data-ac-only]")) {

            element.hidden = !(
                mode === "AC" || this.includeAC
            );

        }

        for (const element of
            this.findAll("[data-current-mode]")) {

            const active =
                element.dataset.currentMode === mode;

            element.classList.toggle("active", active);

            element.setAttribute(
                "aria-pressed",
                String(active)
            );

        }

    }


// ======================================================
// 14. BOTONES PRINCIPALES
// ======================================================

    bindButtons() {

        const actions = {

            runSimulation: () => this.run(),

            resetParameters: () => this.reset(),

            playSimulation: () => this.emit("onPlay"),

            pauseSimulation: () => this.emit("onPause"),

            restartSimulation: () => {

                this.emit("onPause");

                this.emit("onSeek", 0);

            },

            zoomIn: () => this.emit("onZoom", "in"),

            zoomOut: () => this.emit("onZoom", "out"),

            resetZoom: () => this.emit("onZoom", "reset"),

            exportCSV: () => this.emit("onExport", "csv"),

            exportPNG: () => this.emit("onExport", "png")

        };

        for (const [id, callback] of
            Object.entries(actions)) {

            this.listen(
                this.find(`#${id}`),
                "click",
                callback
            );

        }

        for (const element of
            this.findAll("[data-export-chart]")) {

            this.listen(element, "click", () => {

                this.emit(
                    "onExport",
                    "chart",
                    element.dataset.exportChart
                );

            });

        }

    }


// ======================================================
// 15. CONFIGURACIONES PREDEFINIDAS
// ======================================================

    bindPresets() {

        const select = this.find("#presetSelect");

        this.listen(select, "change", () => {

            this.applyPreset(select.value);

        });

        for (const element of
            this.findAll("[data-preset]")) {

            this.listen(element, "click", () => {

                this.applyPreset(element.dataset.preset);

            });

        }

    }


    applyPreset(name) {

        const preset = PRESETS[name];

        if (!preset) return;

        this.params = {

            ...clone(this.initialState.params),
            ...preset.params,
            bifurcation: true

        };

        this.geometryOptions = {

            ...clone(this.initialState.geometryOptions),
            ...preset.geometry,
            bifurcation: true,
            type: "bifurcation"

        };

        this.enforceBifurcation();

        this.includeAC =
            this.params.currentMode === "AC";

        const select = this.find("#presetSelect");

        if (select) {

            select.value = name;

        }

        this.syncAll();

        this.notifyChange("preset");

    }


// ======================================================
// 16. REPRODUCCIÓN TEMPORAL
// ======================================================

    bindPlayback() {

        const speed = this.find("#playbackSpeed");

        this.listen(speed, "change", () => {

            const value = Number(speed.value);

            if (!Number.isFinite(value)) return;

            this.playbackSpeed = clamp(value, 0.1, 4);

            this.emit(
                "onSpeedChange",
                this.playbackSpeed
            );

        });

        const timeline = this.find("#simulationTimeline");

        this.listen(timeline, "input", () => {

            const value = Number(timeline.value);

            if (!Number.isFinite(value)) return;

            this.emit("onPause");

            this.emit("onSeek", value);

        });

        const model = this.find("#displayModel");

        this.listen(model, "change", () => {

            this.setModel(model.value);

        });

        for (const element of
            this.findAll("[data-model]")) {

            this.listen(element, "click", () => {

                this.setModel(element.dataset.model);

            });

        }

    }


    setModel(model) {

        if (!["ideal", "real", "ac"].includes(model)) {

            return;

        }

        this.model = model;

        const select = this.find("#displayModel");

        if (select) {

            select.value = model;

        }

        for (const element of
            this.findAll("[data-model]")) {

            const active = element.dataset.model === model;

            element.classList.toggle("active", active);

            element.setAttribute(
                "aria-pressed",
                String(active)
            );

        }

        this.emit("onModelChange", model);

    }


// ======================================================
// 17. SINCRONIZACIÓN DE CONTROLES
// ======================================================

    syncPhysicalControl(key) {

        const schema = CONTROL_SCHEMA[key];

        const value = this.params[key];

        if (!schema || !Number.isFinite(value)) return;

        for (const element of
            this.findAll(`[data-param="${key}"]`)) {

            element.value = value / schema.factor;

        }

        for (const element of
            this.findAll(`[data-value="${key}"]`)) {

            element.textContent = formatValue(value, schema);

        }

    }


    syncGeometryControl(key) {

        const schema = GEOMETRY_SCHEMA[key];

        const value = this.geometryOptions[key];

        if (!schema || !Number.isFinite(value)) return;

        for (const element of
            this.findAll(`[data-geometry="${key}"]`)) {

            element.value = value / schema.factor;

        }

        for (const element of
            this.findAll(`[data-geometry-value="${key}"]`)) {

            element.textContent = formatValue(value, schema);

        }

    }


    syncAll() {

        this.enforceBifurcation();

        for (const key of Object.keys(CONTROL_SCHEMA)) {

            this.syncPhysicalControl(key);

        }

        for (const key of Object.keys(GEOMETRY_SCHEMA)) {

            this.syncGeometryControl(key);

        }

        for (const element of
            this.findAll("[data-param-boolean]")) {

            element.checked = Boolean(
                this.params[element.dataset.paramBoolean]
            );

        }

        for (const element of
            this.findAll("[data-visual]")) {

            element.checked = Boolean(
                this.visualOptions[element.dataset.visual]
            );

        }

        const compareAC = this.find("#compareAC");

        if (compareAC) {

            compareAC.checked = this.includeAC;

        }

        const speed = this.find("#playbackSpeed");

        if (speed) {

            speed.value = this.playbackSpeed;

        }

        this.syncGeometryMode();

        this.syncCurrentMode();

    }


// ======================================================
// 18. VALIDACIÓN FÍSICA Y NUMÉRICA
// ======================================================

    validate() {

        const p = this.params;

        const g = this.geometryOptions;

        const errors = [];

        const warnings = [];

        if (
            !Number.isFinite(p.coilCurrent) ||
            p.coilCurrent < 0
        ) {

            errors.push(
                "La corriente externa no es válida."
            );

        }

        if (
            !Number.isFinite(p.coilRadius) ||
            p.coilRadius <= 0
        ) {

            errors.push(
                "El radio de las bobinas debe ser positivo."
            );

        }

        if (
            !Number.isFinite(p.coilResistance) ||
            p.coilResistance <= 0
        ) {

            errors.push(
                "La resistencia debe ser positiva."
            );

        }

        if (
            !Number.isFinite(p.coilInductance) ||
            p.coilInductance <= 0
        ) {

            errors.push(
                "La inductancia debe ser positiva."
            );

        }

        if (
            p.innerDiameter < 0 ||
            p.innerDiameter >= p.outerDiameter
        ) {

            errors.push(
                "El diámetro interior debe ser menor " +
                "que el diámetro exterior."
            );

        }

        if (p.outerDiameter >= p.vesselDiameter) {

            errors.push(
                "El catéter debe ser menor que el lumen."
            );

        }

        if (p.youngModulus <= 0) {

            errors.push(
                "El módulo de Young debe ser positivo."
            );

        }

        if (p.catheterLength <= 0) {

            errors.push(
                "La longitud flexible debe ser positiva."
            );

        }

        if (
            p.currentMode === "AC" &&
            p.frequency <= 0
        ) {

            errors.push(
                "La frecuencia debe ser positiva."
            );

        }

        if (
            !Number.isFinite(g.branchAngle) ||
            g.branchAngle < 15 ||
            g.branchAngle > 60
        ) {

            errors.push(
                "El ángulo de bifurcación debe estar " +
                "entre 15° y 60°."
            );

        }

        if (
            !Number.isFinite(g.branchLength) ||
            g.branchLength <= 0
        ) {

            errors.push(
                "La longitud de las ramas debe ser positiva."
            );

        }

        if (p.fluidViscosity <= 0) {

            errors.push(
                "La viscosidad debe ser positiva."
            );

        }

        if (p.timeStep <= 0 || p.duration <= 0) {

            errors.push(
                "Los parámetros temporales deben ser positivos."
            );

        }

        if (p.coilCurrent > 3.6) {

            warnings.push(
                "Corriente superior al intervalo " +
                "experimental de referencia."
            );

        }

        if (p.microCurrent > 0.05) {

            warnings.push(
                "Verificar la resistencia y el calentamiento " +
                "de la microbobina antes de aplicar " +
                "esta corriente al prototipo."
            );

        }

        if (
            Number.isFinite(p.voltage) &&
            Number.isFinite(p.coilResistance) &&
            p.coilResistance > 0
        ) {

            const requiredVoltage =
                p.coilCurrent * p.coilResistance;

            if (requiredVoltage > p.voltage + 0.1) {

                warnings.push(
                    "El voltaje configurado podría ser " +
                    "insuficiente para alcanzar la " +
                    "corriente solicitada."
                );

            }

        }

        return {

            valid: errors.length === 0,

            errors,

            warnings

        };

    }


// ======================================================
// 19. DIAGNÓSTICOS ELÉCTRICOS E HIDRÁULICOS
// ======================================================

    calculateDiagnostics() {

        const p = this.params;

        const area = Math.PI *
            (p.vesselDiameter / 2) ** 2;

        const flowRate = area * p.flowVelocity;

        const reynolds =
            p.fluidDensity *
            Math.abs(p.flowVelocity) *
            p.vesselDiameter /
            p.fluidViscosity;

        // Potencia nominal de referencia.
        // Para AC, la corriente indicada es la amplitud pico.

        const rmsCurrent = p.currentMode === "AC"
            ? p.coilCurrent / Math.sqrt(2)
            : p.coilCurrent;

        const powerPerCoil =
            rmsCurrent ** 2 * p.coilResistance;

        return {

            area,

            flowRate,

            flowRateLitersPerMinute:
                flowRate * 60000,

            reynolds,

            powerPerCoil,

            totalCoilPower:
                2 * powerPerCoil,

            requiredResistiveVoltage:
                p.coilCurrent * p.coilResistance

        };

    }


// ======================================================
// 20. NOTIFICACIÓN DE CAMBIOS
// ======================================================

    notifyChange(key = null) {

        this.enforceBifurcation();

        const validation = this.validate();

        this.showValidation(validation);

        this.emit(
            "onChange",
            this.getState(),
            key,
            validation
        );

    }


    showValidation(validation) {

        const container = this.find("#validationMessages");

        if (!container) return;

        container.replaceChildren();

        for (const error of validation.errors) {

            const element = document.createElement("p");

            element.className = "validation-error";

            element.textContent = error;

            container.appendChild(element);

        }

        for (const warning of validation.warnings) {

            const element = document.createElement("p");

            element.className = "validation-warning";

            element.textContent = warning;

            container.appendChild(element);

        }

        container.hidden =
            validation.errors.length === 0 &&
            validation.warnings.length === 0;

    }


// ======================================================
// 21. EJECUTAR SIMULACIÓN
// ======================================================

    async run() {

        if (this.busy) return;

        this.enforceBifurcation();

        const validation = this.validate();

        this.showValidation(validation);

        if (!validation.valid) {

            this.setStatus(
                "Revisa los parámetros físicos.",
                "error"
            );

            return;

        }

        this.setBusy(true);

        this.setStatus(
            "Calculando phantom bifurcado...",
            "loading"
        );

        try {

            await new Promise(resolve => {

                setTimeout(resolve, 0);

            });

            await this.emit(
                "onRun",
                this.getState()
            );

            this.setStatus(
                "Simulación bifurcada completada.",
                "success"
            );

        } catch (error) {

            console.error(error);

            this.setStatus(
                error.message || "Error de simulación.",
                "error"
            );

        } finally {

            this.setBusy(false);

        }

    }


// ======================================================
// 22. ESTADO DE EJECUCIÓN
// ======================================================

    setBusy(busy) {

        this.busy = Boolean(busy);

        const button = this.find("#runSimulation");

        if (button) {

            button.disabled = this.busy;

            button.setAttribute(
                "aria-busy",
                String(this.busy)
            );

        }

        const loading = this.find("#simulationLoading");

        if (loading) {

            loading.hidden = !this.busy;

        }

    }


    setStatus(message, type = "info") {

        const status = this.find("#simulationStatus");

        if (!status) return;

        status.textContent = message;

        status.dataset.status = type;

    }


// ======================================================
// 23. LÍNEA TEMPORAL
// ======================================================

    updateTimeline(time, duration = null) {

        const timeline = this.find("#simulationTimeline");

        if (timeline) {

            if (duration !== null) {

                timeline.min = 0;
                timeline.max = duration;
                timeline.step = 0.001;

            }

            timeline.value = time;

        }

        const display = this.find("#currentTime");

        if (display) {

            display.textContent =
                `${time.toFixed(3)} s`;

        }

    }


// ======================================================
// 24. RESTAURAR CONFIGURACIÓN
// ======================================================

    reset() {

        this.params = clone(
            this.initialState.params
        );

        this.geometryOptions = clone(
            this.initialState.geometryOptions
        );

        this.visualOptions = clone(
            this.initialState.visualOptions
        );

        // Restaurar sin abandonar la bifurcación.

        this.enforceBifurcation();

        this.includeAC =
            this.params.currentMode === "AC";

        this.playbackSpeed = 1;

        this.model = "real";

        const preset = this.find("#presetSelect");

        if (preset) {

            preset.value = "";

        }

        this.syncAll();

        this.setModel("real");

        this.emit(
            "onVisualChange",
            { ...this.visualOptions }
        );

        this.emit("onSpeedChange", 1);

        this.emit("onReset", this.getState());

        this.notifyChange("reset");

        this.setStatus(
            "Parámetros de bifurcación restaurados.",
            "info"
        );

    }


// ======================================================
// 25. OBTENER ESTADO COMPLETO
// ======================================================

    getState() {

        this.enforceBifurcation();

        return {

            params: {
                ...this.params,
                bifurcation: true
            },

            geometryOptions: {
                ...this.geometryOptions,
                bifurcation: true,
                type: "bifurcation"
            },

            visualOptions: {
                ...this.visualOptions
            },

            includeAC: this.includeAC,

            playbackSpeed: this.playbackSpeed,

            model: this.model,

            diagnostics: this.calculateDiagnostics()

        };

    }


// ======================================================
// 26. MODIFICACIÓN EXTERNA DE PARÁMETROS
// ======================================================

    setParameters(params = {}) {

        this.params = {

            ...this.params,
            ...params,
            bifurcation: true

        };

        if (Number.isFinite(params.branchAngle)) {

            this.geometryOptions.branchAngle =
                params.branchAngle;

        }

        this.enforceBifurcation();

        this.syncAll();

        this.notifyChange("external");

    }


    setGeometry(options = {}) {

        this.geometryOptions = {

            ...this.geometryOptions,
            ...options,
            bifurcation: true,
            type: "bifurcation"

        };

        this.enforceBifurcation();

        this.syncAll();

        this.notifyChange("geometry");

    }


// ======================================================
// 27. EXPORTACIÓN JSON
// ======================================================

    exportConfiguration() {

        const configuration = {

            project: "Phantom Vascular - UNMSM",

            version: "1.0",

            geometry: "Bifurcación vascular en Y",

            date: new Date().toISOString(),

            ...this.getState()

        };

        const blob = new Blob(

            [JSON.stringify(configuration, null, 4)],

            {
                type: "application/json"
            }

        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download =
            "phantom_bifurcado_configuration.json";

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(

            () => URL.revokeObjectURL(url),

            1000

        );

    }


// ======================================================
// 28. LIBERAR RECURSOS
// ======================================================

    destroy() {

        for (const item of this.listeners) {

            item.element.removeEventListener(
                item.event,
                item.callback
            );

        }

        this.listeners = [];

    }

}


// ======================================================
// 29. INICIALIZACIÓN DEL CONTROLADOR
// ======================================================

export function createControls(options = {}) {

    return new PhantomControls(options);

}


// ======================================================
// FIN DE CONTROLS.JS
// ======================================================
