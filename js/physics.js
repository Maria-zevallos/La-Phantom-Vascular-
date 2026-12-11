/**
 * PHANTOM VASCULAR - UNMSM
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * physics.js
 *
 * Modelo electromagnético, mecánico e hidrodinámico
 * para un phantom vascular bifurcado en Y.
 *
 * Todas las magnitudes se expresan en unidades SI.
 */

// ======================================================
// 1. CONSTANTES FÍSICAS
// ======================================================

export const CONSTANTS = Object.freeze({

    MU0: 4 * Math.PI * 1e-7,

    GRAVITY: 9.81,

    WATER_DENSITY: 998.2,

    WATER_VISCOSITY: 1.002e-3,

    COPPER_RESISTIVITY: 1.68e-8,

    COPPER_ALPHA: 0.00393,

    DEG_TO_RAD: Math.PI / 180,

    RAD_TO_DEG: 180 / Math.PI

});


// ======================================================
// 2. PARÁMETROS NOMINALES DEL PROTOTIPO
// ======================================================

export const DEFAULT_PARAMS = Object.freeze({

    // Bobinas externas

    coilTurns: 150,
    coilRadius: 0.05,
    coilCurrent: 3.0,
    coilResistance: 4.0,
    coilInductance: 0.015,

    // Microbobina distal

    microTurns: 2000,
    microRadius: 0.001,
    microCurrent: 0.10,

    // Catéter

    catheterLength: 0.04,
    outerDiameter: 0.002,
    innerDiameter: 0.0013,
    youngModulus: 15e6,
    catheterDensity: 1100,
    tipMass: 0.0001,

    // Phantom vascular exclusivamente bifurcado

    vesselDiameter: 0.01,
    vesselLength: 3.0,
    bifurcation: true,
    branchAngle: 30,

    // Fluido

    fluidDensity: 998.2,
    fluidViscosity: 1.002e-3,
    flowVelocity: 0.15,

    // Campo magnético

    fieldAngle: 90,
    fieldEfficiency: 0.92,

    // Factores mecánicos

    stiffnessFactor: 1.30,
    dampingRatio: 1.0,
    frictionCoefficient: 0.25,
    contactNormalForce: 0,

    // Temperatura

    temperatureRise: 0,

    // Alimentación

    currentMode: "DC",
    supplyMode: "current",
    frequency: 60,

    // Simulación temporal

    duration: 4.0,
    timeStep: 0.0005

});


// ======================================================
// 3. FUNCIONES AUXILIARES
// ======================================================

export function radians(degrees) {

    return degrees * CONSTANTS.DEG_TO_RAD;

}


export function degrees(angle) {

    return angle * CONSTANTS.RAD_TO_DEG;

}


export function clamp(value, minimum, maximum) {

    return Math.min(
        Math.max(value, minimum),
        maximum
    );

}


// ======================================================
// 4. CAMPO MAGNÉTICO DE HELMHOLTZ
// ======================================================

export function helmholtzField(
    turns,
    current,
    radius
) {

    if (radius <= 0) {

        throw new Error(
            "El radio de la bobina debe ser positivo."
        );

    }

    return (
        Math.pow(4 / 5, 1.5) *
        CONSTANTS.MU0 *
        turns *
        current /
        radius
    );

}


// Campo sobre el eje del par de Helmholtz.
// Las bobinas están separadas una distancia R.

export function axialField(
    position,
    turns,
    current,
    radius
) {

    const separation = radius;

    const z1 = position - separation / 2;

    const z2 = position + separation / 2;

    const factor =
        CONSTANTS.MU0 *
        turns *
        current *
        radius ** 2 / 2;

    const field1 =
        factor /
        Math.pow(radius ** 2 + z1 ** 2, 1.5);

    const field2 =
        factor /
        Math.pow(radius ** 2 + z2 ** 2, 1.5);

    return field1 + field2;

}


// ======================================================
// 5. MOMENTO MAGNÉTICO DE LA MICROBOBINA
// ======================================================

export function magneticMoment(
    turns,
    current,
    radius
) {

    const area = Math.PI * radius ** 2;

    return turns * current * area;

}


// ======================================================
// 6. TORQUE MAGNÉTICO
// ======================================================

export function magneticTorque(
    moment,
    field,
    fieldAngle,
    catheterAngle
) {

    return (
        moment *
        field *
        Math.sin(fieldAngle - catheterAngle)
    );

}


// ======================================================
// 7. RESISTENCIA ELÉCTRICA Y TEMPERATURA
// ======================================================

export function copperResistance(
    wireLength,
    wireDiameter
) {

    const area =
        Math.PI * wireDiameter ** 2 / 4;

    return (
        CONSTANTS.COPPER_RESISTIVITY *
        wireLength / area
    );

}


export function hotResistance(
    resistance,
    temperatureRise
) {

    return resistance * (
        1 +
        CONSTANTS.COPPER_ALPHA *
        temperatureRise
    );

}


export function effectiveCurrent(params) {

    // Fuente regulada en corriente:
    // la corriente permanece constante.

    if (params.supplyMode === "current") {

        return params.coilCurrent;

    }

    // Fuente de voltaje constante:
    // la corriente disminuye al aumentar R.

    return params.coilCurrent / (
        1 +
        CONSTANTS.COPPER_ALPHA *
        params.temperatureRise
    );

}


export function electricalTimeConstant(params) {

    const resistance = hotResistance(
        params.coilResistance,
        params.temperatureRise
    );

    return params.coilInductance / resistance;

}


// ======================================================
// 8. CORRIENTE DEPENDIENTE DEL TIEMPO
// ======================================================

export function currentAtTime(time, params) {

    const current = effectiveCurrent(params);

    const tau = electricalTimeConstant(params);

    // Corriente continua: respuesta RL

    if (params.currentMode === "DC") {

        if (tau <= 0) return current;

        return current * (
            1 - Math.exp(-time / tau)
        );

    }

    // Corriente alterna sinusoidal.
    // coilCurrent representa la amplitud nominal.

    const omega =
        2 * Math.PI * params.frequency;

    const amplitude =
        current /
        Math.sqrt(1 + (omega * tau) ** 2);

    const phase =
        Math.atan(omega * tau);

    const transient = tau > 0
        ? Math.sin(phase) * Math.exp(-time / tau)
        : 0;

    return amplitude * (
        Math.sin(omega * time - phase) +
        transient
    );

}


// ======================================================
// 9. MECÁNICA DEL CATÉTER
// ======================================================

// Segundo momento de área de una sección tubular.

export function areaMoment(
    outerDiameter,
    innerDiameter
) {

    if (
        innerDiameter < 0 ||
        innerDiameter >= outerDiameter
    ) {

        throw new Error(
            "Dimensiones del catéter no válidas."
        );

    }

    return (
        Math.PI / 64 *
        (
            outerDiameter ** 4 -
            innerDiameter ** 4
        )
    );

}


// Rigidez flexional EI.

export function bendingRigidity(params) {

    const inertia = areaMoment(
        params.outerDiameter,
        params.innerDiameter
    );

    return params.youngModulus * inertia;

}


// Rigidez angular equivalente.

export function angularStiffness(params) {

    return (
        bendingRigidity(params) /
        params.catheterLength *
        params.stiffnessFactor
    );

}


// Momento de inercia mecánico equivalente.

export function mechanicalInertia(params) {

    const length = params.catheterLength;

    const area = Math.PI / 4 * (
        params.outerDiameter ** 2 -
        params.innerDiameter ** 2
    );

    const catheterMass =
        params.catheterDensity *
        area *
        length;

    const addedMass =
        params.fluidDensity *
        Math.PI *
        (params.outerDiameter / 2) ** 2 *
        length;

    return (
        (catheterMass + addedMass) *
        length ** 2 / 3 +
        params.tipMass * length ** 2
    );

}


// ======================================================
// 10. HIDRODINÁMICA
// ======================================================

export function reynoldsNumber(
    density,
    velocity,
    diameter,
    viscosity
) {

    return (
        density *
        Math.abs(velocity) *
        diameter /
        viscosity
    );

}


// Caudal volumétrico en m³/s.
// Corresponde al conducto principal.

export function volumetricFlow(params) {

    const area =
        Math.PI *
        params.vesselDiameter ** 2 / 4;

    return area * params.flowVelocity;

}


// Coeficiente de arrastre aproximado.

export function dragCoefficient(reynolds) {

    const re = Math.max(reynolds, 1);

    return 1 + 10 / Math.pow(re, 2 / 3);

}


// Torque restaurador por flujo axial.
// Aproximación de orden reducido.
// No representa una solución CFD de la bifurcación.

export function fluidTorque(theta, params) {

    const velocity = params.flowVelocity;

    if (velocity === 0) return 0;

    const re = reynoldsNumber(
        params.fluidDensity,
        velocity,
        params.outerDiameter,
        params.fluidViscosity
    );

    const cd = dragCoefficient(re);

    const area =
        params.outerDiameter *
        params.catheterLength;

    const force =
        0.5 *
        params.fluidDensity *
        cd *
        area *
        velocity ** 2;

    const lever = params.catheterLength / 2;

    return (
        -force *
        lever *
        Math.sin(theta)
    );

}


// ======================================================
// 11. AMORTIGUAMIENTO Y FRICCIÓN
// ======================================================

export function dampingCoefficient(params) {

    const stiffness = angularStiffness(params);

    const inertia = mechanicalInertia(params);

    return (
        2 *
        params.dampingRatio *
        Math.sqrt(stiffness * inertia)
    );

}


export function frictionTorque(
    angularVelocity,
    params
) {

    const maximumTorque =
        params.frictionCoefficient *
        params.contactNormalForce *
        params.catheterLength;

    const epsilon = 0.02;

    return (
        -maximumTorque *
        Math.tanh(angularVelocity / epsilon)
    );

}


// ======================================================
// 12. MODELO IDEAL BIFURCADO
// ======================================================

export function idealParameters(params) {

    return {

        ...params,

        // Mantener siempre la geometría bifurcada.

        bifurcation: true,

        fieldEfficiency: 1,

        stiffnessFactor: 1,

        frictionCoefficient: 0,

        contactNormalForce: 0,

        flowVelocity: 0,

        temperatureRise: 0

    };

}


// ======================================================
// 13. BALANCE DE TORQUES
// ======================================================

export function torqueBalance(
    theta,
    angularVelocity,
    current,
    params
) {

    const field =
        params.fieldEfficiency *
        helmholtzField(
            params.coilTurns,
            current,
            params.coilRadius
        );

    const moment = magneticMoment(
        params.microTurns,
        params.microCurrent,
        params.microRadius
    );

    const magnetic = magneticTorque(
        moment,
        field,
        radians(params.fieldAngle),
        theta
    );

    const elastic =
        -angularStiffness(params) * theta;

    const damping =
        -dampingCoefficient(params) *
        angularVelocity;

    const fluid = fluidTorque(theta, params);

    const friction = frictionTorque(
        angularVelocity,
        params
    );

    return {

        magnetic,

        elastic,

        damping,

        fluid,

        friction,

        total:
            magnetic +
            elastic +
            damping +
            fluid +
            friction

    };

}


// ======================================================
// 14. EQUILIBRIO ESTÁTICO
// ======================================================

export function staticDeflection(params) {

    const current = effectiveCurrent(params);

    const equation = theta => torqueBalance(
        theta,
        0,
        current,
        params
    ).total;

    let lower = -Math.PI;

    let upper = Math.PI;

    let fLower = equation(lower);

    const fUpper = equation(upper);

    if (Math.abs(equation(0)) < 1e-15) {

        return 0;

    }

    if (fLower * fUpper > 0) {

        return NaN;

    }

    // Método de bisección

    for (let i = 0; i < 100; i++) {

        const middle = (lower + upper) / 2;

        const fMiddle = equation(middle);

        if (Math.abs(fMiddle) < 1e-15) {

            return middle;

        }

        if (fLower * fMiddle <= 0) {

            upper = middle;

        } else {

            lower = middle;

            fLower = fMiddle;

        }

    }

    return (lower + upper) / 2;

}


// ======================================================
// 15. RESULTADOS FÍSICOS
// ======================================================

export function calculateResults(params) {

    const current = effectiveCurrent(params);

    const idealField = helmholtzField(
        params.coilTurns,
        current,
        params.coilRadius
    );

    const field =
        idealField * params.fieldEfficiency;

    const moment = magneticMoment(
        params.microTurns,
        params.microCurrent,
        params.microRadius
    );

    const theta = staticDeflection(params);

    const idealTheta = staticDeflection(
        idealParameters(params)
    );

    const torques = torqueBalance(
        theta,
        0,
        current,
        params
    );

    return {

        current,

        idealField,

        field,

        fieldMilliTesla: field * 1000,

        magneticMoment: moment,

        maximumTorque: Math.abs(moment * field),

        magneticTorque: torques.magnetic,

        elasticTorque: torques.elastic,

        fluidTorque: torques.fluid,

        stiffness: angularStiffness(params),

        inertia: mechanicalInertia(params),

        theta,

        thetaDegrees: degrees(theta),

        idealThetaDegrees: degrees(idealTheta),

        reynolds: reynoldsNumber(
            params.fluidDensity,
            params.flowVelocity,
            params.vesselDiameter,
            params.fluidViscosity
        ),

        flowRate: volumetricFlow(params),

        flowLitersMinute:
            volumetricFlow(params) * 60000,

        electricalTau:
            electricalTimeConstant(params),

        joulePower:
            current ** 2 *
            hotResistance(
                params.coilResistance,
                params.temperatureRise
            )

    };

}


// ======================================================
// FIN DEL MODELO FÍSICO
// ======================================================
