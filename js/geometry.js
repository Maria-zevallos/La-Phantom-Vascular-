/**
 * PHANTOM VASCULAR - UNMSM
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * geometry.js
 *
 * Geometría vascular, bifurcación en Y,
 * curvatura del catéter y detección de contacto.
 *
 * Todas las dimensiones se expresan en metros.
 */

import {
    radians,
    degrees,
    clamp
} from "./physics.js";


// ======================================================
// 1. OPERACIONES VECTORIALES
// ======================================================

export function vector(x = 0, y = 0) {

    return { x, y };

}


export function add(a, b) {

    return {

        x: a.x + b.x,
        y: a.y + b.y

    };

}


export function subtract(a, b) {

    return {

        x: a.x - b.x,
        y: a.y - b.y

    };

}


export function multiply(v, scalar) {

    return {

        x: v.x * scalar,
        y: v.y * scalar

    };

}


export function dot(a, b) {

    return a.x * b.x + a.y * b.y;

}


export function magnitude(v) {

    return Math.hypot(v.x, v.y);

}


export function normalize(v) {

    const length = magnitude(v);

    if (length === 0) {

        return vector();

    }

    return multiply(v, 1 / length);

}


export function distance(a, b) {

    return magnitude(subtract(a, b));

}


// ======================================================
// 2. PARÁMETROS GEOMÉTRICOS
// ======================================================

export const GEOMETRY_DEFAULTS = Object.freeze({

    // Región local de observación

    inletLength: 0.065,

    outletLength: 0.065,

    branchLength: 0.055,

    // Posición inicial del catéter

    insertionDepth: 0.020,

    // Resolución de la curva

    catheterSegments: 150,

    // Resolución del conducto

    vesselSegments: 100,

    // Longitud visual de la microbobina

    microcoilLength: 0.005

});


// ======================================================
// 3. GENERACIÓN DE SEGMENTOS RECTOS
// ======================================================

export function linePoints(
    start,
    end,
    segments = 100
) {

    const points = [];

    for (let i = 0; i <= segments; i++) {

        const t = i / segments;

        points.push({

            x: start.x +
                t * (end.x - start.x),

            y: start.y +
                t * (end.y - start.y)

        });

    }

    return points;

}


// ======================================================
// 4. PHANTOM VASCULAR RECTO
// ======================================================

export function createStraightVessel(
    params,
    options = {}
) {

    const config = {

        ...GEOMETRY_DEFAULTS,
        ...options

    };

    const radius = params.vesselDiameter / 2;

    const start = vector(
        0,
        -config.inletLength
    );

    const end = vector(
        0,
        config.outletLength
    );

    return {

        type: "straight",

        radius,

        diameter: params.vesselDiameter,

        junction: vector(0, 0),

        segments: [

            {

                name: "straight",

                start,

                end,

                radius

            }

        ],

        centerlines: [

            linePoints(
                start,
                end,
                config.vesselSegments
            )

        ],

        bounds: {

            minX: -radius,

            maxX: radius,

            minY: start.y,

            maxY: end.y

        }

    };

}


// ======================================================
// 5. PHANTOM VASCULAR BIFURCADO
// ======================================================

export function createBifurcatedVessel(
    params,
    options = {}
) {

    const config = {

        ...GEOMETRY_DEFAULTS,
        ...options

    };

    const radius = params.vesselDiameter / 2;

    const angle = radians(params.branchAngle);

    const junction = vector(0, 0);

    const inlet = vector(
        0,
        -config.inletLength
    );

    const leftOutlet = vector(

        -config.branchLength *
            Math.sin(angle),

        config.branchLength *
            Math.cos(angle)

    );

    const rightOutlet = vector(

        config.branchLength *
            Math.sin(angle),

        config.branchLength *
            Math.cos(angle)

    );

    return {

        type: "bifurcation",

        radius,

        diameter: params.vesselDiameter,

        junction,

        branchAngle: params.branchAngle,

        segments: [

            {

                name: "inlet",

                start: inlet,

                end: junction,

                radius

            },

            {

                name: "left",

                start: junction,

                end: leftOutlet,

                radius

            },

            {

                name: "right",

                start: junction,

                end: rightOutlet,

                radius

            }

        ],

        centerlines: [

            linePoints(
                inlet,
                junction,
                config.vesselSegments
            ),

            linePoints(
                junction,
                leftOutlet,
                config.vesselSegments
            ),

            linePoints(
                junction,
                rightOutlet,
                config.vesselSegments
            )

        ],

        bounds: {

            minX: leftOutlet.x - radius,

            maxX: rightOutlet.x + radius,

            minY: inlet.y - radius,

            maxY: rightOutlet.y + radius

        }

    };

}


// ======================================================
// 6. SELECCIÓN DE GEOMETRÍA
// ======================================================

export function createVessel(
    params,
    options = {}
) {

    if (params.bifurcation) {

        return createBifurcatedVessel(
            params,
            options
        );

    }

    return createStraightVessel(
        params,
        options
    );

}


// ======================================================
// 7. PROYECCIÓN SOBRE UN SEGMENTO
// ======================================================

export function closestPointOnSegment(
    point,
    start,
    end
) {

    const ab = subtract(end, start);

    const ap = subtract(point, start);

    const denominator = dot(ab, ab);

    if (denominator === 0) {

        return {

            point: start,

            t: 0,

            distance: distance(point, start)

        };

    }

    const t = clamp(

        dot(ap, ab) / denominator,

        0,

        1

    );

    const closest = add(

        start,

        multiply(ab, t)

    );

    return {

        point: closest,

        t,

        distance: distance(point, closest)

    };

}


// ======================================================
// 8. DISTANCIA AL EJE VASCULAR
// ======================================================

export function nearestVesselSegment(
    point,
    vessel
) {

    let nearest = null;

    for (const segment of vessel.segments) {

        const projection =
            closestPointOnSegment(

                point,

                segment.start,

                segment.end

            );

        if (
            nearest === null ||
            projection.distance < nearest.distance
        ) {

            nearest = {

                ...projection,

                segment,

                name: segment.name

            };

        }

    }

    return nearest;

}


// ======================================================
// 9. ESPACIO LIBRE DENTRO DEL CONDUCTO
// ======================================================

export function wallClearance(
    point,
    vessel,
    catheterRadius = 0
) {

    const nearest =
        nearestVesselSegment(point, vessel);

    return (

        nearest.segment.radius -

        nearest.distance -

        catheterRadius

    );

}


export function isInsideVessel(
    point,
    vessel,
    catheterRadius = 0
) {

    return wallClearance(

        point,

        vessel,

        catheterRadius

    ) >= 0;

}


// ======================================================
// 10. POSICIÓN INICIAL DEL CATÉTER
// ======================================================

export function catheterBase(
    params,
    options = {}
) {

    const config = {

        ...GEOMETRY_DEFAULTS,

        ...options

    };

    return vector(

        0,

        -config.inletLength +
            config.insertionDepth

    );

}


// ======================================================
// 11. GEOMETRÍA DEL CATÉTER FLEXIBLE
// ======================================================

/**
 * Aproximación de curvatura constante.
 *
 * theta representa el ángulo de la punta
 * respecto al eje vertical inicial.
 *
 * theta > 0: deflexión hacia la derecha.
 * theta < 0: deflexión hacia la izquierda.
 */

export function catheterShape(
    theta,
    params,
    options = {}
) {

    const config = {

        ...GEOMETRY_DEFAULTS,

        ...options

    };

    const length = params.catheterLength;

    const base = catheterBase(
        params,
        config
    );

    const segments = Math.max(
        1,
        config.catheterSegments
    );

    const points = [];

    const curvature = theta / length;

    for (let i = 0; i <= segments; i++) {

        const s = length * i / segments;

        let x;

        let y;

        if (Math.abs(theta) < 1e-8) {

            x = base.x;

            y = base.y + s;

        } else {

            x = base.x +

                (
                    1 -
                    Math.cos(curvature * s)
                ) / curvature;

            y = base.y +

                Math.sin(curvature * s) /
                curvature;

        }

        points.push({

            x,

            y,

            s,

            angle: curvature * s

        });

    }

    return {

        points,

        base,

        tip: points[points.length - 1],

        theta,

        thetaDegrees: degrees(theta),

        curvature,

        length

    };

}


// ======================================================
// 12. GEOMETRÍA DE LA MICROBOBINA DISTAL
// ======================================================

export function microcoilShape(
    catheter,
    options = {}
) {

    const config = {

        ...GEOMETRY_DEFAULTS,

        ...options

    };

    const coilLength = Math.min(

        config.microcoilLength,

        catheter.length

    );

    const startLength =
        catheter.length - coilLength;

    const points = catheter.points.filter(

        point => point.s >= startLength

    );

    return {

        points,

        start: points[0],

        end: catheter.tip,

        length: coilLength,

        angle: catheter.theta

    };

}


// ======================================================
// 13. DETECCIÓN DE CONTACTO CON PAREDES
// ======================================================

export function detectWallContact(
    catheter,
    vessel,
    params
) {

    const catheterRadius =
        params.outerDiameter / 2;

    const contacts = [];

    let minimumClearance = Infinity;

    let maximumPenetration = 0;

    for (const point of catheter.points) {

        const nearest =
            nearestVesselSegment(
                point,
                vessel
            );

        const clearance =
            nearest.segment.radius -
            nearest.distance -
            catheterRadius;

        minimumClearance = Math.min(

            minimumClearance,

            clearance

        );

        if (clearance < 0) {

            const penetration = -clearance;

            const normal = normalize(

                subtract(
                    nearest.point,
                    point
                )

            );

            maximumPenetration = Math.max(

                maximumPenetration,

                penetration

            );

            contacts.push({

                point,

                normal,

                penetration,

                segment: nearest.name

            });

        }

    }

    return {

        hasContact: contacts.length > 0,

        contacts,

        contactCount: contacts.length,

        minimumClearance,

        maximumPenetration

    };

}


// ======================================================
// 14. IDENTIFICACIÓN DE LA RAMA VASCULAR
// ======================================================

export function identifyBranch(
    catheter,
    vessel,
    params
) {

    const tip = catheter.tip;

    const nearest =
        nearestVesselSegment(tip, vessel);

    const clearance = wallClearance(

        tip,

        vessel,

        params.outerDiameter / 2

    );

    if (clearance < 0) {

        return {

            branch: "outside",

            label: "Punta fuera del lumen",

            reached: false

        };

    }

    if (vessel.type === "straight") {

        return {

            branch: "straight",

            label: "Conducto recto",

            reached: false

        };

    }

    // No se declara ingreso a una rama
    // mientras la punta esté cerca de la unión.

    if (tip.y <= vessel.radius) {

        return {

            branch: "inlet",

            label: "Antes de la bifurcación",

            reached: false

        };

    }

    const candidates = vessel.segments

        .filter(segment =>
            segment.name === "left" ||
            segment.name === "right"
        )

        .filter(segment => {

            const projection =
                closestPointOnSegment(

                    tip,

                    segment.start,

                    segment.end

                );

            return projection.distance <=
                segment.radius -
                params.outerDiameter / 2;

        });

    if (candidates.length !== 1) {

        return {

            branch: "junction",

            label: "Región de bifurcación",

            reached: false

        };

    }

    if (nearest.name === "right") {

        return {

            branch: "right",

            label: "Punta en rama derecha",

            reached: true

        };

    }

    if (nearest.name === "left") {

        return {

            branch: "left",

            label: "Punta en rama izquierda",

            reached: true

        };

    }

    return {

        branch: "junction",

        label: "Región de bifurcación",

        reached: false

    };

}


// ======================================================
// 15. DIRECCIONES DEL CAMPO Y MOMENTO MAGNÉTICO
// ======================================================

export function magneticVectors(
    catheter,
    params
) {

    const fieldAngle =
        radians(params.fieldAngle);

    const momentAngle =
        catheter.theta;

    return {

        origin: catheter.tip,

        field: {

            x: Math.sin(fieldAngle),

            y: Math.cos(fieldAngle)

        },

        moment: {

            x: Math.sin(momentAngle),

            y: Math.cos(momentAngle)

        },

        relativeAngle:

            fieldAngle - momentAngle

    };

}


// ======================================================
// 16. DIRECCIÓN LOCAL DEL FLUJO
// ======================================================

export function flowDirection(
    point,
    vessel
) {

    const nearest =
        nearestVesselSegment(point, vessel);

    return normalize(

        subtract(

            nearest.segment.end,

            nearest.segment.start

        )

    );

}


// ======================================================
// 17. CONSTRUIR ESCENA COMPLETA
// ======================================================

export function buildGeometry(
    theta,
    params,
    options = {}
) {

    const vessel = createVessel(

        params,

        options

    );

    const catheter = catheterShape(

        theta,

        params,

        options

    );

    const microcoil = microcoilShape(

        catheter,

        options

    );

    const contact = detectWallContact(

        catheter,

        vessel,

        params

    );

    const navigation = identifyBranch(

        catheter,

        vessel,

        params

    );

    const vectors = magneticVectors(

        catheter,

        params

    );

    return {

        vessel,

        catheter,

        microcoil,

        contact,

        navigation,

        vectors

    };

}
