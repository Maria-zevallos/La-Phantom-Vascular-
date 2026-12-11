/**
 * PHANTOM VASCULAR - UNMSM
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * simulation.js
 *
 * Motor de integración numérica.
 * Método Runge-Kutta de cuarto orden.
 *
 * Unidades: Sistema Internacional.
 */

import {

    DEFAULT_PARAMS,
    radians,
    degrees,
    clamp,
    effectiveCurrent,
    currentAtTime,
    angularStiffness,
    mechanicalInertia,
    dampingCoefficient,
    electricalTimeConstant,
    helmholtzField,
    magneticMoment,
    torqueBalance,
    idealParameters,
    calculateResults

} from "./physics.js";


import {

    GEOMETRY_DEFAULTS,
    createVessel,
    catheterShape,
    detectWallContact,
    buildGeometry

} from "./geometry.js";


// ======================================================
// 1. CONFIGURACIÓN NUMÉRICA
// ======================================================

export const SIMULATION_DEFAULTS = Object.freeze({

    duration: 4.0,

    timeStep: 0.0005,

    outputPoints: 1200,

    currentSamples: 101,

    minimumCurrent: 0,

    maximumCurrent: 5,

    // Rigidez de contacto distribuida equivalente [N/m]

    wallStiffness: 5.0,

    // Amortiguamiento angular de contacto [N m s/rad]

    wallDamping: 2e-6,

    enableWallContact: true,

    initialAngle: 0,

    initialAngularVelocity: 0,

    maximumSteps: 500000

});


// ======================================================
// 2. PREPARACIÓN DE PARÁMETROS
// ======================================================

export function prepareParameters(params = {}) {

    const p = {

        ...DEFAULT_PARAMS,

        ...SIMULATION_DEFAULTS,

        ...params

    };

    const positiveParameters = [

        "coilRadius",
        "coilResistance",
        "catheterLength",
        "outerDiameter",
        "youngModulus",
        "vesselDiameter",
        "fluidViscosity",
        "duration",
        "timeStep"

    ];

    for (const key of positiveParameters) {

        if (
            !Number.isFinite(p[key]) ||
            p[key] <= 0
        ) {

            throw new Error(
                `Parámetro no válido: ${key}`
            );

        }

    }

    if (
        p.innerDiameter < 0 ||
        p.innerDiameter >= p.outerDiameter
    ) {

        throw new Error(
            "Diámetro interno del catéter no válido."
        );

    }

    if (
        p.outerDiameter >= p.vesselDiameter
    ) {

        throw new Error(
            "El catéter debe ser menor que el lumen."
        );

    }

    if (
        p.coilInductance < 0 ||
        p.microRadius <= 0 ||
        p.stiffnessFactor <= 0 ||
        p.dampingRatio < 0 ||
        p.wallStiffness < 0 ||
        p.wallDamping < 0
    ) {

        throw new Error(
            "Parámetros eléctricos o mecánicos no válidos."
        );

    }

    if (
        p.currentMode === "AC" &&
        p.frequency <= 0
    ) {

        throw new Error(
            "La frecuencia AC debe ser positiva."
        );

    }

    return p;

}


// ======================================================
// 3. CONTEXTO DE SIMULACIÓN
// ======================================================

export function createSimulationContext(

    params,

    geometryOptions = {}

) {

    const p = prepareParameters(params);

    const options = {

        ...GEOMETRY_DEFAULTS,

        // Resolución reducida para integración dinámica

        catheterSegments: 40,

        ...geometryOptions

    };

    const vessel = createVessel(p, options);

    return {

        params: p,

        geometryOptions: options,

        vessel,

        inertia: mechanicalInertia(p),

        stiffness: angularStiffness(p),

        damping: dampingCoefficient(p),

        electricalTau: electricalTimeConstant(p)

    };

}


// ======================================================
// 4. ENERGÍA POTENCIAL DE CONTACTO
// ======================================================

/**
 * Modelo de penalización:
 *
 * U_wall = (1/2) k_wall delta²
 *
 * La suma se normaliza por el número de puntos
 * para reducir la dependencia de la discretización.
 */

export function wallPotential(theta, context) {

    const p = context.params;

    if (!p.enableWallContact) {

        return 0;

    }

    const catheter = catheterShape(

        theta,

        p,

        context.geometryOptions

    );

    const contact = detectWallContact(

        catheter,

        context.vessel,

        p

    );

    if (!contact.hasContact) {

        return 0;

    }

    let energy = 0;

    for (const item of contact.contacts) {

        energy +=

            0.5 *

            p.wallStiffness *

            item.penetration ** 2;

    }

    return energy / catheter.points.length;

}


// ======================================================
// 5. TORQUE DE REACCIÓN DE LAS PAREDES
// ======================================================

/**
 * Torque generalizado:
 *
 * tau_wall = -dU_wall/dtheta
 *
 * Se utiliza una derivada numérica centrada.
 */

export function wallReactionTorque(

    theta,

    angularVelocity,

    context

) {

    const p = context.params;

    if (!p.enableWallContact) {

        return 0;

    }

    const epsilon = 1e-5;

    const energyPlus = wallPotential(

        theta + epsilon,

        context

    );

    const energyMinus = wallPotential(

        theta - epsilon,

        context

    );

    const conservativeTorque = -(

        energyPlus - energyMinus

    ) / (2 * epsilon);

    const inContact =

        energyPlus > 0 ||

        energyMinus > 0;

    const dampingTorque = inContact

        ? -p.wallDamping * angularVelocity

        : 0;

    return conservativeTorque + dampingTorque;

}


// ======================================================
// 6. BALANCE TOTAL DE TORQUES
// ======================================================

export function totalTorque(

    theta,

    angularVelocity,

    current,

    context

) {

    const torques = torqueBalance(

        theta,

        angularVelocity,

        current,

        context.params

    );

    const wall = wallReactionTorque(

        theta,

        angularVelocity,

        context

    );

    return {

        ...torques,

        wall,

        total: torques.total + wall

    };

}


// ======================================================
// 7. ECUACIONES DIFERENCIALES
// ======================================================

/**
 * Variables de estado:
 *
 * y[0] = theta
 * y[1] = omega
 *
 * dtheta/dt = omega
 * domega/dt = torque_total / J
 */

export function stateDerivative(

    time,

    state,

    context

) {

    const theta = state[0];

    const omega = state[1];

    const current = currentAtTime(

        time,

        context.params

    );

    const torques = totalTorque(

        theta,

        omega,

        current,

        context

    );

    const acceleration =

        torques.total / context.inertia;

    return [

        omega,

        acceleration

    ];

}


// ======================================================
// 8. MÉTODO RUNGE-KUTTA DE CUARTO ORDEN
// ======================================================

export function rk4Step(

    time,

    state,

    dt,

    context

) {

    const k1 = stateDerivative(

        time,

        state,

        context

    );

    const k2 = stateDerivative(

        time + dt / 2,

        [

            state[0] + dt * k1[0] / 2,

            state[1] + dt * k1[1] / 2

        ],

        context

    );

    const k3 = stateDerivative(

        time + dt / 2,

        [

            state[0] + dt * k2[0] / 2,

            state[1] + dt * k2[1] / 2

        ],

        context

    );

    const k4 = stateDerivative(

        time + dt,

        [

            state[0] + dt * k3[0],

            state[1] + dt * k3[1]

        ],

        context

    );

    return [

        state[0] + dt / 6 * (

            k1[0] +

            2 * k2[0] +

            2 * k3[0] +

            k4[0]

        ),

        state[1] + dt / 6 * (

            k1[1] +

            2 * k2[1] +

            2 * k3[1] +

            k4[1]

        )

    ];

}


// ======================================================
// 9. ESTIMACIÓN DEL PASO TEMPORAL
// ======================================================

export function recommendedTimeStep(context) {

    const p = context.params;

    const moment = magneticMoment(

        p.microTurns,

        p.microCurrent,

        p.microRadius

    );

    const field = p.fieldEfficiency *

        helmholtzField(

            p.coilTurns,

            effectiveCurrent(p),

            p.coilRadius

        );

    const magneticStiffness =

        Math.abs(moment * field);

    const wallStiffness = p.enableWallContact

        ? p.wallStiffness *

          p.catheterLength ** 2

        : 0;

    const totalStiffness =

        context.stiffness +

        magneticStiffness +

        wallStiffness;

    const naturalFrequency = Math.sqrt(

        totalStiffness / context.inertia

    );

    const mechanicalStep =

        0.1 / Math.max(naturalFrequency, 1e-12);

    const dampingRate = (

        context.damping +

        (p.enableWallContact ? p.wallDamping : 0)

    ) / context.inertia;

    const dampingStep =

        0.1 / Math.max(dampingRate, 1e-12);

    const electricalStep =

        context.electricalTau > 0

        ? context.electricalTau / 10

        : Infinity;

    const acStep = p.currentMode === "AC"

        ? 1 / (p.frequency * 100)

        : Infinity;

    return Math.min(

        p.timeStep,

        mechanicalStep,

        dampingStep,

        electricalStep,

        acStep

    );

}


// ======================================================
// 10. SIMULACIÓN DINÁMICA
// ======================================================

export function simulateDynamic(

    params = {},

    geometryOptions = {}

) {

    const context = createSimulationContext(

        params,

        geometryOptions

    );

    const p = context.params;

    const dt = recommendedTimeStep(context);

    const steps = Math.ceil(

        p.duration / dt

    );

    if (

        !Number.isFinite(steps) ||

        steps > p.maximumSteps

    ) {

        throw new Error(

            "La simulación requiere demasiados pasos. " +

            "Revisa los parámetros físicos."

        );

    }

    const actualDt = p.duration / steps;

    const sampleEvery = Math.max(

        1,

        Math.floor(

            steps / p.outputPoints

        )

    );

    let state = [

        radians(p.initialAngle),

        p.initialAngularVelocity

    ];

    const time = [];

    const theta = [];

    const thetaDegrees = [];

    const omega = [];

    const current = [];

    const magneticField = [];

    const magneticTorque = [];

    const wallTorque = [];

    const totalTorqueValues = [];

    const tipX = [];

    const tipY = [];

    const clearance = [];


    function saveState(t) {

        const I = currentAtTime(t, p);

        const B = p.fieldEfficiency *

            helmholtzField(

                p.coilTurns,

                I,

                p.coilRadius

            );

        const torques = totalTorque(

            state[0],

            state[1],

            I,

            context

        );

        const geometry = buildGeometry(

            state[0],

            p,

            context.geometryOptions

        );

        time.push(t);

        theta.push(state[0]);

        thetaDegrees.push(

            degrees(state[0])

        );

        omega.push(state[1]);

        current.push(I);

        magneticField.push(B);

        magneticTorque.push(

            torques.magnetic

        );

        wallTorque.push(

            torques.wall

        );

        totalTorqueValues.push(

            torques.total

        );

        tipX.push(

            geometry.catheter.tip.x

        );

        tipY.push(

            geometry.catheter.tip.y

        );

        clearance.push(

            geometry.contact.minimumClearance

        );

    }


    saveState(0);


    for (let i = 1; i <= steps; i++) {

        const t = (i - 1) * actualDt;

        state = rk4Step(

            t,

            state,

            actualDt,

            context

        );

        if (

            !Number.isFinite(state[0]) ||

            !Number.isFinite(state[1])

        ) {

            throw new Error(

                "Inestabilidad numérica detectada."

            );

        }

        if (

            i % sampleEvery === 0 ||

            i === steps

        ) {

            saveState(i * actualDt);

        }

    }


    return {

        time,

        theta,

        thetaDegrees,

        omega,

        current,

        magneticField,

        magneticTorque,

        wallTorque,

        totalTorque: totalTorqueValues,

        tipX,

        tipY,

        clearance,

        finalTheta: state[0],

        finalThetaDegrees: degrees(state[0]),

        finalOmega: state[1],

        timeStep: actualDt,

        steps,

        params: p

    };

}


// ======================================================
// 11. EQUILIBRIO ESTÁTICO CON CONTACTO
// ======================================================

export function solveStaticEquilibrium(

    params,

    geometryOptions = {}

) {

    const context = createSimulationContext(

        params,

        geometryOptions

    );

    const current = effectiveCurrent(

        context.params

    );

    const equation = theta => totalTorque(

        theta,

        0,

        current,

        context

    ).total;

    const roots = [];

    const samples = 180;

    const minAngle = -Math.PI;

    const maxAngle = Math.PI;

    let previousAngle = minAngle;

    let previousValue = equation(previousAngle);


    for (let i = 1; i <= samples; i++) {

        const angle = minAngle +

            (maxAngle - minAngle) *

            i / samples;

        const value = equation(angle);

        if (previousValue * value <= 0) {

            let a = previousAngle;

            let b = angle;

            let fa = previousValue;


            for (let j = 0; j < 50; j++) {

                const middle = (a + b) / 2;

                const fm = equation(middle);

                if (Math.abs(fm) < 1e-14) {

                    a = middle;

                    b = middle;

                    break;

                }

                if (fa * fm <= 0) {

                    b = middle;

                } else {

                    a = middle;

                    fa = fm;

                }

            }

            const root = (a + b) / 2;

            const epsilon = 1e-5;

            const slope = (

                equation(root + epsilon) -

                equation(root - epsilon)

            ) / (2 * epsilon);

            // Un equilibrio es localmente estable
            // cuando d(torque)/d(theta) < 0.

            if (slope < 0) {

                roots.push(root);

            }

        }

        previousAngle = angle;

        previousValue = value;

    }


    if (roots.length === 0) {

        return NaN;

    }

    // Seleccionar el equilibrio estable más cercano
    // a la configuración inicial.

    const initial = radians(

        context.params.initialAngle

    );

    roots.sort(

        (a, b) =>

            Math.abs(a - initial) -

            Math.abs(b - initial)

    );

    return roots[0];

}


// ======================================================
// 12. CURVA DE DEFLEXIÓN ESTÁTICA
// ======================================================

export function generateStaticCurve(

    params = {},

    geometryOptions = {}

) {

    const p = prepareParameters(params);

    const currents = [];

    const idealAngles = [];

    const realAngles = [];

    const idealFields = [];

    const realFields = [];

    const idealTorques = [];

    const realTorques = [];

    const contacts = [];

    const navigation = [];

    const samples = Math.max(

        2,

        p.currentSamples

    );


    for (let i = 0; i < samples; i++) {

        const I = p.minimumCurrent +

            (p.maximumCurrent - p.minimumCurrent) *

            i / (samples - 1);

        const real = {

            ...p,

            coilCurrent: I,

            currentMode: "DC"

        };

        const ideal = {

            ...idealParameters(real),

            enableWallContact: false

        };

        const thetaIdeal = solveStaticEquilibrium(

            ideal,

            geometryOptions

        );

        const thetaReal = solveStaticEquilibrium(

            real,

            geometryOptions

        );

        const resultIdeal = calculateResults(ideal);

        const resultReal = calculateResults(real);

        currents.push(I);

        idealAngles.push(degrees(thetaIdeal));

        realAngles.push(degrees(thetaReal));

        idealFields.push(resultIdeal.field);

        realFields.push(resultReal.field);

        idealTorques.push(

            resultIdeal.maximumTorque

        );

        realTorques.push(

            resultReal.maximumTorque

        );


        if (Number.isFinite(thetaReal)) {

            const geometry = buildGeometry(

                thetaReal,

                real,

                geometryOptions

            );

            contacts.push(

                geometry.contact.hasContact

            );

            navigation.push(

                geometry.navigation.branch

            );

        } else {

            contacts.push(null);

            navigation.push("undefined");

        }

    }


    return {

        currents,

        idealAngles,

        realAngles,

        idealFields,

        realFields,

        idealTorques,

        realTorques,

        contacts,

        navigation

    };

}


// ======================================================
// 13. ANÁLISIS DE RESPUESTA TEMPORAL
// ======================================================

export function analyzeResponse(data) {

    const values = data.thetaDegrees;

    const time = data.time;

    const finalValue = values[values.length - 1];

    const maximum = Math.max(...values);

    const minimum = Math.min(...values);

    // Analizar el último segundo de la respuesta.

    const start = Math.max(

        0,

        time[time.length - 1] - 1

    );

    const tail = values.filter(

        (_, i) => time[i] >= start

    );

    const mean = tail.reduce(

        (sum, value) => sum + value,

        0

    ) / tail.length;

    const peakToPeak =

        Math.max(...tail) -

        Math.min(...tail);

    let settlingTime = null;


    if (data.params.currentMode === "DC") {

        const tolerance = Math.max(

            Math.abs(finalValue) * 0.05,

            0.001

        );

        let lastOutside = -1;

        for (let i = 0; i < values.length; i++) {

            if (

                Math.abs(values[i] - finalValue) >

                tolerance

            ) {

                lastOutside = i;

            }

        }

        if (lastOutside < values.length - 2) {

            settlingTime = time[lastOutside + 1];

        }

    }


    return {

        finalAngle: finalValue,

        maximumAngle: maximum,

        minimumAngle: minimum,

        meanAngle: mean,

        peakToPeak,

        settlingTime,

        maximumAbsoluteTorque: Math.max(

            ...data.magneticTorque.map(Math.abs)

        ),

        minimumClearance: Math.min(

            ...data.clearance

        ),

        hasContact: data.clearance.some(

            value => value < 0

        )

    };

}


// ======================================================
// 14. CORRIENTE UMBRAL GEOMÉTRICA
// ======================================================

/**
 * Busca la primera corriente muestreada para la cual
 * la punta se encuentra en una rama sin penetración.
 *
 * No representa una corriente crítica experimental
 * ni garantiza navegación efectiva.
 */

export function findBranchCurrent(

    curve,

    branch = "right"

) {

    for (let i = 0; i < curve.currents.length; i++) {

        if (

            curve.navigation[i] === branch &&

            curve.contacts[i] === false

        ) {

            return curve.currents[i];

        }

    }

    return null;

}


// ======================================================
// 15. COMPARACIÓN IDEAL, REALISTA Y AC
// ======================================================

export function compareModels(

    params = {},

    geometryOptions = {},

    includeAC = false

) {

    const p = prepareParameters(params);

    const realDC = {

        ...p,

        currentMode: "DC"

    };

    const idealDC = {

        ...idealParameters(realDC),

        enableWallContact: false

    };

    const ideal = simulateDynamic(

        idealDC,

        geometryOptions

    );

    const real = simulateDynamic(

        realDC,

        geometryOptions

    );

    let ac = null;

    if (includeAC) {

        ac = simulateDynamic(

            {

                ...p,

                currentMode: "AC"

            },

            geometryOptions

        );

    }


    return {

        ideal,

        real,

        ac,

        idealAnalysis: analyzeResponse(ideal),

        realAnalysis: analyzeResponse(real),

        acAnalysis: ac

            ? analyzeResponse(ac)

            : null

    };

}


// ======================================================
// 16. EJECUCIÓN COMPLETA
// ======================================================

export function runSimulation(

    params = {},

    geometryOptions = {},

    includeAC = false

) {

    const p = prepareParameters(params);

    const staticCurve = generateStaticCurve(

        p,

        geometryOptions

    );

    const dynamic = compareModels(

        p,

        geometryOptions,

        includeAC || p.currentMode === "AC"

    );

    const theta = solveStaticEquilibrium(

        p,

        geometryOptions

    );

    if (!Number.isFinite(theta)) {

        throw new Error(

            "No se encontró un equilibrio estable."

        );

    }

    const activeDynamic =

        p.currentMode === "AC"

        ? dynamic.ac

        : dynamic.real;

    const displayTheta =

        p.currentMode === "AC"

        ? activeDynamic.finalTheta

        : theta;

    const geometry = buildGeometry(

        displayTheta,

        p,

        geometryOptions

    );

    const physicalResults = calculateResults(p);

    const context = createSimulationContext(

        p,

        geometryOptions

    );

    const displayCurrent =

        p.currentMode === "AC"

        ? activeDynamic.current[

            activeDynamic.current.length - 1

          ]

        : effectiveCurrent(p);

    const torques = totalTorque(

        displayTheta,

        p.currentMode === "AC"

            ? activeDynamic.finalOmega

            : 0,

        displayCurrent,

        context

    );


    return {

        params: p,

        staticCurve,

        dynamic,

        geometry,

        results: {

            ...physicalResults,

            theta: displayTheta,

            thetaDegrees: degrees(displayTheta),

            idealThetaDegrees: degrees(

                solveStaticEquilibrium(

                    {

                        ...idealParameters(p),

                        enableWallContact: false

                    },

                    geometryOptions

                )

            ),

            magneticTorque: torques.magnetic,

            elasticTorque: torques.elastic,

            fluidTorque: torques.fluid,

            wallTorque: torques.wall,

            netTorque: torques.total

        },

        criticalCurrentRight: findBranchCurrent(

            staticCurve,

            "right"

        ),

        criticalCurrentLeft: findBranchCurrent(

            staticCurve,

            "left"

        )

    };

}


// ======================================================
// 17. EXPORTACIÓN DE RESULTADOS CSV
// ======================================================

export function dynamicToCSV(data) {

    const headers = [

        "time_s",

        "theta_rad",

        "theta_deg",

        "omega_rad_s",

        "current_A",

        "magnetic_field_T",

        "magnetic_torque_Nm",

        "wall_torque_Nm",

        "total_torque_Nm",

        "tip_x_m",

        "tip_y_m",

        "clearance_m"

    ];

    const rows = [headers.join(",")];


    for (let i = 0; i < data.time.length; i++) {

        rows.push([

            data.time[i],

            data.theta[i],

            data.thetaDegrees[i],

            data.omega[i],

            data.current[i],

            data.magneticField[i],

            data.magneticTorque[i],

            data.wallTorque[i],

            data.totalTorque[i],

            data.tipX[i],

            data.tipY[i],

            data.clearance[i]

        ].join(","));

    }

    return rows.join("\n");

}


export function staticToCSV(data) {

    const rows = [

        [

            "current_A",

            "ideal_angle_deg",

            "real_angle_deg",

            "ideal_field_T",

            "real_field_T",

            "ideal_max_torque_Nm",

            "real_max_torque_Nm",

            "wall_contact",

            "branch"

        ].join(",")

    ];


    for (let i = 0; i < data.currents.length; i++) {

        rows.push([

            data.currents[i],

            data.idealAngles[i],

            data.realAngles[i],

            data.idealFields[i],

            data.realFields[i],

            data.idealTorques[i],

            data.realTorques[i],

            data.contacts[i],

            data.navigation[i]

        ].join(","));

    }

    return rows.join("\n");

}


export function downloadCSV(

    content,

    filename = "phantom_results.csv"

) {

    const blob = new Blob(

        [content],

        {

            type: "text/csv;charset=utf-8;"

        }

    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(

        () => URL.revokeObjectURL(url),

        1000

    );

}
