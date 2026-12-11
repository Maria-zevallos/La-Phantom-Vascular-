/**
 * PHANTOM VASCULAR - UNMSM
 * Facultad de Ciencias Físicas
 * Electricidad y Magnetismo
 *
 * visualization.js
 *
 * Visualización científica mediante Canvas 2D.
 * Geometría vascular, catéter, bobinas,
 * flujo y vectores electromagnéticos.
 */

import {
    radians,
    degrees,
    clamp,
    currentAtTime,
    effectiveCurrent,
    helmholtzField,
    magneticMoment,
    magneticTorque
} from "./physics.js";

import {
    buildGeometry,
    GEOMETRY_DEFAULTS
} from "./geometry.js";


// ======================================================
// 1. CONFIGURACIÓN VISUAL
// ======================================================

export const VISUAL_CONFIG = Object.freeze({

    background: "#f8fafc",

    grid: "#e2e8f0",

    axis: "#94a3b8",

    vessel: "#f6d5df",

    vesselWall: "#ad6479",

    catheter: "#315e99",

    microcoil: "#d99a28",

    externalCoil: "#b77935",

    field: "#219c83",

    moment: "#9068c5",

    torque: "#d97706",

    fluid: "#c66b86",

    contact: "#dc2626",

    text: "#334155",

    particleCount: 55,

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
// 2. FUNCIONES AUXILIARES
// ======================================================

function randomBetween(min, max) {

    return min + Math.random() * (max - min);

}


function formatNumber(value, decimals = 3) {

    if (!Number.isFinite(value)) {

        return "—";

    }

    return value.toFixed(decimals);

}


// ======================================================
// 3. CLASE PRINCIPAL DE VISUALIZACIÓN
// ======================================================

export class PhantomVisualization {

    constructor(canvas, options = {}) {

        if (typeof canvas === "string") {

            canvas = document.getElementById(canvas);

        }

        if (!canvas) {

            throw new Error(
                "No se encontró el canvas del phantom."
            );

        }

        this.canvas = canvas;

        this.ctx = canvas.getContext("2d");

        this.config = {

            ...VISUAL_CONFIG,

            ...options

        };

        this.params = null;

        this.scene = null;

        this.geometryOptions = {

            ...GEOMETRY_DEFAULTS

        };

        this.theta = 0;

        this.current = 0;

        this.time = 0;

        this.zoom = 1;

        this.particles = [];

        this.animationFrame = null;

        this.playing = false;

        this.dynamicData = null;

        this.playbackTime = 0;

        this.playbackSpeed = 1;

        this.lastFrameTime = null;

        this.onFrame = null;

        this.width = 0;

        this.height = 0;

        this.scale = 1;

        this.originX = 0;

        this.originY = 0;

        this.resizeObserver = new ResizeObserver(

            () => this.resize()

        );

        this.resizeObserver.observe(this.canvas);

        this.resize();

    }


// ======================================================
// 4. AJUSTE RESPONSIVO
// ======================================================

    resize() {

        const rect =
            this.canvas.getBoundingClientRect();

        const dpr =
            window.devicePixelRatio || 1;

        this.width = Math.max(

            1,

            rect.width

        );

        this.height = Math.max(

            1,

            rect.height

        );

        this.canvas.width = Math.round(

            this.width * dpr

        );

        this.canvas.height = Math.round(

            this.height * dpr

        );

        this.ctx.setTransform(

            dpr, 0, 0, dpr, 0, 0

        );

        this.updateTransform();

        this.render();

    }


// ======================================================
// 5. SISTEMA DE COORDENADAS
// ======================================================

    updateTransform() {

        if (!this.scene) return;

        const bounds =
            this.scene.vessel.bounds;

        const minX = Math.min(

            bounds.minX,

            -0.065

        );

        const maxX = Math.max(

            bounds.maxX,

            0.065

        );

        const minY = bounds.minY - 0.008;

        const maxY = bounds.maxY + 0.012;

        const worldWidth = maxX - minX;

        const worldHeight = maxY - minY;

        const padding = 25;

        this.scale = Math.min(

            Math.max(
                1,
                this.width - 2 * padding
            ) / worldWidth,

            Math.max(
                1,
                this.height - 2 * padding
            ) / worldHeight

        ) * this.zoom;

        const centerX = (minX + maxX) / 2;

        const centerY = (minY + maxY) / 2;

        this.originX =

            this.width / 2 -

            centerX * this.scale;

        this.originY =

            this.height / 2 +

            centerY * this.scale;

    }


    worldToScreen(point) {

        return {

            x: this.originX +

                point.x * this.scale,

            y: this.originY -

                point.y * this.scale

        };

    }


// ======================================================
// 6. ACTUALIZACIÓN DE LA ESCENA
// ======================================================

    setScene(

        theta,

        params,

        geometryOptions = {},

        current = null

    ) {

        const previousType =
            this.scene?.vessel.type;

        const previousDiameter =
            this.scene?.vessel.diameter;

        this.theta = theta;

        this.params = { ...params };

        this.current = current === null

            ? effectiveCurrent(params)

            : current;

        this.geometryOptions = {

            ...GEOMETRY_DEFAULTS,

            ...geometryOptions

        };

        this.scene = buildGeometry(

            theta,

            this.params,

            this.geometryOptions

        );

        if (

            this.particles.length === 0 ||

            previousType !==
                this.scene.vessel.type ||

            previousDiameter !==
                this.scene.vessel.diameter

        ) {

            this.initializeParticles();

        }

        this.updateTransform();

        this.render();

    }


// ======================================================
// 7. CONFIGURACIÓN DE CAPAS
// ======================================================

    setOptions(options = {}) {

        this.config = {

            ...this.config,

            ...options

        };

        this.render();

    }


    setZoom(value) {

        this.zoom = clamp(value, 0.5, 3);

        this.updateTransform();

        this.render();

    }


    zoomIn() {

        this.setZoom(this.zoom * 1.15);

    }


    zoomOut() {

        this.setZoom(this.zoom / 1.15);

    }


    resetZoom() {

        this.setZoom(1);

    }


// ======================================================
// 8. FONDO Y CUADRÍCULA
// ======================================================

    drawBackground() {

        const ctx = this.ctx;

        ctx.fillStyle =
            this.config.background;

        ctx.fillRect(

            0,

            0,

            this.width,

            this.height

        );

    }


    drawGrid() {

        if (!this.config.showGrid) return;

        const ctx = this.ctx;

        const step = 0.01 * this.scale;

        if (step < 5) return;

        ctx.save();

        ctx.strokeStyle = this.config.grid;

        ctx.lineWidth = 0.7;

        ctx.beginPath();

        const startX =

            ((this.originX % step) + step) % step;

        const startY =

            ((this.originY % step) + step) % step;

        for (

            let x = startX;

            x < this.width;

            x += step

        ) {

            ctx.moveTo(x, 0);

            ctx.lineTo(x, this.height);

        }

        for (

            let y = startY;

            y < this.height;

            y += step

        ) {

            ctx.moveTo(0, y);

            ctx.lineTo(this.width, y);

        }

        ctx.stroke();

        ctx.restore();

    }


// ======================================================
// 9. FUNCIONES DE DIBUJO
// ======================================================

    drawLine(

        start,

        end,

        color,

        width = 1,

        dash = []

    ) {

        const ctx = this.ctx;

        const a = this.worldToScreen(start);

        const b = this.worldToScreen(end);

        ctx.save();

        ctx.strokeStyle = color;

        ctx.lineWidth = width;

        ctx.setLineDash(dash);

        ctx.beginPath();

        ctx.moveTo(a.x, a.y);

        ctx.lineTo(b.x, b.y);

        ctx.stroke();

        ctx.restore();

    }


    drawPolyline(points, color, width = 2) {

        if (!points || points.length < 2) {

            return;

        }

        const ctx = this.ctx;

        ctx.save();

        ctx.strokeStyle = color;

        ctx.lineWidth = width;

        ctx.lineCap = "round";

        ctx.lineJoin = "round";

        ctx.beginPath();

        points.forEach((point, index) => {

            const p =
                this.worldToScreen(point);

            if (index === 0) {

                ctx.moveTo(p.x, p.y);

            } else {

                ctx.lineTo(p.x, p.y);

            }

        });

        ctx.stroke();

        ctx.restore();

    }


    drawText(

        text,

        x,

        y,

        color = this.config.text,

        size = 12,

        align = "center"

    ) {

        const ctx = this.ctx;

        ctx.save();

        ctx.fillStyle = color;

        ctx.font =

            `${size}px Arial, sans-serif`;

        ctx.textAlign = align;

        ctx.textBaseline = "middle";

        ctx.fillText(text, x, y);

        ctx.restore();

    }


// ======================================================
// 10. DIBUJO DE FLECHAS
// ======================================================

    drawArrow(

        origin,

        direction,

        length,

        color,

        label = "",

        width = 2

    ) {

        const ctx = this.ctx;

        const start =
            this.worldToScreen(origin);

        const norm = Math.hypot(

            direction.x,

            direction.y

        );

        if (norm === 0 || length <= 0) return;

        const dx = direction.x / norm;

        const dy = -direction.y / norm;

        const end = {

            x: start.x + dx * length,

            y: start.y + dy * length

        };

        const angle = Math.atan2(

            end.y - start.y,

            end.x - start.x

        );

        const head = 8;

        ctx.save();

        ctx.strokeStyle = color;

        ctx.fillStyle = color;

        ctx.lineWidth = width;

        ctx.beginPath();

        ctx.moveTo(start.x, start.y);

        ctx.lineTo(end.x, end.y);

        ctx.stroke();

        ctx.beginPath();

        ctx.moveTo(end.x, end.y);

        ctx.lineTo(

            end.x -

                head * Math.cos(angle - Math.PI / 6),

            end.y -

                head * Math.sin(angle - Math.PI / 6)

        );

        ctx.lineTo(

            end.x -

                head * Math.cos(angle + Math.PI / 6),

            end.y -

                head * Math.sin(angle + Math.PI / 6)

        );

        ctx.closePath();

        ctx.fill();

        ctx.restore();

        if (label) {

            this.drawText(

                label,

                end.x + dx * 12,

                end.y + dy * 12,

                color,

                14

            );

        }

    }


// ======================================================
// 11. DIBUJO DEL PHANTOM VASCULAR
// ======================================================

    drawVessel() {

        if (!this.scene) return;

        const ctx = this.ctx;

        const vessel = this.scene.vessel;

        const width =

            vessel.diameter * this.scale;

        // Primera capa: contorno vascular.

        ctx.save();

        ctx.lineCap = "round";

        ctx.lineJoin = "round";

        ctx.strokeStyle =
            this.config.vesselWall;

        ctx.lineWidth = width + 3;

        for (const segment of vessel.segments) {

            const a =
                this.worldToScreen(segment.start);

            const b =
                this.worldToScreen(segment.end);

            ctx.beginPath();

            ctx.moveTo(a.x, a.y);

            ctx.lineTo(b.x, b.y);

            ctx.stroke();

        }

        // Segunda capa: lumen.

        ctx.strokeStyle = this.config.vessel;

        ctx.lineWidth = width;

        for (const segment of vessel.segments) {

            const a =
                this.worldToScreen(segment.start);

            const b =
                this.worldToScreen(segment.end);

            ctx.beginPath();

            ctx.moveTo(a.x, a.y);

            ctx.lineTo(b.x, b.y);

            ctx.stroke();

        }

        ctx.restore();

        // Etiquetas.

        if (vessel.type === "bifurcation") {

            const left = vessel.segments.find(

                s => s.name === "left"

            );

            const right = vessel.segments.find(

                s => s.name === "right"

            );

            const a =
                this.worldToScreen(left.end);

            const b =
                this.worldToScreen(right.end);

            this.drawText(

                `Izquierda −${vessel.branchAngle}°`,

                a.x,

                a.y - 15,

                this.config.text,

                11

            );

            this.drawText(

                `Derecha +${vessel.branchAngle}°`,

                b.x,

                b.y - 15,

                this.config.text,

                11

            );

        }

    }


// ======================================================
// 12. BOBINAS EXTERNAS DE HELMHOLTZ
// ======================================================

    drawCoils() {

        if (

            !this.scene ||

            !this.config.showCoils

        ) return;

        const ctx = this.ctx;

        const radius = this.params.coilRadius;

        const separation = radius;

        const center =
            this.scene.vessel.junction;

        const beta = radians(

            this.params.fieldAngle

        );

        const direction = {

            x: Math.sin(beta),

            y: Math.cos(beta)

        };

        const coil1 = {

            x: center.x -

                direction.x * separation / 2,

            y: center.y -

                direction.y * separation / 2

        };

        const coil2 = {

            x: center.x +

                direction.x * separation / 2,

            y: center.y +

                direction.y * separation / 2

        };

        const visualTurns = 7;

        const ellipseHeight =

            radius * this.scale;

        const ellipseWidth =

            ellipseHeight * 0.18;

        const rotation =

            Math.atan2(

                -direction.y,

                direction.x

            );

        ctx.save();

        ctx.strokeStyle =
            this.config.externalCoil;

        ctx.lineWidth = 1.6;

        ctx.globalAlpha = 0.72;

        for (const coil of [coil1, coil2]) {

            const p =
                this.worldToScreen(coil);

            for (

                let i = 0;

                i < visualTurns;

                i++

            ) {

                const offset =

                    (i - (visualTurns - 1) / 2) * 3;

                ctx.beginPath();

                ctx.ellipse(

                    p.x + direction.x * offset,

                    p.y - direction.y * offset,

                    ellipseWidth,

                    ellipseHeight,

                    rotation,

                    0,

                    2 * Math.PI

                );

                ctx.stroke();

            }

        }

        ctx.restore();

        const a = this.worldToScreen(coil1);

        const b = this.worldToScreen(coil2);

        this.drawText(

            "Bobina 1",

            a.x,

            a.y + ellipseHeight + 12,

            this.config.externalCoil,

            11

        );

        this.drawText(

            "Bobina 2",

            b.x,

            b.y + ellipseHeight + 12,

            this.config.externalCoil,

            11

        );

    }


// ======================================================
// 13. LÍNEAS DEL CAMPO MAGNÉTICO
// ======================================================

    drawFieldLines() {

        if (

            !this.config.showField ||

            Math.abs(this.current) < 1e-10

        ) return;

        const beta = radians(

            this.params.fieldAngle

        );

        const sign = Math.sign(this.current);

        const direction = {

            x: sign * Math.sin(beta),

            y: sign * Math.cos(beta)

        };

        const normal = {

            x: -direction.y,

            y: direction.x

        };

        const radius = this.params.coilRadius;

        const center =
            this.scene.vessel.junction;

        this.ctx.save();

        this.ctx.globalAlpha = 0.28;

        for (let i = -3; i <= 3; i++) {

            const offset = i * radius / 8;

            const start = {

                x: center.x +

                    normal.x * offset -

                    direction.x * radius / 2,

                y: center.y +

                    normal.y * offset -

                    direction.y * radius / 2

            };

            this.drawArrow(

                start,

                direction,

                radius * this.scale,

                this.config.field,

                "",

                1.2

            );

        }

        this.ctx.restore();

    }


// ======================================================
// 14. PARTÍCULAS DEL FLUIDO
// ======================================================

    initializeParticles() {

        if (!this.scene) return;

        this.particles = [];

        const segments =
            this.scene.vessel.segments;

        for (

            let i = 0;

            i < this.config.particleCount;

            i++

        ) {

            const segmentIndex =

                Math.floor(

                    Math.random() * segments.length

                );

            this.particles.push({

                segmentIndex,

                position: Math.random(),

                offset: randomBetween(-0.75, 0.75),

                radius: randomBetween(1.2, 2.3),

                opacity: randomBetween(0.35, 0.85)

            });

        }

    }


    updateParticles(dt) {

        if (

            !this.scene ||

            !this.config.showFlow

        ) return;

        const velocity = Math.max(

            0,

            this.params.flowVelocity

        );

        const segments =
            this.scene.vessel.segments;

        for (const particle of this.particles) {

            const segment =

                segments[particle.segmentIndex];

            const length = Math.hypot(

                segment.end.x - segment.start.x,

                segment.end.y - segment.start.y

            );

            // En ramas iguales, aproximamos
            // una división simétrica del caudal.

            const localVelocity =

                segment.name === "left" ||

                segment.name === "right"

                    ? velocity / 2

                    : velocity;

            particle.position +=

                localVelocity * dt / length;

            if (particle.position >= 1) {

                if (

                    segment.name === "inlet" &&

                    segments.length === 3

                ) {

                    particle.segmentIndex =

                        Math.random() < 0.5

                            ? 1

                            : 2;

                } else {

                    particle.segmentIndex = 0;

                }

                particle.position = 0;

            }

        }

    }


    drawParticles() {

        if (

            !this.config.showFlow ||

            !this.scene

        ) return;

        const ctx = this.ctx;

        const segments =
            this.scene.vessel.segments;

        ctx.save();

        ctx.fillStyle = this.config.fluid;

        for (const particle of this.particles) {

            const segment =

                segments[particle.segmentIndex];

            const dx =

                segment.end.x - segment.start.x;

            const dy =

                segment.end.y - segment.start.y;

            const length = Math.hypot(dx, dy);

            const normalX = -dy / length;

            const normalY = dx / length;

            const offset =

                particle.offset * segment.radius;

            const point = {

                x: segment.start.x +

                    dx * particle.position +

                    normalX * offset,

                y: segment.start.y +

                    dy * particle.position +

                    normalY * offset

            };

            const p = this.worldToScreen(point);

            ctx.globalAlpha = particle.opacity;

            ctx.beginPath();

            ctx.arc(

                p.x,

                p.y,

                particle.radius,

                0,

                Math.PI * 2

            );

            ctx.fill();

        }

        ctx.restore();

    }


// ======================================================
// 15. DIBUJO DEL CATÉTER FLEXIBLE
// ======================================================

    drawCatheter() {

        if (!this.scene) return;

        const catheter =
            this.scene.catheter;

        const vessel =
            this.scene.vessel;

        const width = Math.max(

            2.5,

            this.params.outerDiameter *

                this.scale

        );

        // Segmento introducido antes de la
        // región flexible del catéter.

        const inlet = vessel.segments[0].start;

        this.drawPolyline(

            [inlet, catheter.base],

            this.config.catheter,

            width

        );

        // Región flexible.

        this.drawPolyline(

            catheter.points,

            this.config.catheter,

            width

        );

        // Microbobina distal.

        this.drawPolyline(

            this.scene.microcoil.points,

            this.config.microcoil,

            width + 3

        );

        const tip =
            this.worldToScreen(catheter.tip);

        this.ctx.save();

        this.ctx.fillStyle =
            this.config.microcoil;

        this.ctx.beginPath();

        this.ctx.arc(

            tip.x,

            tip.y,

            (width + 3) / 2,

            0,

            Math.PI * 2

        );

        this.ctx.fill();

        this.ctx.restore();

    }


// ======================================================
// 16. VECTORES ELECTROMAGNÉTICOS
// ======================================================

    drawMagneticVectors() {

        if (!this.scene) return;

        const origin =
            this.scene.catheter.tip;

        const beta = radians(

            this.params.fieldAngle

        );

        const B =

            this.params.fieldEfficiency *

            helmholtzField(

                this.params.coilTurns,

                this.current,

                this.params.coilRadius

            );

        const m = magneticMoment(

            this.params.microTurns,

            this.params.microCurrent,

            this.params.microRadius

        );

        const tau = magneticTorque(

            m,

            B,

            beta,

            this.theta

        );

        const fieldSign = Math.sign(B);

        const momentSign = Math.sign(m);

        const fieldLength = clamp(

            Math.abs(B) * 1000 * 6,

            15,

            85

        );

        if (

            this.config.showField &&

            Math.abs(B) > 1e-12

        ) {

            this.drawArrow(

                origin,

                {

                    x: fieldSign * Math.sin(beta),

                    y: fieldSign * Math.cos(beta)

                },

                fieldLength,

                this.config.field,

                "B",

                2.6

            );

        }

        if (

            this.config.showMoment &&

            Math.abs(m) > 1e-12

        ) {

            this.drawArrow(

                origin,

                {

                    x: momentSign *

                        Math.sin(this.theta),

                    y: momentSign *

                        Math.cos(this.theta)

                },

                48,

                this.config.moment,

                "m",

                2.6

            );

        }

        if (

            this.config.showTorque &&

            Math.abs(tau) > 1e-12

        ) {

            this.drawTorqueArc(

                origin,

                tau

            );

        }

    }


// ======================================================
// 17. REPRESENTACIÓN DEL TORQUE
// ======================================================

    drawTorqueArc(origin, torque) {

        const ctx = this.ctx;

        const p = this.worldToScreen(origin);

        const radius = 25;

        const sign = Math.sign(torque);

        const start = -Math.PI / 2;

        const end = start +

            sign * Math.PI / 2;

        ctx.save();

        ctx.strokeStyle = this.config.torque;

        ctx.fillStyle = this.config.torque;

        ctx.lineWidth = 2;

        ctx.beginPath();

        ctx.arc(

            p.x,

            p.y,

            radius,

            start,

            end,

            sign < 0

        );

        ctx.stroke();

        const ex =

            p.x + radius * Math.cos(end);

        const ey =

            p.y + radius * Math.sin(end);

        const tangent =

            end + sign * Math.PI / 2;

        ctx.beginPath();

        ctx.moveTo(ex, ey);

        ctx.lineTo(

            ex - 7 * Math.cos(tangent - 0.45),

            ey - 7 * Math.sin(tangent - 0.45)

        );

        ctx.lineTo(

            ex - 7 * Math.cos(tangent + 0.45),

            ey - 7 * Math.sin(tangent + 0.45)

        );

        ctx.closePath();

        ctx.fill();

        ctx.restore();

        this.drawText(

            "τ",

            p.x + sign * 34,

            p.y - 28,

            this.config.torque,

            15

        );

    }


// ======================================================
// 18. DETECCIÓN VISUAL DE CONTACTOS
// ======================================================

    drawContacts() {

        if (

            !this.config.showContacts ||

            !this.scene.contact.hasContact

        ) return;

        const ctx = this.ctx;

        ctx.save();

        ctx.fillStyle = this.config.contact;

        for (

            let i = 0;

            i < this.scene.contact.contacts.length;

            i += 3

        ) {

            const contact =
                this.scene.contact.contacts[i];

            const p =
                this.worldToScreen(contact.point);

            ctx.beginPath();

            ctx.arc(

                p.x,

                p.y,

                3,

                0,

                Math.PI * 2

            );

            ctx.fill();

        }

        ctx.restore();

    }


// ======================================================
// 19. ESCALA FÍSICA
// ======================================================

    drawScale() {

        if (!this.config.showScale) return;

        const ctx = this.ctx;

        const length = 0.01 * this.scale;

        const x = 15;

        const y = this.height - 20;

        ctx.save();

        ctx.strokeStyle = this.config.text;

        ctx.lineWidth = 1.5;

        ctx.beginPath();

        ctx.moveTo(x, y);

        ctx.lineTo(x + length, y);

        ctx.moveTo(x, y - 4);

        ctx.lineTo(x, y + 4);

        ctx.moveTo(x + length, y - 4);

        ctx.lineTo(x + length, y + 4);

        ctx.stroke();

        ctx.restore();

        this.drawText(

            "1 cm",

            x + length / 2,

            y - 11,

            this.config.text,

            10

        );

    }


// ======================================================
// 20. INFORMACIÓN FÍSICA SOBRE LA ESCENA
// ======================================================

    drawInformation() {

        if (!this.scene) return;

        const B =

            this.params.fieldEfficiency *

            helmholtzField(

                this.params.coilTurns,

                this.current,

                this.params.coilRadius

            );

        const m = magneticMoment(

            this.params.microTurns,

            this.params.microCurrent,

            this.params.microRadius

        );

        const tau = magneticTorque(

            m,

            B,

            radians(this.params.fieldAngle),

            this.theta

        );

        const lines = [

            `θ = ${formatNumber(degrees(this.theta), 3)}°`,

            `B = ${formatNumber(B * 1000)} mT`,

            `I = ${formatNumber(this.current)} A`,

            `τ = ${formatNumber(tau * 1e6)} µN·m`

        ];

        lines.forEach((line, index) => {

            this.drawText(

                line,

                12,

                17 + index * 17,

                this.config.text,

                11,

                "left"

            );

        });

        const contact =
            this.scene.contact.hasContact;

        const status = contact

            ? "Contacto / penetración"

            : this.scene.navigation.label;

        this.drawText(

            status,

            this.width / 2,

            this.height - 8,

            contact

                ? this.config.contact

                : this.config.text,

            11

        );

    }


// ======================================================
// 21. RENDERIZADO COMPLETO
// ======================================================

    render() {

        this.drawBackground();

        this.drawGrid();

        if (!this.scene) return;

        this.drawCoils();

        this.drawVessel();

        this.drawFieldLines();

        this.drawParticles();

        this.drawCatheter();

        this.drawMagneticVectors();

        this.drawContacts();

        this.drawScale();

        this.drawInformation();

    }


// ======================================================
// 22. CARGAR RESULTADOS DINÁMICOS
// ======================================================

    loadSimulation(

        data,

        params,

        geometryOptions = {}

    ) {

        this.pause();

        this.dynamicData = data;

        this.params = { ...params };

        this.geometryOptions = {

            ...GEOMETRY_DEFAULTS,

            ...geometryOptions

        };

        this.playbackTime = 0;

        this.lastFrameTime = null;

        this.seek(0);

    }


// ======================================================
// 23. INTERPOLACIÓN TEMPORAL
// ======================================================

    interpolateState(time) {

        const data = this.dynamicData;

        if (!data) return null;

        const times = data.time;

        const last = times.length - 1;

        const t = clamp(

            time,

            times[0],

            times[last]

        );

        let low = 0;

        let high = last;

        while (high - low > 1) {

            const middle =

                Math.floor((low + high) / 2);

            if (times[middle] <= t) {

                low = middle;

            } else {

                high = middle;

            }

        }

        const interval =

            times[high] - times[low];

        const fraction = interval > 0

            ? (t - times[low]) / interval

            : 0;

        const theta = data.theta[low] +

            fraction *

            (data.theta[high] - data.theta[low]);

        // La corriente se evalúa directamente
        // para evitar errores de interpolación AC.

        const current = currentAtTime(

            t,

            data.params

        );

        return {

            time: t,

            theta,

            current

        };

    }


// ======================================================
// 24. CONTROL DE TIEMPO
// ======================================================

    seek(time) {

        const state =
            this.interpolateState(time);

        if (!state) return;

        this.playbackTime = state.time;

        this.time = state.time;

        this.setScene(

            state.theta,

            this.params,

            this.geometryOptions,

            state.current

        );

        if (typeof this.onFrame === "function") {

            this.onFrame(state);

        }

    }


    setPlaybackSpeed(speed) {

        this.playbackSpeed = clamp(

            speed,

            0.1,

            4

        );

    }


// ======================================================
// 25. REPRODUCCIÓN DE LA SIMULACIÓN
// ======================================================

    play() {

        if (

            this.playing ||

            !this.dynamicData

        ) return;

        const duration =

            this.dynamicData.time[

                this.dynamicData.time.length - 1

            ];

        if (this.playbackTime >= duration) {

            this.seek(0);

        }

        this.playing = true;

        this.lastFrameTime = null;

        const animate = timestamp => {

            if (!this.playing) return;

            if (this.lastFrameTime === null) {

                this.lastFrameTime = timestamp;

            }

            const dt = Math.min(

                (timestamp - this.lastFrameTime) /

                    1000,

                0.05

            );

            this.lastFrameTime = timestamp;

            const nextTime =

                this.playbackTime +

                dt * this.playbackSpeed;

            this.updateParticles(

                dt * this.playbackSpeed

            );

            if (nextTime >= duration) {

                this.seek(duration);

                this.pause();

                return;

            }

            this.seek(nextTime);

            this.animationFrame =

                requestAnimationFrame(animate);

        };

        this.animationFrame =

            requestAnimationFrame(animate);

    }


// ======================================================
// 26. PAUSAR Y REINICIAR
// ======================================================

    pause() {

        this.playing = false;

        if (this.animationFrame !== null) {

            cancelAnimationFrame(

                this.animationFrame

            );

        }

        this.animationFrame = null;

        this.lastFrameTime = null;

    }


    reset() {

        this.pause();

        this.playbackTime = 0;

        this.initializeParticles();

        if (this.dynamicData) {

            this.seek(0);

        } else {

            this.render();

        }

    }


// ======================================================
// 27. EXPORTAR IMAGEN PNG
// ======================================================

    exportPNG(

        filename = "phantom_vascular.png"

    ) {

        this.render();

        const link =

            document.createElement("a");

        link.download = filename;

        link.href =

            this.canvas.toDataURL("image/png");

        link.click();

    }


// ======================================================
// 28. LIBERAR RECURSOS
// ======================================================

    destroy() {

        this.pause();

        this.resizeObserver.disconnect();

    }

}


// ======================================================
// 29. FUNCIÓN DE INICIALIZACIÓN
// ======================================================

export function createVisualization(

    canvas,

    options = {}

) {

    return new PhantomVisualization(

        canvas,

        options

    );

}
