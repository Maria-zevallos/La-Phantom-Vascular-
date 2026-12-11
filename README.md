# La-Phantom-Vascular-
# -*- coding: utf-8 -*-
"""
SIMULACIÓN INTERACTIVA: NAVEGACIÓN ENDOVASCULAR GUIADA MAGNÉTICAMENTE
Bobinas de Helmholtz + catéter con microbobina en phantom vascular en "Y"
Modelo ideal  vs.  modelo realista (7 factores experimentales)

Requisitos:  numpy, scipy, matplotlib      ->  python simulacion_catetero_magnetico.py

NOTA DE CALIBRACIÓN (importante)
--------------------------------
Con los parámetros nominales (m ≈ 2,2e-4 A·m², B0 ≈ 1,04 mT/A, (EI)/L ≈ 2,4e-4 N·m/rad)
el torque magnético máximo (~6e-7 N·m a 2,5 A) es ~3 órdenes de magnitud menor que el
torque elástico necesario para curvar la sonda. Con esos números θ ≈ 0,001° y no habría
nada que ver. Por eso el script incluye un factor de calibración K_MAG que multiplica el
torque magnético y se ajusta automáticamente para que, en el modelo IDEAL, la corriente
crítica sea I_CAL_IDEAL (1,0 A). Todos los demás torques (rigidez, fricción, arrastre)
se calculan con valores físicos nominales, de modo que el DESPLAZAMIENTO de la corriente
crítica causado por los 7 factores es consistente. Pon K_MAG_MANUAL = 1.0 para ver el
resultado sin calibrar.
"""
import math
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.widgets import Slider, Button
from matplotlib.patches import Polygon
from scipy.integrate import solve_ivp

# ----------------------------------------------------------------------------
# FASE 1: PARÁMETROS Y CONSTANTES FÍSICAS
# ----------------------------------------------------------------------------
MU0 = 4e-7 * math.pi
N_HELM, R_HELM = 150, 0.13            # vueltas por bobina, radio [m]
R_HELM0, L_HELM = 8.16, 15e-3         # resistencia [Ω], autoinductancia [H]
ALPHA_CU = 0.00393                    # coef. térmico del cobre [1/°C]
N_M, R_M = 90, 1.0e-3                 # microbobina: vueltas, radio [m]
V_DC, R_S, R_MICRO = 12.0, 15.0, 0.32 # fuente, limitadora, resistencia microbobina
R_EXT, R_INT = 1.0e-3, 0.65e-3        # catéter 6 Fr [m]
L_CAT = 0.04                          # longitud libre en voladizo [m]
E_YOUNG = 1.5e7                       # [Pa]
GAMMA = math.radians(30.0)            # curvatura mecánica inicial (rama izquierda)
RHO_SAL, MU_SAL = 1005.0, 1.02e-3     # salina NaCl 0,9 %
G_ACC = 9.81
RHO_CU, RHO_CAT = 8960.0, 1100.0
R_ALAMBRE, L_ALAMBRE = 0.1e-3, 0.6    # 32 AWG: radio [m], longitud de alambre [m]
L_BOBINA = 5e-3                       # longitud axial de la microbobina [m]
D_EXT = 2 * R_EXT

IA = math.pi / 4 * (R_EXT**4 - R_INT**4)           # momento de inercia de área
K_NOM = E_YOUNG * IA / L_CAT                       # rigidez torsional nominal [N·m/rad]
B_CONST = (4 / 5) ** 1.5 * MU0 * N_HELM / R_HELM   # ≈ 1,037e-3 T/A
I_MICRO = V_DC / (R_S + R_MICRO)                   # ≈ 0,78 A
M_NOM = N_M * I_MICRO * math.pi * R_M**2           # ≈ 2,2e-4 A·m²

# Masa/inercia del extremo distal
M_CU = RHO_CU * math.pi * R_ALAMBRE**2 * L_ALAMBRE
V_PUNTA = math.pi * R_EXT**2 * L_BOBINA
M_CAT = RHO_CAT * math.pi * (R_EXT**2 - R_INT**2) * L_CAT
J_ADDED = RHO_SAL * math.pi * R_EXT**2 * L_CAT * L_CAT**2 / 3     # masa añadida
J_EFF = M_CAT * L_CAT**2 / 3 + M_CU * L_CAT**2 + J_ADDED          # [kg·m²]
N_PARED = max((M_CU - RHO_SAL * V_PUNTA) * G_ACC, 0.0)            # normal efectiva [N]

# Amortiguamiento: Stokes (fluido) + amortiguamiento viscoelástico del polímero.
# ZETA_VISCO es una SUPOSICIÓN del modelo (relación de amortiguamiento).
B_STOKES = 4 * math.pi * MU_SAL * L_CAT**3 / (3 * (math.log(L_CAT / R_EXT) - 0.5))
ZETA_VISCO = 2.0   # sobreamortiguado: respuesta sin vibraciones
B_VISCO = 2 * ZETA_VISCO * math.sqrt(K_NOM * J_EFF)
B_FLUIDO = B_STOKES + B_VISCO

EPS_FRIC = 0.02          # [rad/s] regularización de la fricción seca: tanh(ω/ε)
FRAC_CRUCE = 0.80        # el catéter "entra" a la rama derecha si θ >= FRAC_CRUCE·γ
THETA_C = FRAC_CRUCE * GAMMA
I_MAX, T_MAX = 2.5, 4.0
F_AC = 60.0
I_CAL_IDEAL = 1.0        # corriente crítica ideal objetivo para calibrar K_MAG [A]
K_MAG_MANUAL = None      # None = auto-calibración; 1.0 = sin calibrar

# Estado inicial / "valores reales" de laboratorio
REAL = dict(I=2.30, vf=0.15, eta_ais=0.85, k_rig=1.30, mu_k=0.25, dT=30.0, eta_geo=0.92)
IDEAL = dict(I=2.30, vf=0.0, eta_ais=1.0, k_rig=1.0, mu_k=0.0, dT=0.0, eta_geo=1.0)


# ----------------------------------------------------------------------------
# FASE 2: SUBRUTINAS ELECTROMAGNÉTICA, TÉRMICA Y MECÁNICA
# ----------------------------------------------------------------------------
def model_params(st, ideal=False):
    """Parámetros del modelo (ideal o realista) a partir del estado de sliders."""
    s = IDEAL if ideal else st
    vf = s["vf"]
    Re = max(RHO_SAL * vf * D_EXT / MU_SAL, 1.0)
    cd = 1.0 + 10.0 * Re ** (-2.0 / 3.0)           # cilindro, 1 < Re < 1e5
    R_hot = R_HELM0 * (1 + ALPHA_CU * s["dT"])      # Efecto Joule
    return dict(
        eta_geo=s["eta_geo"],
        m=s["eta_ais"] * M_NOM,                      # fugas iónicas
        k=s["k_rig"] * K_NOM,                        # rigidez compuesta
        tau_f=s["mu_k"] * N_PARED * L_CAT,           # fricción cinética de pared
        A_drag=0.5 * RHO_SAL * cd * vf**2 * D_EXT * L_CAT * (L_CAT / 2),
        I_scale=1.0 / (1 + ALPHA_CU * s["dT"]),      # V fijo: I_efectiva = I/(1+αΔT)
        tau_RL=L_HELM / R_hot,
        cd=cd,
    )


def _calibrar_kmag():
    if K_MAG_MANUAL is not None:
        return float(K_MAG_MANUAL)
    # En el modelo ideal: m·B0(I_cal)·sin(γ-θc)·K = k·θc
    return K_NOM * THETA_C / (M_NOM * B_CONST * I_CAL_IDEAL * math.sin(GAMMA - THETA_C))


K_MAG = _calibrar_kmag()


def theta_static(I_set, st, ideal=False):
    """FASE 3: equilibrio estático  f(θ)=K·m·B0·sin(γ-θ) - kθ - τ_fric - τ_drag(θ) = 0.
    Resuelto vectorialmente (primer cambio de signo sobre una malla fina de θ)."""
    p = model_params(st, ideal)
    I_set = np.atleast_1d(np.asarray(I_set, float))
    mag = K_MAG * p["m"] * p["eta_geo"] * B_CONST * I_set * p["I_scale"]
    th = np.linspace(0.0, GAMMA, 1501)
    base = -p["k"] * th - p["A_drag"] * np.abs(np.sin(GAMMA - th)) - p["tau_f"]
    Gm = mag[:, None] * np.sin(GAMMA - th)[None, :] + base[None, :]
    neg = Gm <= 0
    idx = np.argmax(neg, axis=1)
    out = np.zeros(len(I_set))
    ok = idx > 0
    i1 = idx[ok]
    g0 = Gm[ok, i1 - 1]
    g1 = Gm[ok, i1]
    frac = g0 / np.where(g0 - g1 == 0, 1e-30, g0 - g1)
    out[ok] = th[i1 - 1] + frac * (th[i1] - th[i1 - 1])
    return out


def critical_current(I_grid, th):
    tc = math.degrees(THETA_C)            # th en grados
    hit = np.where(th >= tc)[0]
    if hit.size == 0:
        return np.nan
    j = hit[0]
    if j == 0:
        return I_grid[0]
    f = (tc - th[j - 1]) / (th[j] - th[j - 1])
    return I_grid[j - 1] + f * (I_grid[j] - I_grid[j - 1])


# ----------------------------------------------------------------------------
# FASE 4: DINÁMICA TEMPORAL (EDO de 2º orden, fricción seca regularizada)
# ----------------------------------------------------------------------------
def simulate_dynamic(st, ideal=False, ac=False, n_pts=500):
    p = model_params(st, ideal)
    s = IDEAL if ideal else st
    I_set = st["I"]
    I_eff = I_set * p["I_scale"]
    k, m, tau_f, Ad = p["k"], p["m"], p["tau_f"], p["A_drag"]
    tau = p["tau_RL"]
    kwall = 100.0 * k                       # tope blando: θ >= 0 (pared izquierda)
    pref = K_MAG * m * p["eta_geo"] * B_CONST
    w_ac = 2 * math.pi * F_AC
    amp_ac = I_eff / math.sqrt(1 + (w_ac * tau) ** 2)    # el L atenúa la corriente AC
    ph_ac = math.atan(w_ac * tau)

    def rhs(t, y):
        th, w = y
        if ac:
            I = amp_ac * math.sin(w_ac * t - ph_ac)
        else:
            I = I_eff * (1.0 - math.exp(-t / tau))       # R-L: I(t)=Imax(1-e^{-t/τ})
        tmag = pref * I * math.sin(GAMMA - th)
        tdrag = Ad * abs(math.sin(GAMMA - th))
        tfric = tau_f * math.tanh(w / EPS_FRIC)
        twall = -kwall * th if th < 0 else 0.0
        return [w, (tmag + twall - B_FLUIDO * w - k * th - tfric - tdrag) / J_EFF]

    t_eval = np.linspace(0, T_MAX, 4000 if ac else n_pts)
    sol = solve_ivp(rhs, (0, T_MAX), [0.0, 0.0], method="LSODA", t_eval=t_eval,
                    rtol=1e-6, atol=1e-9, max_step=(1 / (F_AC * 25)) if ac else 0.02)
    return sol.t, np.degrees(np.maximum(sol.y[0], -0.01)), p


# ----------------------------------------------------------------------------
# GEOMETRÍA DEL PHANTOM EN "Y" (unidades de dibujo: cm)
# ----------------------------------------------------------------------------
W = 1.1                    # semiancho del tubo
T_BR = 5.2                 # longitud de las ramas
Y_CLAMP = -4.5             # base libre del catéter
c30, s30 = math.cos(GAMMA), math.sin(GAMMA)


def _phantom_geometry():
    dR = np.array([s30, c30])
    nR = np.array([-c30, s30])                       # normal izquierda de la rama derecha
    t0 = W * (1 - c30) / s30
    t1 = W * c30 / s30
    R_out_s = -W * nR + t0 * dR                      # = (W, y0)
    R_in_s = W * nR + t1 * dR                        # apex (0, y)
    R_out_e = -W * nR + T_BR * dR
    R_in_e = W * nR + T_BR * dR
    mir = lambda p: np.array([-p[0], p[1]])
    pts = [(-W, -5.6), (W, -5.6), tuple(R_out_s), tuple(R_out_e), tuple(R_in_e),
           tuple(R_in_s), tuple(mir(R_in_e)), tuple(mir(R_out_e)), tuple(mir(R_out_s))]
    walls = [
        [(-W, -5.6), tuple(mir(R_out_s)), tuple(mir(R_out_e))],
        [(W, -5.6), tuple(R_out_s), tuple(R_out_e)],
        [tuple(mir(R_in_e)), tuple(R_in_s), tuple(R_in_e)],
    ]
    return pts, walls


def catheter_shape(theta_rad, n=60):
    """Curva del catéter: ángulo local φ(s)=φ_punta·s/L (momento puntual en la punta)."""
    L_cm = L_CAT * 100
    phi_tip = -GAMMA + theta_rad
    s = np.linspace(0, L_cm, n)
    phi = phi_tip * s / L_cm
    ds = s[1] - s[0]
    x = np.concatenate([[0], np.cumsum(np.sin(phi[:-1]) * ds)])
    y = Y_CLAMP + np.concatenate([[0], np.cumsum(np.cos(phi[:-1]) * ds)])
    return x, y


# ----------------------------------------------------------------------------
# FASE 5: INTERFAZ GRÁFICA
# ----------------------------------------------------------------------------
def build_ui():
    st = dict(REAL)
    ac_state = {"on": False}
    I_grid = np.linspace(0, I_MAX, 251)

    fig = plt.figure(figsize=(18, 9.2))
    fig.suptitle("Navegación endovascular magnética: modelo ideal vs. modelo realista (7 factores)",
                 fontsize=14, fontweight="bold", y=0.985)
    ax1 = fig.add_axes([0.035, 0.43, 0.28, 0.47])
    ax2 = fig.add_axes([0.375, 0.40, 0.27, 0.50])
    ax3 = fig.add_axes([0.715, 0.40, 0.27, 0.50])

    # --- Panel 1: phantom
    pts, walls = _phantom_geometry()
    ax1.add_patch(Polygon(pts, closed=True, facecolor="#fbdcdc", edgecolor="none", zorder=0))
    for wl in walls:
        xs, ys = zip(*wl)
        ax1.plot(xs, ys, color="#444444", lw=2.5, zorder=1)
    ax1.set_xlim(-5.0, 5.0)
    ax1.set_ylim(-5.8, 6.2)
    ax1.set_aspect("equal")
    ax1.set_xticks([]); ax1.set_yticks([])
    ax1.set_title("Phantom vascular en «Y» (esquema en vivo)", fontsize=11)
    ax1.text(-3.9, 5.3, "Rama izq.\n(−30°)", ha="center", fontsize=9, color="#555")
    ax1.text(3.9, 5.3, "Rama der.\n(+30°)", ha="center", fontsize=9, color="#555")
    flow_x = np.array([0.8, 0.8, 0.8, -0.8, -0.8])
    flow_y = np.array([-5.1, -3.6, -2.1, -5.1, -3.9])
    quiv = ax1.quiver(flow_x, flow_y, np.zeros(5), np.ones(5) * 1e-6, angles="xy",
                      scale_units="xy", scale=1, color="#b03030", width=0.012, zorder=2)
    ax1.plot([0, 0], [-5.6, Y_CLAMP], color="#2c5aa0", lw=4, solid_capstyle="butt", zorder=3)
    cath_line, = ax1.plot([], [], color="#2c5aa0", lw=4, solid_capstyle="round", zorder=4)
    coil_line, = ax1.plot([], [], color="#e08a00", lw=7, solid_capstyle="round", zorder=5)
    badge = ax1.text(0, -5.55, "", ha="center", va="center", fontsize=11, fontweight="bold",
                     bbox=dict(boxstyle="round,pad=0.35", fc="white", ec="gray"), zorder=6)
    txt_state = ax1.text(0.5, -0.015, "", transform=ax1.transAxes, ha="center", va="top", fontsize=9, family="monospace")

    # --- Panel 2: deflexión estática
    ax2.set_xlim(0, I_MAX)
    ax2.set_ylim(-1, math.degrees(GAMMA) + 3)
    ax2.set_xlabel("Corriente en bobinas I [A]")
    ax2.set_ylabel("Deflexión estática θ [°]")
    ax2.set_title("Curva de deflexión estática θ(I)", fontsize=11)
    ax2.grid(alpha=0.3)
    th_ideal = np.degrees(theta_static(I_grid, st, ideal=True))
    ax2.plot(I_grid, th_ideal, "k--", lw=1.8, label="Ideal")
    line_real, = ax2.plot([], [], color="#d62728", lw=2.2, label="Realista")
    ax2.axhline(math.degrees(THETA_C), color="green", ls=":", lw=1.3)
    ax2.text(0.03, math.degrees(THETA_C) + 0.5, "umbral de cruce a rama derecha",
             color="green", fontsize=8)
    vl_ideal = ax2.axvline(0, color="k", ls="--", lw=0.9, alpha=0.6)
    vl_real = ax2.axvline(0, color="#d62728", ls="-", lw=0.9, alpha=0.6)
    dot, = ax2.plot([], [], "o", ms=10, mfc="gold", mec="k", zorder=5, label="Estado actual")
    ax2.legend(loc="upper left", fontsize=8, bbox_to_anchor=(0.0, 0.93))
    txt_icrit = ax2.text(0.97, 0.04, "", transform=ax2.transAxes, ha="right", va="bottom",
                         fontsize=9, bbox=dict(boxstyle="round", fc="#fffbe6", ec="gray"))

    # --- Panel 3: dinámica
    ax3.set_xlim(0, T_MAX)
    ax3.set_xlabel("Tiempo t [s]")
    ax3.set_ylabel("θ(t) [°]")
    ax3.set_title("Respuesta dinámica θ(t) (escalón de corriente)", fontsize=11)
    ax3.grid(alpha=0.3)
    ax3.axhline(math.degrees(THETA_C), color="green", ls=":", lw=1.3)
    dyn_ideal, = ax3.plot([], [], "k--", lw=1.5, label="Ideal")
    dyn_real, = ax3.plot([], [], color="#d62728", lw=2.2, label="Realista (DC)")
    dyn_ac, = ax3.plot([], [], color="#1f77b4", lw=0.8, label="Fuente AC 60 Hz")
    ax3.legend(loc="lower right", fontsize=8)
    txt_dyn = ax3.text(0.03, 0.97, "", transform=ax3.transAxes, ha="left", va="top", fontsize=9,
                       bbox=dict(boxstyle="round", fc="#f2f7ff", ec="gray"))

    # --- Sliders (dos columnas)
    specs = [
        ("I", "Corriente Helmholtz I [A]", 0.0, 2.5, "%.2f", 0.10, 0.285),
        ("vf", "Velocidad flujo v_f [m/s]", 0.0, 0.40, "%.2f", 0.10, 0.225),
        ("eta_ais", "Aislamiento η_ais", 0.50, 1.00, "%.2f", 0.10, 0.165),
        ("k_rig", "Rigidez extra k_rig", 1.0, 2.5, "%.2f", 0.55, 0.285),
        ("mu_k", "Fricción pared μ_k", 0.0, 0.5, "%.2f", 0.55, 0.225),
        ("dT", "Calentamiento ΔT [°C]", 0.0, 60.0, "%.0f", 0.55, 0.165),
    ]
    sliders = {}
    for key, lab, lo, hi, fmt, x0, y0 in specs:
        axs = fig.add_axes([x0, y0, 0.30, 0.025])
        sliders[key] = Slider(axs, lab, lo, hi, valinit=st[key], valfmt=fmt, color="#7fb3e6")
        sliders[key].label.set_fontsize(9)

    ax_b1 = fig.add_axes([0.10, 0.07, 0.20, 0.05])
    ax_b2 = fig.add_axes([0.33, 0.07, 0.20, 0.05])
    ax_b3 = fig.add_axes([0.56, 0.07, 0.20, 0.05])
    b_reset = Button(ax_b1, "Resetear a Valores Reales", color="#e8f0e8")
    b_ideal = Button(ax_b2, "Modo Ideal (Sin pérdidas)", color="#e8e8f5")
    b_ac = Button(ax_b3, "Simular modo AC 60 Hz: OFF", color="#f5e8e8")
    fig.text(0.5, 0.015,
             f"Calibración: torque magnético ×{K_MAG:,.0f} (ver cabecera del script). "
             f"η_geo = {REAL['eta_geo']:.2f} (fijo en modo real).",
             ha="center", fontsize=8, color="#666")

    # ------------------------------------------------------------------ update
    def update(_=None):
        for k in ("I", "vf", "eta_ais", "k_rig", "mu_k", "dT"):
            st[k] = float(sliders[k].val)
        p = model_params(st)

        # Panel 2
        th_real = np.degrees(theta_static(I_grid, st))
        line_real.set_data(I_grid, th_real)
        Ic_i = critical_current(I_grid, th_ideal)
        Ic_r = critical_current(I_grid, th_real)
        th_now = float(theta_static(st["I"], st)[0])
        dot.set_data([st["I"]], [math.degrees(th_now)])
        vl_ideal.set_xdata([Ic_i, Ic_i])
        if np.isnan(Ic_r):
            vl_real.set_xdata([np.nan, np.nan])
            txt_icrit.set_text(f"I_crit ideal = {Ic_i:.2f} A\nI_crit real  > {I_MAX:.1f} A\n"
                               f"(no alcanza la rama derecha)")
        else:
            vl_real.set_xdata([Ic_r, Ic_r])
            d = Ic_r - Ic_i
            txt_icrit.set_text(f"I_crit ideal = {Ic_i:.2f} A\nI_crit real  = {Ic_r:.2f} A\n"
                               f"Δ = {d:+.2f} A ({100 * d / Ic_i:+.0f} %)")

        # Panel 1
        x, y = catheter_shape(th_now)
        cath_line.set_data(x, y)
        nc = 8
        coil_line.set_data(x[-nc:], y[-nc:])
        entra = th_now >= THETA_C
        cath_line.set_color("#2e8b57" if entra else "#2c5aa0")
        badge.set_text("✔ ENTRA A LA RAMA DERECHA" if entra else "✘ SE QUEDA EN LA RAMA IZQUIERDA")
        badge.set_color("#1b7a3d" if entra else "#b02020")
        badge.get_bbox_patch().set_edgecolor("#1b7a3d" if entra else "#b02020")
        quiv.set_UVC(np.zeros(5), np.ones(5) * max(4.0 * st["vf"], 1e-6))
        I_eff = st["I"] * p["I_scale"]
        txt_state.set_text(f"θ = {math.degrees(th_now):5.1f}°   (γ = 30°)\n"
                           f"I_ef = {I_eff:4.2f} A   v_f = {st['vf']:.2f} m/s\n"
                           f"C_d = {p['cd']:.2f}   τ_RL = {1e3 * p['tau_RL']:.2f} ms")

        # Panel 3
        t, th_r, _ = simulate_dynamic(st, ideal=False)
        _, th_i, _ = simulate_dynamic(st, ideal=True)
        dyn_real.set_data(t, th_r)
        dyn_ideal.set_data(t, th_i)
        ytop = math.degrees(GAMMA) + 3
        if ac_state["on"]:
            ta, th_a, _ = simulate_dynamic(st, ideal=False, ac=True)
            dyn_ac.set_data(ta, th_a)
            dyn_ac.set_visible(True)
            lo = min(th_a.min(), -0.2)
            ax3.set_ylim(lo - 0.3, max(th_a.max(), th_r.max(), th_i.max()) + 0.5 if
                         max(th_a.max(), th_r.max(), th_i.max()) > 1 else 1.0)
            pp = th_a[len(th_a) // 2:].max() - th_a[len(th_a) // 2:].min()
            txt_dyn.set_text(f"AC 60 Hz: vibración pico-pico ≈ {pp:.2f}°\n"
                             f"(media ≈ 0°: no hay deflexión sostenida)")
        else:
            dyn_ac.set_visible(False)
            dyn_ac.set_data([], [])
            ax3.set_ylim(-1, ytop)
            tf = th_r[-1]
            if tf > 0.5:
                dev = np.abs(th_r - tf) > 0.05 * tf
                idx = np.where(dev)[0]
                t95 = t[min(idx[-1] + 1, len(t) - 1)] if idx.size else 0.0
                osc = th_r.max() > tf * 1.02
                txt_dyn.set_text(f"θ_final = {tf:.1f}°   t(95 %) ≈ {t95:.2f} s\n"
                                 f"τ_RL = {1e3 * p['tau_RL']:.2f} ms\n"
                                 f"{'con sobreimpulso' if osc else 'sin vibraciones'}")
            else:
                txt_dyn.set_text(f"θ_final ≈ {max(tf, 0):.1f}°  (fricción/arrastre vencen\n"
                                 f"al torque magnético)\nτ_RL = {1e3 * p['tau_RL']:.2f} ms")
        fig.canvas.draw_idle()

    def set_all(vals):
        for k, s in sliders.items():
            s.eventson = False
            s.set_val(vals[k])
            s.eventson = True
        st["eta_geo"] = vals["eta_geo"]
        update()

    def on_reset(_):
        keep_I = sliders["I"].val
        v = dict(REAL); v["I"] = keep_I
        set_all(v)

    def on_ideal(_):
        keep_I = sliders["I"].val
        v = dict(IDEAL); v["I"] = keep_I
        set_all(v)

    def on_ac(_):
        ac_state["on"] = not ac_state["on"]
        b_ac.label.set_text("Simular modo AC 60 Hz: " + ("ON" if ac_state["on"] else "OFF"))
        update()

    for s in sliders.values():
        s.on_changed(update)
    b_reset.on_clicked(on_reset)
    b_ideal.on_clicked(on_ideal)
    b_ac.on_clicked(on_ac)
    fig._keep = (sliders, b_reset, b_ideal, b_ac)   # evita que el recolector borre los widgets
    update()
    return fig


def main():
    print(f"B0 = {B_CONST * 1e3:.3f} mT/A | m = {M_NOM:.2e} A·m² | (EI)/L = {K_NOM:.2e} N·m/rad")
    print(f"J_eff = {J_EFF:.2e} kg·m² | N_pared = {N_PARED:.2e} N | K_MAG (calibración) = {K_MAG:.1f}")
    fig = build_ui()
    plt.show()


if __name__ == "__main__":
    main()
