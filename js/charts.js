/**
 * PHANTOM VASCULAR - UNMSM
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * charts.js
 *
 * Visualización de resultados científicos.
 * Comparación ideal, realista y AC.
 *
 * Requiere Chart.js 4.x
 */


// ======================================================
// 1. CONFIGURACIÓN DE COLORES
// ======================================================

export const CHART_COLORS = Object.freeze({

    ideal: "#9272bf",

    real: "#269481",

    ac: "#4c87bc",

    current: "#dca13c",

    magnetic: "#219c83",

    elastic: "#9068c5",

    wall: "#dc2626",

    net: "#334155",

    grid: "#e2e8f0",

    text: "#475569",

    background: "#ffffff"

});


// ======================================================
// 2. IDENTIFICADORES DE LAS GRÁFICAS
// ======================================================

export const CHART_IDS = Object.freeze({

    static: "chartStatic",

    dynamic: "chartDynamic",

    field: "chartField",

    torque: "chartTorque",

    displacement: "chartDisplacement",

    clearance: "chartClearance",

    torqueBalance: "chartTorqueBalance"

});


// ======================================================
// 3. FUNCIONES AUXILIARES
// ======================================================

function getCanvas(id) {

    return typeof id === "string"

        ? document.getElementById(id)

        : id;

}


function finiteValue(value) {

    return Number.isFinite(value)

        ? value

        : null;

}


function formatValue(value, decimals = 4) {

    if (!Number.isFinite(value)) {

        return "—";

    }

    if (

        Math.abs(value) < 0.001 &&

        value !== 0

    ) {

        return value.toExponential(3);

    }

    return Number(

        value.toFixed(decimals)

    ).toString();

}


// ======================================================
// 4. CONVERSIÓN DE DATOS
// ======================================================

export function createXYData(

    x,

    y,

    xFactor = 1,

    yFactor = 1

) {

    const length = Math.min(

        x.length,

        y.length

    );

    const data = [];

    for (let i = 0; i < length; i++) {

        const xi = finiteValue(

            x[i] * xFactor

        );

        const yi = finiteValue(

            y[i] * yFactor

        );

        if (xi !== null) {

            data.push({

                x: xi,

                y: yi

            });

        }

    }

    return data;

}


// ======================================================
// 5. CONFIGURACIÓN DE SERIES
// ======================================================

function lineDataset(

    label,

    data,

    color,

    options = {}

) {

    return {

        label,

        data,

        borderColor: color,

        backgroundColor: color,

        borderWidth: 2.2,

        pointRadius: 0,

        pointHoverRadius: 4,

        pointHitRadius: 8,

        tension: 0,

        fill: false,

        spanGaps: false,

        ...options

    };

}


function pointDataset(

    label,

    x,

    y

) {

    return {

        type: "scatter",

        label,

        data: Number.isFinite(x) &&

              Number.isFinite(y)

            ? [{ x, y }]

            : [],

        backgroundColor:

            CHART_COLORS.current,

        borderColor: "#92631a",

        borderWidth: 1.2,

        pointRadius: 6,

        pointHoverRadius: 8,

        showLine: false

    };

}


// ======================================================
// 6. CONFIGURACIÓN GENERAL DE CHART.JS
// ======================================================

function chartOptions(

    xLabel,

    yLabel,

    title = ""

) {

    return {

        responsive: true,

        maintainAspectRatio: false,

        animation: false,

        parsing: false,

        normalized: true,

        interaction: {

            mode: "nearest",

            intersect: false,

            axis: "x"

        },

        layout: {

            padding: {

                top: 8,

                bottom: 5,

                left: 5,

                right: 12

            }

        },

        plugins: {

            title: {

                display: Boolean(title),

                text: title,

                color: CHART_COLORS.text,

                font: {

                    size: 14,

                    weight: "600"

                }

            },

            legend: {

                display: true,

                position: "bottom",

                labels: {

                    color: CHART_COLORS.text,

                    usePointStyle: true,

                    boxWidth: 9,

                    padding: 15,

                    font: {

                        size: 11

                    }

                }

            },

            tooltip: {

                backgroundColor: "#1e293b",

                titleColor: "#ffffff",

                bodyColor: "#ffffff",

                padding: 12,

                callbacks: {

                    title(items) {

                        if (!items.length) {

                            return "";

                        }

                        return (

                            `${xLabel}: ` +

                            formatValue(

                                items[0].parsed.x

                            )

                        );

                    },

                    label(context) {

                        return (

                            context.dataset.label +

                            ": " +

                            formatValue(

                                context.parsed.y

                            )

                        );

                    }

                }

            }

        },

        scales: {

            x: {

                type: "linear",

                title: {

                    display: true,

                    text: xLabel,

                    color: CHART_COLORS.text,

                    font: {

                        size: 12,

                        weight: "500"

                    }

                },

                grid: {

                    color: CHART_COLORS.grid

                },

                ticks: {

                    color: CHART_COLORS.text,

                    maxTicksLimit: 8

                }

            },

            y: {

                title: {

                    display: true,

                    text: yLabel,

                    color: CHART_COLORS.text,

                    font: {

                        size: 12,

                        weight: "500"

                    }

                },

                grid: {

                    color: CHART_COLORS.grid

                },

                ticks: {

                    color: CHART_COLORS.text,

                    maxTicksLimit: 7,

                    callback(value) {

                        return formatValue(value);

                    }

                }

            }

        }

    };

}


// ======================================================
// 7. FONDO BLANCO PARA EXPORTAR PNG
// ======================================================

const whiteBackgroundPlugin = {

    id: "phantomWhiteBackground",

    beforeDraw(chart) {

        const ctx = chart.ctx;

        ctx.save();

        ctx.globalCompositeOperation =

            "destination-over";

        ctx.fillStyle =

            CHART_COLORS.background;

        ctx.fillRect(

            0,

            0,

            chart.width,

            chart.height

        );

        ctx.restore();

    }

};


// ======================================================
// 8. CLASE PRINCIPAL
// ======================================================

export class PhantomCharts {

    constructor(ids = {}) {

        if (!window.Chart) {

            throw new Error(

                "Chart.js no se ha cargado."

            );

        }

        this.ids = {

            ...CHART_IDS,

            ...ids

        };

        this.charts = {};

        this.lastResults = null;

        this.initialize();

    }


// ======================================================
// 9. CREACIÓN DE GRÁFICAS
// ======================================================

    createChart(

        name,

        xLabel,

        yLabel,

        title

    ) {

        const canvas = getCanvas(

            this.ids[name]

        );

        // Permite utilizar solamente algunas
        // gráficas en la interfaz.

        if (!canvas) return null;

        const existing =

            window.Chart.getChart(canvas);

        if (existing) {

            existing.destroy();

        }

        const chart = new window.Chart(

            canvas,

            {

                type: "line",

                data: {

                    datasets: []

                },

                options: chartOptions(

                    xLabel,

                    yLabel,

                    title

                ),

                plugins: [

                    whiteBackgroundPlugin

                ]

            }

        );

        this.charts[name] = chart;

        return chart;

    }


    initialize() {

        this.createChart(

            "static",

            "Corriente externa I (A)",

            "Deflexión angular θ (°)",

            "Deflexión estática"

        );

        this.createChart(

            "dynamic",

            "Tiempo t (s)",

            "Deflexión angular θ (°)",

            "Respuesta dinámica"

        );

        this.createChart(

            "field",

            "Corriente externa I (A)",

            "Campo magnético B (mT)",

            "Campo magnético de Helmholtz"

        );

        this.createChart(

            "torque",

            "Corriente externa I (A)",

            "Torque máximo (µN·m)",

            "Capacidad de actuación magnética"

        );

        this.createChart(

            "displacement",

            "Tiempo t (s)",

            "Desplazamiento lateral (mm)",

            "Movimiento de la punta"

        );

        this.createChart(

            "clearance",

            "Tiempo t (s)",

            "Distancia libre (mm)",

            "Contacto con paredes vasculares"

        );

        this.createChart(

            "torqueBalance",

            "Tiempo t (s)",

            "Torque (µN·m)",

            "Evolución temporal de torques"

        );

    }


// ======================================================
// 10. ACTUALIZACIÓN DE SERIES
// ======================================================

    updateDatasets(name, datasets) {

        const chart = this.charts[name];

        if (!chart) return;

        chart.data.datasets = datasets;

        chart.update("none");

    }


// ======================================================
// 11. DEFLEXIÓN ESTÁTICA θ(I)
// ======================================================

    updateStatic(result) {

        const curve = result.staticCurve;

        const datasets = [

            lineDataset(

                "Modelo ideal",

                createXYData(

                    curve.currents,

                    curve.idealAngles

                ),

                CHART_COLORS.ideal,

                {

                    borderDash: [6, 4]

                }

            ),

            lineDataset(

                "Modelo con pérdidas",

                createXYData(

                    curve.currents,

                    curve.realAngles

                ),

                CHART_COLORS.real

            )

        ];

        // El marcador estático solamente
        // se muestra en modo DC.

        if (result.params.currentMode !== "AC") {

            datasets.push(

                pointDataset(

                    "Estado actual",

                    result.params.coilCurrent,

                    result.results.thetaDegrees

                )

            );

        }

        this.updateDatasets(

            "static",

            datasets

        );

    }


// ======================================================
// 12. RESPUESTA DINÁMICA θ(t)
// ======================================================

    updateDynamic(result) {

        const dynamic = result.dynamic;

        const datasets = [

            lineDataset(

                "Ideal DC",

                createXYData(

                    dynamic.ideal.time,

                    dynamic.ideal.thetaDegrees

                ),

                CHART_COLORS.ideal,

                {

                    borderDash: [6, 4]

                }

            ),

            lineDataset(

                "Realista DC",

                createXYData(

                    dynamic.real.time,

                    dynamic.real.thetaDegrees

                ),

                CHART_COLORS.real

            )

        ];

        if (dynamic.ac) {

            datasets.push(

                lineDataset(

                    `AC ${result.params.frequency} Hz`,

                    createXYData(

                        dynamic.ac.time,

                        dynamic.ac.thetaDegrees

                    ),

                    CHART_COLORS.ac,

                    {

                        borderWidth: 1.2

                    }

                )

            );

        }

        this.updateDatasets(

            "dynamic",

            datasets

        );

    }


// ======================================================
// 13. CAMPO MAGNÉTICO B(I)
// ======================================================

    updateField(result) {

        const curve = result.staticCurve;

        const datasets = [

            lineDataset(

                "Campo ideal",

                createXYData(

                    curve.currents,

                    curve.idealFields,

                    1,

                    1000

                ),

                CHART_COLORS.ideal,

                {

                    borderDash: [6, 4]

                }

            ),

            lineDataset(

                "Campo con pérdidas",

                createXYData(

                    curve.currents,

                    curve.realFields,

                    1,

                    1000

                ),

                CHART_COLORS.real

            )

        ];

        if (result.params.currentMode !== "AC") {

            datasets.push(

                pointDataset(

                    "Estado actual",

                    result.params.coilCurrent,

                    result.results.field * 1000

                )

            );

        }

        this.updateDatasets(

            "field",

            datasets

        );

    }


// ======================================================
// 14. TORQUE MAGNÉTICO MÁXIMO
// ======================================================

    updateTorque(result) {

        const curve = result.staticCurve;

        const datasets = [

            lineDataset(

                "Torque máximo ideal",

                createXYData(

                    curve.currents,

                    curve.idealTorques,

                    1,

                    1e6

                ),

                CHART_COLORS.ideal,

                {

                    borderDash: [6, 4]

                }

            ),

            lineDataset(

                "Torque máximo con pérdidas",

                createXYData(

                    curve.currents,

                    curve.realTorques,

                    1,

                    1e6

                ),

                CHART_COLORS.real

            )

        ];

        if (result.params.currentMode !== "AC") {

            datasets.push(

                pointDataset(

                    "Estado actual",

                    result.params.coilCurrent,

                    result.results.maximumTorque * 1e6

                )

            );

        }

        this.updateDatasets(

            "torque",

            datasets

        );

    }


// ======================================================
// 15. DESPLAZAMIENTO LATERAL
// ======================================================

    updateDisplacement(result) {

        const dynamic = result.dynamic;

        const datasets = [

            lineDataset(

                "Ideal DC",

                createXYData(

                    dynamic.ideal.time,

                    dynamic.ideal.tipX,

                    1,

                    1000

                ),

                CHART_COLORS.ideal,

                {

                    borderDash: [6, 4]

                }

            ),

            lineDataset(

                "Realista DC",

                createXYData(

                    dynamic.real.time,

                    dynamic.real.tipX,

                    1,

                    1000

                ),

                CHART_COLORS.real

            )

        ];

        if (dynamic.ac) {

            datasets.push(

                lineDataset(

                    "Respuesta AC",

                    createXYData(

                        dynamic.ac.time,

                        dynamic.ac.tipX,

                        1,

                        1000

                    ),

                    CHART_COLORS.ac,

                    {

                        borderWidth: 1.2

                    }

                )

            );

        }

        this.updateDatasets(

            "displacement",

            datasets

        );

    }


// ======================================================
// 16. DISTANCIA LIBRE A LAS PAREDES
// ======================================================

    updateClearance(result) {

        const dynamic = result.dynamic;

        const time = dynamic.real.time;

        const finalTime =

            time[time.length - 1];

        const datasets = [

            lineDataset(

                "Modelo ideal",

                createXYData(

                    dynamic.ideal.time,

                    dynamic.ideal.clearance,

                    1,

                    1000

                ),

                CHART_COLORS.ideal,

                {

                    borderDash: [6, 4]

                }

            ),

            lineDataset(

                "Modelo con pérdidas",

                createXYData(

                    dynamic.real.time,

                    dynamic.real.clearance,

                    1,

                    1000

                ),

                CHART_COLORS.real

            ),

            lineDataset(

                "Límite de contacto",

                [

                    { x: 0, y: 0 },

                    { x: finalTime, y: 0 }

                ],

                CHART_COLORS.wall,

                {

                    borderDash: [4, 4],

                    borderWidth: 1.5

                }

            )

        ];

        if (dynamic.ac) {

            datasets.push(

                lineDataset(

                    "Respuesta AC",

                    createXYData(

                        dynamic.ac.time,

                        dynamic.ac.clearance,

                        1,

                        1000

                    ),

                    CHART_COLORS.ac,

                    {

                        borderWidth: 1.2

                    }

                )

            );

        }

        this.updateDatasets(

            "clearance",

            datasets

        );

    }


// ======================================================
// 17. EVOLUCIÓN TEMPORAL DE TORQUES
// ======================================================

    updateTorqueBalance(result) {

        const dynamic =

            result.params.currentMode === "AC"

                ? result.dynamic.ac

                : result.dynamic.real;

        if (!dynamic) return;

        const datasets = [

            lineDataset(

                "Torque magnético",

                createXYData(

                    dynamic.time,

                    dynamic.magneticTorque,

                    1,

                    1e6

                ),

                CHART_COLORS.magnetic

            ),

            lineDataset(

                "Torque de pared",

                createXYData(

                    dynamic.time,

                    dynamic.wallTorque,

                    1,

                    1e6

                ),

                CHART_COLORS.wall

            ),

            lineDataset(

                "Torque neto",

                createXYData(

                    dynamic.time,

                    dynamic.totalTorque,

                    1,

                    1e6

                ),

                CHART_COLORS.net,

                {

                    borderDash: [5, 3]

                }

            )

        ];

        this.updateDatasets(

            "torqueBalance",

            datasets

        );

    }


// ======================================================
// 18. ACTUALIZACIÓN COMPLETA
// ======================================================

    updateAll(result) {

        if (!result) return;

        this.lastResults = result;

        this.updateStatic(result);

        this.updateDynamic(result);

        this.updateField(result);

        this.updateTorque(result);

        this.updateDisplacement(result);

        this.updateClearance(result);

        this.updateTorqueBalance(result);

    }


// ======================================================
// 19. VISIBILIDAD DE SERIES
// ======================================================

    setDatasetVisibility(

        chartName,

        datasetIndex,

        visible

    ) {

        const chart =

            this.charts[chartName];

        if (!chart) return;

        chart.setDatasetVisibility(

            datasetIndex,

            visible

        );

        chart.update("none");

    }


// ======================================================
// 20. EXPORTACIÓN DE GRÁFICAS
// ======================================================

    exportPNG(

        chartName,

        filename = null

    ) {

        const chart =

            this.charts[chartName];

        if (!chart) return;

        const link =

            document.createElement("a");

        link.download = filename ||

            `phantom_${chartName}.png`;

        link.href = chart.toBase64Image(

            "image/png",

            1

        );

        link.click();

    }


// ======================================================
// 21. AJUSTE DE TAMAÑO
// ======================================================

    resize() {

        Object.values(this.charts)

            .forEach(chart => {

                chart.resize();

            });

    }


// ======================================================
// 22. LIMPIEZA DE RESULTADOS
// ======================================================

    clear() {

        Object.values(this.charts)

            .forEach(chart => {

                chart.data.datasets = [];

                chart.update("none");

            });

        this.lastResults = null;

    }


// ======================================================
// 23. LIBERAR RECURSOS
// ======================================================

    destroy() {

        Object.values(this.charts)

            .forEach(chart => {

                chart.destroy();

            });

        this.charts = {};

        this.lastResults = null;

    }

}


// ======================================================
// 24. FUNCIÓN DE INICIALIZACIÓN
// ======================================================

export function createCharts(ids = {}) {

    return new PhantomCharts(ids);

}
