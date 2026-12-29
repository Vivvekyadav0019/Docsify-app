/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client"
import { useEffect, useMemo, useRef } from "react"
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from "react"

/*
 * DustCarousel — a looping strip of cards that dissolve into drifting dust as
 * they leave the middle and gather back as they return. Each card crumbles from
 * its outer edge in, grain by grain, and the grains fan out on the way.
 *
 * Built after a screen recording (vid27.mp4: 728 × 754, 30 fps, six sample
 * dashboard cards on a light grey stage).
 *
 * Measured off the frames (d = a card's offset from the middle, in cards):
 * - A card's centre sits at 468·d world px and its scale is
 *   1 − 0.339·|d|^1.45. Twelve flat frames fit that curve.
 * - A noisy front sweeps from the outer edge in, standing at about 0.95 of the
 *   card at d = 0.1, 0.48 at 0.38 and 0 at one card out.
 * - What it passes becomes round dots of about 2 px that keep the card's own
 *   colour, dense and dark at the front and paler further out.
 *
 * Deviations, for a component:
 * - Nothing photographic ships in the file. The six sample cards are painted
 *   on a 2D canvas from a few measured colour fields and vector marks.
 * - Vertical wheel moves the strip without blocking the page, so the component
 *   cannot trap a visitor's scroll. Horizontal wheel moves it alone.
 * - It draws no text of its own, only the cards, so it sits under any page's
 *   copy.
 *
 * How it is built:
 * - One WebGL2 canvas filling the frame. Cards live in one texture array.
 * - Each card is one masked quad plus GL_POINTS placed from gl_VertexID. A card
 *   cell and the dot it becomes share one threshold on one grid, so the card
 *   breaks into exactly the dots that leave it.
 * - Settled scenes draw nothing, off-screen ones never run. While moving,
 *   frames are locked to whole vsyncs near 60 fps and motion is stepped at a
 *   fixed 120 Hz. Resolution steps down on its own if frames run late.
 */

// ---------------------------------------------------------------- reference

const REF_W = 728
const REF_H = 754
const REF_ASPECT = REF_W / REF_H

const CARD_W = 296
const CARD_H = 372

/** Bulge-grade magnification on a 2× buffer needs about 980 px across. */
const TEX_W = 1024
const TEX_H = 1280
/** Reads a slightly sharper mip, so small type on the cards stays crisp. */
const LOD_BIAS = "-0.5"
const TILT_CAM = 1400
const NOISE_SIZE = 256

/** Dots across and down one card. */
const DUST_X = 156
const DUST_Y = 196
const DUST_COUNT = DUST_X * DUST_Y

const DRAG_OMEGA = 34
const SNAP_OMEGA = 9.5
const STEP = 1 / 120

/** The cards' type. The component draws no text of its own. */
const CARD_FONT = '"Inter", -apple-system, "Helvetica Neue", Arial, sans-serif'

/** The arrow keys work, so a keyboard user needs to see the focus. */
const FOCUS_RING = "[data-carousel-root]:focus-visible{outline:2px solid #1B1B1D!important;outline-offset:-2px}"

// ------------------------------------------------------------------ defaults

export interface CarouselPlacement {
    x?: number
    y?: number
    angle?: number
    tilt?: number
}

const DEFAULT_PLACEMENT = { x: 0, y: 0, angle: 0, tilt: 0 }

const DEFAULT_DUST = { size: 2.3, density: 5, reach: 5, fan: 5 }

const DEFAULT_ADVANCED = {
    pitch: 468,
    depthPower: 1.45,
    speckle: 0.2,
    fadeOut: 1.35,
}

type Advanced = Partial<typeof DEFAULT_ADVANCED>

export interface CardImage {
    image?: unknown
    offsetY?: number
}

export interface DustCarouselProps {
    /** Pictures for the cards. Empty shows the six sample cards. */
    images?: Array<CardImage | string>
    background?: string
    spacing?: number
    cardWidth?: number
    cardHeight?: number
    radius?: number
    placement?: CarouselPlacement
    sideDepth?: number
    /** How soon a card breaks up as it leaves the middle. */
    dissolve?: number
    /** How torn the dissolving edge is. 0 is a straight wipe. */
    ragged?: number
    dust?: Partial<typeof DEFAULT_DUST>
    /** Moves to the next card on its own after each Delay. */
    autoplay?: boolean
    /** Seconds a card rests in the middle before autoplay moves on. */
    delay?: number
    dragSensitivity?: number
    scrollSensitivity?: number
    advanced?: Advanced
    style?: CSSProperties
}

// -------------------------------------------------------------------- images

function imageOf(item: CardImage | string | null | undefined): string {
    if (!item) return ""
    if (typeof item === "string") return item
    const inner = (item as CardImage).image ?? item
    if (typeof inner === "string") return inner
    const src = (inner as { src?: unknown }).src
    return typeof src === "string" ? src : ""
}

function offsetOf(item: CardImage | string | null | undefined): number {
    if (!item || typeof item === "string") return 0
    const v = (item as CardImage).offsetY
    return typeof v === "number" ? v : 0
}

// ------------------------------------------------------------- sample cards

type Blob = readonly [number, number, number, number, number, number, number, number]

interface SampleCard {
    base: readonly [number, number, number]
    blobs: readonly Blob[]
    lines: readonly [string, string]
    foot: string
    value: string
    unit: string
    /** x of the numeral's left, baseline, size, in card px. */
    num: readonly [number, number, number]
    /** x, baseline and size of the unit. */
    tail: readonly [number, number, number]
    numTop: string
    numBottom: string
    /** Tracking of the numeral. */
    track: string
    /** Soft copy under the numeral: colour, drop, clip bottom, composite. */
    ghost: readonly [string, number, number, GlobalCompositeOperation]
    badge?: string
    mark: "solar" | "surf" | "coffee" | "heart" | "deep" | "night"
}

// Colour fields: least-squares Gaussians over the card's own pixels with the
// text masked out (under 4.4/255 rms on every card). Fields, not pictures.
const SAMPLES: readonly SampleCard[] = [
    {
        base: [244, 139, 65],
        blobs: [
            [264, 330, 73, 84, 255, 147, 184, 0.87],
            [307, 94, 65, 91, 249, 56, 53, 0.91],
            [25, 94, 185, 67, 255, 228, 74, 1],
            [135, 220, 64, 65, 0, 194, 12, 0.47],
            [-46, 124, 87, 159, 248, 0, 48, 0.62],
            [3, 371, 125, 53, 248, 104, 75, 1],
        ],
        lines: ["Solar output", "Rooftop array"],
        foot: "Peak today at 13:10",
        value: "6.4",
        unit: "kW",
        num: [72, 215, 92],
        tail: [199, 170, 25],
        numTop: "#FFFFFF",
        numBottom: "#FFF3D8",
        track: "-0.07em",
        ghost: ["rgba(26, 116, 16, 0.55)", 36, 250, "source-over"],
        mark: "solar",
    },
    {
        base: [21, 116, 94],
        blobs: [
            [259, 321, 55, 43, 153, 213, 197, 0.88],
            [232, 103, 57, 58, 55, 255, 204, 1],
            [-80, 153, 216, 78, 9, 0, 7, 0.84],
            [79, 34, 43, 277, 0, 13, 20, 0.47],
            [10, -18, 26, 201, 1, 50, 46, 0.62],
            [95, 297, 67, 70, 5, 137, 103, 1],
        ],
        lines: ["Surf report", "North beach"],
        foot: "Period 14 s · Low tide 16:05",
        value: "2.8",
        unit: "m",
        num: [80, 215, 92],
        tail: [204, 170, 25],
        numTop: "#F2FFFA",
        numBottom: "#44DDAE",
        track: "-0.065em",
        ghost: ["rgba(80, 220, 170, 0.34)", 48, 262, "source-over"],
        badge: "Offshore",
        mark: "surf",
    },
    {
        base: [60, 41, 64],
        blobs: [
            [58, 313, 74, 61, 255, 147, 38, 1],
            [272, 120, 31, 48, 110, 80, 255, 1],
            [45, 242, 46, 52, 255, 150, 57, 0.81],
            [279, 343, 46, 36, 248, 72, 143, 0.49],
            [145, 102, 162, 126, 0, 3, 34, 0.75],
            [248, 54, 77, 52, 100, 72, 255, 0.71],
        ],
        lines: ["Coffee roast", "Batch 27"],
        foot: "First crack in 3:40",
        value: "212",
        unit: "°C",
        num: [71, 226, 86],
        tail: [201, 189, 25],
        numTop: "#FFE9C6",
        numBottom: "#F58A3E",
        track: "-0.04em",
        ghost: ["rgba(240, 150, 70, 0.3)", 44, 262, "source-over"],
        mark: "coffee",
    },
    {
        base: [176, 33, 50],
        blobs: [
            [200, 215, 66, 57, 0, 19, 6, 0.74],
            [58, 198, 56, 115, 238, 67, 31, 1],
            [249, 33, 66, 212, 255, 40, 116, 1],
            [36, 370, 105, 71, 62, 0, 40, 0.67],
            [126, 255, 32, 54, 37, 0, 34, 0.35],
            [233, -23, 175, 85, 98, 17, 34, 0.91],
        ],
        lines: ["Heart rate", "Morning run"],
        foot: "Zone 4 · 38 min",
        value: "142",
        unit: "bpm",
        num: [68, 226, 90],
        tail: [211, 195, 23],
        numTop: "#FFFFFF",
        numBottom: "#FFB0C4",
        track: "-0.04em",
        ghost: ["rgba(60, 0, 20, 0.28)", 40, 258, "source-over"],
        mark: "heart",
    },
    {
        base: [6, 14, 44],
        blobs: [
            [249, 128, 51, 205, 23, 70, 138, 0.82],
            [176, 263, 125, 42, 19, 85, 197, 1],
            [264, 346, 62, 54, 212, 255, 253, 1],
            [123, 339, 81, 42, 12, 88, 249, 0.76],
            [248, -59, 37, 256, 2, 0, 60, 0.42],
            [226, 189, 44, 55, 12, 71, 220, 0.73],
        ],
        lines: ["Deep focus", "This week"],
        foot: "Best day, Thursday",
        value: "18.5",
        unit: "h",
        num: [64, 202, 86],
        tail: [214, 166, 25],
        numTop: "#A4F0FF",
        numBottom: "#2FA6FF",
        track: "-0.04em",
        ghost: ["rgba(70, 170, 255, 0.3)", 48, 245, "source-over"],
        badge: "+12%",
        mark: "deep",
    },
    {
        base: [118, 51, 187],
        blobs: [
            [197, 192, 120, 44, 0, 0, 0, 0.99],
            [85, 174, 36, 59, 73, 43, 49, 0.46],
            [86, 153, 66, 300, 26, 0, 73, 0.64],
            [233, 188, 72, 155, 155, 67, 255, 0.78],
            [-20, 141, 39, 201, 33, 5, 76, 0.57],
            [230, 289, 68, 69, 249, 212, 202, 0.33],
        ],
        lines: ["Night sky", "Moon phase"],
        foot: "Waxing gibbous · Rises 18:42",
        value: "84",
        unit: "%",
        num: [104, 291, 52],
        tail: [170, 268, 17],
        numTop: "#F4DCFF",
        numBottom: "#C25CF2",
        track: "-0.04em",
        ghost: ["rgba(214, 120, 255, 0.34)", 30, 322, "source-over"],
        mark: "night",
    },
]

const GAUSS_STOPS = [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.8, 3.2]

function fillBlob(ctx: CanvasRenderingContext2D, b: Blob): void {
    const [cx, cy, sx, sy, r, g, b2, a] = b
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sx, sy)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 3.2)
    for (const t of GAUSS_STOPS) {
        const al = t >= 3.2 ? 0 : a * Math.exp(-0.5 * t * t)
        grad.addColorStop(t / 3.2, `rgba(${r},${g},${b2},${al.toFixed(4)})`)
    }
    ctx.fillStyle = grad
    ctx.fillRect(-3.2, -3.2, 6.4, 6.4)
    ctx.restore()
}

function setSpacing(ctx: CanvasRenderingContext2D, value: string): void {
    const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
    if ("letterSpacing" in c) c.letterSpacing = value
}

/** Draws text's blurred shadow only, so nothing depends on `ctx.filter`. */
function softText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    colour: string,
    blur: number,
    pxScale: number
): void {
    const FAR = 4000
    ctx.save()
    ctx.shadowColor = colour
    ctx.shadowBlur = blur * pxScale
    ctx.shadowOffsetX = FAR * pxScale
    ctx.fillStyle = "#000"
    ctx.fillText(text, x - FAR, y)
    ctx.restore()
}

function roundBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
    const r = Math.min(radius, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
}

function smoothPath(ctx: CanvasRenderingContext2D, xs: number[], ys: number[]): void {
    ctx.moveTo(xs[0], ys[0])
    for (let i = 1; i < xs.length - 1; i++) {
        const mx = (xs[i] + xs[i + 1]) / 2
        const my = (ys[i] + ys[i + 1]) / 2
        ctx.quadraticCurveTo(xs[i], ys[i], mx, my)
    }
    ctx.lineTo(xs[xs.length - 1], ys[ys.length - 1])
}

function drawMark(
    ctx: CanvasRenderingContext2D,
    card: SampleCard,
    w: number,
    h: number,
    family: string
): void {
    const ox = (w - CARD_W) / 2
    const oy = (h - CARD_H) / 2
    ctx.save()
    ctx.translate(ox, oy)
    if (card.mark === "solar") {
        const count = 24
        for (let i = 0; i < count; i++) {
            const x = 28 + i * (240 / (count - 1)) - 1.7
            const t = (i - 12.2) / 5.4
            const tall = 2 + 45 * Math.exp(-0.5 * t * t) * (i > 3 && i < 21 ? 1 : 0.05)
            const peak = i === 13
            ctx.fillStyle = peak ? "rgba(255,255,255,0.98)" : "rgba(255,246,226,0.5)"
            const top = 295 - tall
            roundBox(ctx, x, top, peak ? 4.6 : 4.2, tall, 2)
            ctx.fill()
        }
        ctx.font = `400 9.5px ${family}`
        ctx.fillStyle = "rgba(255,246,235,0.62)"
        ctx.textAlign = "left"
        ctx.fillText("06", 28, 311)
        ctx.textAlign = "center"
        ctx.fillText("12", 147, 311)
        ctx.textAlign = "right"
        ctx.fillText("18", 268, 311)
        ctx.textAlign = "left"
    } else if (card.mark === "surf") {
        const rows: Array<[number, number, number, number]> = [
            [0, 0.88, 10, 0],
            [13, 0.46, 7.5, 0.045],
            [26, 0.2, 4.6, 0.09],
        ]
        for (const [drop, alpha, amp, lag] of rows) {
            const xs: number[] = []
            const ys: number[] = []
            for (let i = 0; i <= 60; i++) {
                const t = i / 60
                xs.push(20 + t * 256)
                const th = 17.75 * (t - 0.168 - lag) + Math.PI / 2
                ys.push(260 + drop - amp * Math.sin(th + 0.55 * Math.sin(th)) + (t < 0.08 ? 7 * (1 - t / 0.08) : 0))
            }
            ctx.beginPath()
            smoothPath(ctx, xs, ys)
            ctx.strokeStyle = `rgba(214,255,240,${alpha})`
            ctx.lineWidth = 1.05
            ctx.stroke()
        }
    } else if (card.mark === "coffee") {
        const count = 24
        for (let i = 0; i < count; i++) {
            const x = 28 + i * (240 / (count - 1)) - 3.4
            const lit = i < 15
            const t = i / 14
            ctx.fillStyle = lit ? `rgba(${242 + 8 * t},${150 - 40 * t},${90 - 30 * t},${0.55 + 0.42 * t})` : "rgba(255,255,255,0.11)"
            roundBox(ctx, x, 257.6, 7.2, 3.6, 1.2)
            ctx.fill()
        }
        ctx.font = `400 9.5px ${family}`
        ctx.textAlign = "left"
        ctx.fillStyle = "rgba(255,255,255,0.42)"
        ctx.fillText("Drying", 27, 277)
        ctx.textAlign = "center"
        ctx.fillStyle = "rgba(255,255,255,0.82)"
        ctx.fillText("Maillard", 148, 277)
        ctx.textAlign = "right"
        ctx.fillStyle = "rgba(255,255,255,0.42)"
        ctx.fillText("Develop", 269, 277)
        ctx.textAlign = "left"
    } else if (card.mark === "heart") {
        ctx.fillStyle = "#FFFFFF"
        ctx.save()
        ctx.shadowColor = "rgba(255,255,255,0.9)"
        ctx.shadowBlur = 8
        ctx.beginPath()
        ctx.arc(24, 83.6, 2.9, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        ctx.font = `400 10.5px ${family}`
        ctx.fillStyle = "rgba(255,255,255,0.72)"
        ctx.fillText("Live", 32, 87.4)
        const pts: Array<[number, number]> = [[20, 269]]
        const beats = [42, 104, 169, 232]
        for (const b of beats) {
            pts.push(
                [b - 2, 269],
                [b + 1, 264],
                [b + 4, 269],
                [b + 7, 269],
                [b + 11, 244],
                [b + 15, 277],
                [b + 18, 269],
                [b + 25, 269],
                [b + 28, 259],
                [b + 32, 269]
            )
        }
        pts.push([276, 269])
        const grad = ctx.createLinearGradient(20, 0, 276, 0)
        grad.addColorStop(0, "rgba(255,226,232,0)")
        grad.addColorStop(0.18, "rgba(255,226,232,0.55)")
        grad.addColorStop(1, "rgba(255,240,244,0.96)")
        ctx.strokeStyle = grad
        ctx.lineWidth = 1.35
        ctx.lineJoin = "round"
        ctx.beginPath()
        ctx.moveTo(pts[0][0], pts[0][1])
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
        ctx.stroke()
    } else if (card.mark === "deep") {
        const tall = [30, 42, 35, 52, 45, 24, 21]
        const days = ["M", "T", "W", "T", "F", "S", "S"]
        for (let i = 0; i < 7; i++) {
            const x = 32 + i * 37
            const top = 296 - tall[i]
            const lit = i === 3
            const grad = ctx.createLinearGradient(0, top, 0, 296)
            grad.addColorStop(0, lit ? "rgba(150,226,255,0.98)" : "rgba(120,190,255,0.52)")
            grad.addColorStop(1, lit ? "rgba(40,140,255,0.9)" : "rgba(50,120,235,0.32)")
            ctx.save()
            if (lit) {
                ctx.shadowColor = "rgba(60,170,255,0.9)"
                ctx.shadowBlur = 16
            }
            ctx.fillStyle = grad
            roundBox(ctx, x, top, 16.5, tall[i], 4.5)
            ctx.fill()
            ctx.restore()
            ctx.font = `${lit ? 600 : 400} 9.5px ${family}`
            ctx.textAlign = "center"
            ctx.fillStyle = lit ? "rgba(255,255,255,0.86)" : "rgba(255,255,255,0.42)"
            ctx.fillText(days[i], x + 8.2, 312)
        }
        ctx.textAlign = "left"
    } else if (card.mark === "night") {
        const cx = 155
        const cy = 176
        const r = 48.5
        ctx.save()
        const halo = ctx.createRadialGradient(cx - 8, cy, r * 0.8, cx - 8, cy, r * 1.32)
        halo.addColorStop(0, "rgba(255,226,255,0.3)")
        halo.addColorStop(1, "rgba(255,226,255,0)")
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.arc(cx - 8, cy, r * 1.34, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = "rgba(44,10,104,0.74)"
        ctx.beginPath()
        ctx.arc(cx - 8, cy, r, 0, Math.PI * 2)
        ctx.fill()
        const moon = ctx.createRadialGradient(cx - 14, cy - 18, 4, cx, cy, r * 1.04)
        moon.addColorStop(0, "#F9E7FF")
        moon.addColorStop(0.55, "#EFD2FF")
        moon.addColorStop(1, "#BE92F2")
        ctx.fillStyle = moon
        ctx.beginPath()
        ctx.ellipse(cx + 2, cy, r * 0.87, r * 1.02, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        const stars: Array<[number, number, number]> = [
            [172, 90, 0.5],
            [228, 120, 0.6],
            [262, 127, 0.7],
            [34, 110, 0.5],
            [254, 141, 0.5],
            [214, 146, 0.45],
            [36, 128, 0.4],
            [184, 236, 0.5],
            [262, 289, 0.45],
            [50, 304, 0.4],
            [78, 258, 0.4],
        ]
        ctx.fillStyle = "rgba(255,232,255,0.55)"
        for (const [x, y, s] of stars) {
            ctx.beginPath()
            ctx.arc(x, y, s, 0, Math.PI * 2)
            ctx.fill()
        }
    }
    ctx.restore()
}

/** Paints one sample card into a canvas of TEX_W × TEX_H, shown at w × h px. */
function paintSample(
    ctx: CanvasRenderingContext2D,
    card: SampleCard,
    w: number,
    h: number,
    family: string
): void {
    const sx = TEX_W / w
    const sy = TEX_H / h
    const ox = (w - CARD_W) / 2
    const oy = (h - CARD_H) / 2
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = "source-over"
    ctx.fillStyle = `rgb(${card.base[0]},${card.base[1]},${card.base[2]})`
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    ctx.setTransform(sx, 0, 0, sy, 0, 0)

    ctx.save()
    ctx.scale(w / CARD_W, h / CARD_H)
    for (const blob of card.blobs) fillBlob(ctx, blob)
    ctx.restore()

    ctx.textBaseline = "alphabetic"
    ctx.textAlign = "left"
    const [nx, ny, ns] = card.num
    const numFont = `500 ${ns}px ${family}`

    // The soft copy under the numeral, cut off by the chart's box as in the
    // recording.
    const [ghostColour, drop, clipBottom, ghostOp] = card.ghost
    ctx.save()
    ctx.translate(ox, oy)
    ctx.beginPath()
    ctx.rect(0, 0, CARD_W, clipBottom)
    ctx.clip()
    ctx.globalCompositeOperation = ghostOp
    ctx.font = numFont
    setSpacing(ctx, card.track)
    softText(ctx, card.value, nx, ny + drop, ghostColour, 26, Math.min(sx, sy))
    softText(ctx, card.value, nx, ny + drop, ghostColour, 26, Math.min(sx, sy))
    ctx.restore()

    drawMark(ctx, card, w, h, family)

    ctx.save()
    ctx.translate(ox, oy)
    ctx.font = numFont
    setSpacing(ctx, card.track)
    const top = ny - ns * 0.74
    const grad = ctx.createLinearGradient(0, top, 0, ny)
    grad.addColorStop(0, card.numTop)
    grad.addColorStop(1, card.numBottom)
    ctx.fillStyle = grad
    ctx.fillText(card.value, nx, ny)
    const [tx, ty, ts] = card.tail
    ctx.font = `500 ${ts}px ${family}`
    setSpacing(ctx, "-0.01em")
    ctx.fillStyle = card.numTop
    ctx.fillText(card.unit, tx, ty)
    ctx.restore()

    // Copy hugs the card's corners, so it stays put when the card is resized.
    ctx.font = `400 12.7px ${family}`
    setSpacing(ctx, "-0.022em")
    ctx.fillStyle = "rgba(255,255,255,0.94)"
    ctx.fillText(card.lines[0], 21, 44)
    ctx.fillText(card.lines[1], 21, 60)
    ctx.fillText(card.foot, 21, h - 26.6)

    if (card.badge) {
        ctx.font = `400 8.7px ${family}`
        const textW = ctx.measureText(card.badge).width
        const bw = textW + 13
        const bx = w - 21 - bw
        ctx.fillStyle = "rgba(255,255,255,0.11)"
        roundBox(ctx, bx, 33.4, bw, 16.4, 8.2)
        ctx.fill()
        ctx.fillStyle = "rgba(255,255,255,0.8)"
        ctx.fillText(card.badge, bx + 6.5, 44.6)
    }
    setSpacing(ctx, "0px")
    ctx.setTransform(1, 0, 0, 1, 0, 0)
}

// -------------------------------------------------------------------- shaders

const VS_HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uView;
uniform vec2 uCentre;
uniform vec4 uPlace;
uniform vec2 uShift;
// Placement: Angle and Tilt about the strip's centre, offsets last, so a moved
// strip spins in place. Tilt is a true lean, not a squash.
vec4 toClip(vec2 p) {
    vec2 q = vec2(uPlace.x * p.x - uPlace.y * p.y, uPlace.y * p.x + uPlace.x * p.y);
    float w = 1.0 - q.y * uPlace.z / ${TILT_CAM.toFixed(1)};
    q.y *= uPlace.w;
    vec2 o = uCentre + uShift;
    return vec4(2.0 * (q.x + o.x * w) / uView.x - w, w - 2.0 * (q.y + o.y * w) / uView.y, 0.0, w);
}
`

const FS_HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform float uLayer;
uniform vec4 uCrop;
uniform vec2 uSize;
uniform float uRadius;
uniform float uAlpha;
out vec4 outColor;
float rrect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec2 cropUv(vec2 uv) { return uCrop.xy + uv * uCrop.zw; }
// Analytic edge of the rounded card, so no MSAA is needed. The mesh stops at
// the card's outline, so no fragment exists outside it: the fade has to sit
// wholly inside, from 0 on the outline to 1 a pixel in. Centred on the outline
// it starts at 0.5, every slanted edge turns into hard steps and reads dashed.
float cardCover(vec2 uv) {
    float d = rrect((uv - 0.5) * uSize, uSize * 0.5, uRadius);
    float w = max(length(vec2(dFdx(d), dFdy(d))), 1e-4);
    return clamp(-d / w, 0.0, 1.0);
}
`

const CLOUD = `
uniform sampler2D uNoise;
float vnoise(vec2 c) {
    vec2 i = floor(c), f = c - i;
    f = f * f * (3.0 - 2.0 * f);
    return textureLod(uNoise, (i + f + 0.5) / ${NOISE_SIZE.toFixed(1)}, 0.0).r;
}
// Two octaves of soft value noise in card px: the dissolve's islands.
float cloud(vec2 p) {
    return 0.62 * vnoise(p * 0.028) + 0.38 * vnoise(p * 0.071 + 19.0);
}
`

const DUST_BODY_VS = VS_HEAD + `
in vec2 aP;
uniform vec2 uSize;
uniform vec4 uFlat;
out vec2 vUv;
void main() {
    vUv = aP + 0.5;
    gl_Position = toClip(aP * uSize * uFlat.y + vec2(uFlat.x, 0.0));
}
`

const DUST_BODY_FS = FS_HEAD + CLOUD + `
in vec2 vUv;
uniform vec4 uFront;
void main() {
    float cover = cardCover(vUv);
    if (cover <= 0.0) discard;
    float q = uFront.x > 0.0 ? vUv.x : 1.0 - vUv.x;
    float gone = q + uFront.z * (cloud(vUv * uSize + uLayer * 41.0) - 0.5) - uFront.y;
    // Cell by cell, on the dots' own grid, so the card breaks up into exactly
    // the dots that leave it: the front is speckled, never a clean cut.
    ivec2 cell = ivec2(vUv * vec2(${DUST_X}.0, ${DUST_Y}.0));
    int id = cell.y * ${DUST_X} + cell.x;
    float speck = texelFetch(uNoise, ivec2(id & 255, (id >> 8) & 255), 0).g;
    if (gone + uFront.w * (speck - 0.5) > 0.0) discard;
    vec3 col = texture(uTex, vec3(cropUv(vUv), uLayer), ${LOD_BIAS}).rgb;
    float a = cover * uAlpha;
    outColor = vec4(col * a, a);
}
`

const DUST_VS = VS_HEAD + `
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform float uLayer;
uniform vec4 uCrop;
uniform vec2 uSize;
uniform vec4 uFlat;
uniform vec4 uFront;
uniform vec4 uDust;
uniform float uThin;
uniform float uDust2;
uniform float uAlpha;
out vec3 vCol;
out float vA;
` + CLOUD + `
void main() {
    int id = gl_VertexID;
    int ix = id % ${DUST_X};
    int iy = id / ${DUST_X};
    vec4 r = texelFetch(uNoise, ivec2(id & 255, (id >> 8) & 255), 0);
    vec2 uv = (vec2(ix, iy) + 0.25 + 0.5 * r.xy) / vec2(${DUST_X}.0, ${DUST_Y}.0);
    float q = uFront.x > 0.0 ? uv.x : 1.0 - uv.x;
    float gone = q + uFront.z * (cloud(uv * uSize + uLayer * 41.0) - 0.5) - uFront.y;
    gone += uFront.w * (r.g - 0.5);
    // Still part of the solid card, or thinned out with distance: off-screen
    // and at no fragment cost.
    if (gone < 0.0 || r.b < gone * uThin || r.a > uDust.w) {
        gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
        gl_PointSize = 0.0;
        vCol = vec3(0.0);
        vA = 0.0;
        return;
    }
    float g = max(gone, 0.0);
    float side = uFront.x > 0.0 ? 1.0 : -1.0;
    vec2 s = (uv - 0.5) * uSize;
    float fan = (uv.y - 0.5) * g * uDust.y + (r.g - 0.5) * g * 0.42;
    vec2 p = s + vec2(side * g * uDust.x * (0.6 + 0.8 * r.r), fan * uSize.y);
    gl_Position = toClip(p * uFlat.y + vec2(uFlat.x, 0.0));
    gl_PointSize = uDust.z;
    vCol = textureLod(uTex, vec3(uCrop.xy + uv * uCrop.zw, uLayer), 1.0).rgb;
    float away = 1.0 - smoothstep(0.3, uDust2, g);
    vA = mix(0.96, 0.34 + 0.56 * r.a, smoothstep(0.0, 0.38, g)) * away * uAlpha;
}
`

const DUST_FS = `#version 300 es
precision highp float;
in vec3 vCol;
in float vA;
out vec4 outColor;
void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = vA * clamp((0.5 - length(c)) * 3.2, 0.0, 1.0);
    if (a <= 0.003) discard;
    outColor = vec4(vCol * a, a);
}
`

// ------------------------------------------------------------------ GL setup

type Uniforms = Record<string, WebGLUniformLocation | null>

interface Prog {
    id: WebGLProgram
    loc: Uniforms
    last: Record<string, Float64Array>
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const s = gl.createShader(type)
    if (!s) return null
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return s
}

function makeProgram(
    gl: WebGL2RenderingContext,
    vs: string,
    fs: string,
    defines: string,
    attribs: string[]
): Prog | null {
    const inject = (src: string) => src.replace("precision highp float;", `precision highp float;\n${defines}`)
    const v = compile(gl, gl.VERTEX_SHADER, inject(vs))
    const f = compile(gl, gl.FRAGMENT_SHADER, inject(fs))
    const id = gl.createProgram()
    if (!v || !f || !id) return null
    gl.attachShader(id, v)
    gl.attachShader(id, f)
    attribs.forEach((a, i) => gl.bindAttribLocation(id, i, a))
    gl.linkProgram(id)
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
        if (typeof console !== "undefined") {
            console.warn("DustCarousel:", gl.getProgramInfoLog(id), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f))
        }
        return null
    }
    gl.deleteShader(v)
    gl.deleteShader(f)
    return { id, loc: {}, last: {} }
}

function slot(gl: WebGL2RenderingContext, p: Prog, name: string): Float64Array {
    let s = p.last[name]
    if (!s) {
        p.loc[name] = gl.getUniformLocation(p.id, name)
        s = p.last[name] = new Float64Array(4).fill(NaN)
    }
    return s
}

function set1(gl: WebGL2RenderingContext, p: Prog, name: string, a: number): void {
    const s = slot(gl, p, name)
    if (s[0] === a) return
    s[0] = a
    gl.uniform1f(p.loc[name], a)
}

function set2(gl: WebGL2RenderingContext, p: Prog, name: string, a: number, b: number): void {
    const s = slot(gl, p, name)
    if (s[0] === a && s[1] === b) return
    s[0] = a
    s[1] = b
    gl.uniform2f(p.loc[name], a, b)
}

function set4(gl: WebGL2RenderingContext, p: Prog, name: string, a: number, b: number, c: number, d: number): void {
    const s = slot(gl, p, name)
    if (s[0] === a && s[1] === b && s[2] === c && s[3] === d) return
    s[0] = a
    s[1] = b
    s[2] = c
    s[3] = d
    gl.uniform4f(p.loc[name], a, b, c, d)
}

function seti(gl: WebGL2RenderingContext, p: Prog, name: string, a: number): void {
    const s = slot(gl, p, name)
    if (s[0] === a) return
    s[0] = a
    gl.uniform1i(p.loc[name], a)
}

function parseColour(input: string): [number, number, number, number] {
    if (typeof document === "undefined") return [0.94, 0.94, 0.94, 1]
    const c = document.createElement("canvas").getContext("2d")
    if (!c) return [0.94, 0.94, 0.94, 1]
    c.fillStyle = "#000"
    c.fillStyle = input
    c.fillRect(0, 0, 1, 1)
    const d = c.getImageData(0, 0, 1, 1).data
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255]
}

const FONT_SHEET = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap"

/** Loads the sheet once, then resolves when the face is ready (or 1.5 s on). */
function whenFontReady(): Promise<void> {
    if (typeof document === "undefined" || !document.fonts) return Promise.resolve()
    const sheet = () =>
        new Promise<void>((resolve) => {
            let link = document.querySelector<HTMLLinkElement>(`link[href="${FONT_SHEET}"]`)
            if (link && (link as HTMLLinkElement & { dataset: DOMStringMap }).dataset.ready) return resolve()
            if (!link) {
                link = document.createElement("link")
                link.rel = "stylesheet"
                link.href = FONT_SHEET
                document.head.appendChild(link)
            }
            const held = link
            const done = () => {
                held.dataset.ready = "1"
                resolve()
            }
            held.addEventListener("load", done, { once: true })
            held.addEventListener("error", () => resolve(), { once: true })
        })
    const load = async () => {
        await sheet()
        await Promise.all([document.fonts.load("500 90px Inter"), document.fonts.load("400 12px Inter")])
    }
    const timeout = new Promise<void>((r) => window.setTimeout(r, 1500))
    return Promise.race([load().catch(() => undefined), timeout]).then(() => undefined)
}

function mulberry(seed: number): () => number {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function clamp01(v: number): number {
    return v < 0 ? 0 : v > 1 ? 1 : v
}

/** A card's scale by distance. Past one card it keeps falling, gently. */
function flatScale(a: number, depth: number, power: number): number {
    return a <= 1 ? 1 - depth * Math.pow(a, power) : 1 - depth - 0.1 * (a - 1)
}

/**
 * The running sum of flatScale from the middle out to `a` cards. A card's
 * centre at cardWidth × this puts each card's edge against its neighbour's at
 * any scroll position, so Spacing 0 leaves no gap.
 */
function flatReach(a: number, depth: number, power: number): number {
    if (a <= 1) return a - (depth * Math.pow(a, power + 1)) / (power + 1)
    const one = 1 - depth / (power + 1)
    const t = a - 1
    return one + (1 - depth) * t - 0.05 * t * t
}

/**
 * Side Depth to the fall in scale at one card out. 5 is the measured 0.339. It
 * stops at 0.5: any further and cards two steps out slide behind the middle one.
 */
function sideFall(v: number): number {
    return v <= 5 ? 0.339 * (v / 5) : 0.339 + 0.161 * ((v - 5) / 5)
}

// ---------------------------------------------------------------- component

function resolveFx(
    sideDepth: number,
    dissolve: number,
    ragged: number,
    dust: Partial<typeof DEFAULT_DUST> | undefined,
    advanced: Advanced | undefined
) {
    const d = { ...DEFAULT_DUST, ...dust }
    const adv = { ...DEFAULT_ADVANCED, ...advanced }
    return {
        depth: sideFall(sideDepth),
        depthPower: adv.depthPower,
        pitch: adv.pitch,
        dissolve: dissolve / 5,
        ragged: 0.55 * (ragged / 5),
        size: d.size,
        keep: Math.min(1, d.density / 5),
        // Past the reference every grain is already in play, so more density
        // means fewer of them fading out on the way, and those that stay stronger.
        thin: d.density > 5 ? Math.pow(5 / d.density, 2.4) : 1,
        strength: 1 + 0.5 * Math.max(0, d.density - 5) / 5,
        reach: 260 * (d.reach / 5),
        fan: 0.62 * (d.fan / 5),
        speckle: adv.speckle,
        fadeOut: Math.max(adv.fadeOut, 0.4),
    }
}

type Fx = ReturnType<typeof resolveFx>

interface LiveProps {
    cards: number
    spacing: number
    cardWidth: number
    cardHeight: number
    radius: number
    placement: Required<CarouselPlacement>
    dragSensitivity: number
    scrollSensitivity: number
    autoplay: boolean
    delay: number
    offsets: number[]
    bg: [number, number, number, number]
    fx: Fx
}

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 728
 * @framerIntrinsicHeight 754
 */
export default function DustCarousel({
    images = [{"image":{"alt":"","src":"https://images.unsplash.com/photo-1554412302-79e9cd05a284?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1629740936456-4b990c27e503?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1654795009098-acf2f6b00a63?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1795792453735-4f5eda246e30?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1723209947222-2cc44594b4f4?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1771926011316-c5742367b634?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1566124919118-ada9c6afbddf?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1611938766054-6b4f25b06f2e?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1630952588466-0ee49cfa63be?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0},{"image":{"alt":"","src":"https://images.unsplash.com/photo-1576110670516-e2274f628f21?w=900&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D"},"offsetY":0}],
    background = "#000000",
    spacing = 1.1,
    cardWidth = 400,
    cardHeight = 500,
    radius = 10,
    placement,
    sideDepth = 5,
    dissolve = 5,
    ragged = 5,
    dust,
    autoplay = true,
    delay = 2,
    dragSensitivity = 5,
    scrollSensitivity = 5,
    advanced,
    style,
}: DustCarouselProps) {
    const rootRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const wakeRef = useRef<() => void>(() => undefined)

    const place = { ...DEFAULT_PLACEMENT, ...placement }
    const urls = images.map(imageOf).filter(Boolean)
    const offsets = images.filter((i) => imageOf(i)).map(offsetOf)
    const urlKey = urls.join("\n")
    const count = urls.length || SAMPLES.length
    const bg = useMemo(() => parseColour(background), [background])
    const fx = resolveFx(sideDepth, dissolve, ragged, dust, advanced)

    const live = useRef<LiveProps | null>(null)
    const next: LiveProps = {
        cards: count,
        spacing,
        cardWidth,
        cardHeight,
        radius,
        placement: place,
        dragSensitivity,
        scrollSensitivity,
        autoplay,
        delay,
        offsets,
        bg,
        fx,
    }
    live.current = next

    // Framer re-renders on every panel tick; only a real change wakes the loop.
    const liveKey = JSON.stringify([count, spacing, cardWidth, cardHeight, radius, place, offsets, bg, fx])
    useEffect(() => wakeRef.current(), [liveKey])

    const paintRef = useRef<{ urlKey: string; w: number; h: number } | null>(null)
    paintRef.current = { urlKey, w: cardWidth, h: cardHeight }
    const repaintRef = useRef<() => void>(() => undefined)
    useEffect(() => repaintRef.current(), [urlKey, cardWidth, cardHeight])

    useEffect(() => {
        const canvasEl = canvasRef.current
        const rootEl = rootRef.current
        if (!canvasEl || !rootEl) return
        const canvas: HTMLCanvasElement = canvasEl
        const root: HTMLDivElement = rootEl

        const glOrNull = canvas.getContext("webgl2", {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            powerPreference: "low-power",
            preserveDrawingBuffer: false,
        })
        if (!glOrNull) return // Fail soft: the Background still shows.
        const gl = glOrNull

        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")
        const stillMotion = () => !!reduced?.matches

        // --------------------------------------------- scene state, kept across
        // a context loss
        let pos = 0
        let vel = 0
        let target = 0
        let dragging = false
        let dragStartX = 0
        let dragStartY = 0
        let dragStartPos = 0
        let dragNowX = 0
        let dragNowY = 0
        let dragScale = 1
        let downAt = 0
        // Autoplay waits Delay from whichever came last: the strip coming to
        // rest, or the visitor touching it.
        let restedAt = performance.now()
        let lastInput = 0
        let lastWheel = 0
        let wheelActive = false
        let visible = true
        let hidden = document.hidden
        let viewW = 1
        let viewH = 1
        let cssK = 1
        let cssW = 1
        let cssH = 1
        let shown = 1
        let pendingSize = true
        let lost = false

        // ------------------------------------------------------------ GL objects
        let tex: WebGLTexture | null = null
        let progs: Record<string, Prog | null> = {}
        let noise: WebGLTexture | null = null
        let quadVao: WebGLVertexArrayObject | null = null
        let dustVao: WebGLVertexArrayObject | null = null

        const layerReady: boolean[] = []
        const imageAspect: number[] = []

        const scratch = document.createElement("canvas")
        scratch.width = TEX_W
        scratch.height = TEX_H
        const scratchCtx = scratch.getContext("2d", { willReadFrequently: true })

        function buildGL(): boolean {
            gl.disable(gl.DEPTH_TEST)
            gl.disable(gl.CULL_FACE)
            gl.enable(gl.BLEND)
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)

            progs = {
                dustBody: makeProgram(gl, DUST_BODY_VS, DUST_BODY_FS, "", ["aP"]),
                dust: makeProgram(gl, DUST_VS, DUST_FS, "", []),
            }
            if (Object.values(progs).some((p) => !p)) return false

            quadVao = gl.createVertexArray()
            gl.bindVertexArray(quadVao)
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW)
            gl.enableVertexAttribArray(0)
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

            dustVao = gl.createVertexArray()

            // Noise is seeded, not Math.random, so every render matches.
            noise = gl.createTexture()
            gl.bindTexture(gl.TEXTURE_2D, noise)
            const rnd = mulberry(4242)
            const px = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4)
            for (let i = 0; i < px.length; i++) px[i] = Math.floor(rnd() * 256)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)

            gl.bindVertexArray(null)
            allocateCards()
            return true
        }

        let layers = 0
        function allocateCards(): void {
            const want = Math.max(1, live.current?.cards ?? SAMPLES.length)
            if (tex) gl.deleteTexture(tex)
            tex = gl.createTexture()
            layers = want
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)
            const levels = Math.floor(Math.log2(Math.max(TEX_W, TEX_H))) + 1
            gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, TEX_W, TEX_H, want)
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            const aniso = gl.getExtension("EXT_texture_filter_anisotropic")
            if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
            layerReady.length = 0
            for (let i = 0; i < want; i++) layerReady.push(false)
        }

        function upload(source: TexImageSource, layer: number, width: number, height: number): void {
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, width, height, 1, gl.RGBA, gl.UNSIGNED_BYTE, source)
            gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
            layerReady[layer] = true
        }

        // One card per frame, so filling the array never stalls an animation.
        let paintQueue: number[] = []
        let paintedKey = ""
        let fontReady = false
        const imageCache = new Map<string, HTMLImageElement>()

        function queueAll(): void {
            const cur = paintRef.current
            const props = live.current
            if (!cur || !props) return
            const n = cur.urlKey ? cur.urlKey.split("\n").length : SAMPLES.length
            if (n !== layers) allocateCards()
            paintedKey = `${cur.urlKey}|${cur.w}|${cur.h}`
            paintQueue = []
            const start = ((Math.round(pos) % n) + n) % n
            for (let i = 0; i < n; i++) {
                const a = Math.ceil(i / 2) * (i % 2 ? 1 : -1)
                paintQueue.push(((start + a) % n + n) % n)
            }
            wake()
        }

        function paintNext(): void {
            const cur = paintRef.current
            if (!cur || !scratchCtx) return
            const layer = paintQueue.shift()
            if (layer === undefined) return
            if (cur.urlKey) {
                const url = cur.urlKey.split("\n")[layer]
                const cached = imageCache.get(url)
                const blit = (img: HTMLImageElement) => {
                    if (lost || !tex || layer >= layers) return
                    imageAspect[layer] = img.naturalWidth / Math.max(1, img.naturalHeight)
                    scratchCtx.setTransform(1, 0, 0, 1, 0, 0)
                    scratchCtx.clearRect(0, 0, TEX_W, TEX_H)
                    scratchCtx.drawImage(img, 0, 0, TEX_W, TEX_H)
                    upload(scratch, layer, TEX_W, TEX_H)
                    wake()
                }
                if (cached?.complete && cached.naturalWidth) {
                    blit(cached)
                } else {
                    const img = cached ?? new window.Image()
                    if (!cached) {
                        img.crossOrigin = "anonymous"
                        imageCache.set(url, img)
                        img.src = url
                    }
                    img.addEventListener("load", () => blit(img), { once: true })
                }
            } else {
                imageAspect[layer] = 0
                paintSample(scratchCtx, SAMPLES[layer % SAMPLES.length], cur.w, cur.h, CARD_FONT)
                upload(scratch, layer, TEX_W, TEX_H)
            }
        }

        // ---------------------------------------------------------------- sizing
        function measure(): void {
            const cw = root.clientWidth
            const ch = root.clientHeight
            if (cw < 1 || ch < 1) return
            cssW = cw
            cssH = ch
            cssK = Math.min(cw / REF_W, ch / REF_H)
            const r = root.getBoundingClientRect()
            const ratio = r.width / cw
            // Never draw under the layout box: hosts read a smaller buffer as a
            // component that mis-measured. Zoomed in, stay sharp.
            const next = Math.min(2, Math.max(1, ratio))
            if (Math.abs(next - shown) / shown > 0.05) shown = next
            pendingSize = true
            wake()
        }

        const QUALITY = [1, 0.85, 0.72, 0.6]
        const DUST_LEVELS = [1, 0.8, 0.6, 0.45]
        let quality = 0

        function applySize(): void {
            pendingSize = false
            // Two buffer px per CSS px even on a 1× screen: the browser scales
            // the canvas down, which is what keeps type and edges sharp there.
            let pr = Math.max(2, Math.min(window.devicePixelRatio || 1, 2) * shown) * QUALITY[quality]
            const cap = 4.2e6
            const area = cssW * cssH * pr * pr
            if (area > cap) pr *= Math.sqrt(cap / area)
            const bw = Math.max(1, Math.round(cssW * pr))
            const bh = Math.max(1, Math.round(cssH * pr))
            if (canvas.width !== bw || canvas.height !== bh) {
                canvas.width = bw
                canvas.height = bh
            }
            gl.viewport(0, 0, bw, bh)
            viewW = cssW / cssK
            viewH = cssH / cssK
        }

        // ---------------------------------------------------------------- drawing
        function bindCommon(p: Prog, props: LiveProps, cw: number, ch: number): void {
            gl.useProgram(p.id)
            const pl = props.placement
            const ang = (pl.angle * Math.PI) / 180
            const tilt = (pl.tilt * Math.PI) / 180
            set2(gl, p, "uView", viewW, viewH)
            set2(gl, p, "uCentre", viewW / 2, viewH / 2)
            set4(gl, p, "uPlace", Math.cos(ang), Math.sin(ang), Math.sin(tilt), Math.cos(tilt))
            set2(gl, p, "uShift", (pl.x / 100) * viewW, (pl.y / 100) * viewH)
            set2(gl, p, "uSize", cw, ch)
            set1(gl, p, "uRadius", Math.min(props.radius, Math.min(cw, ch) / 2))
        }

        function bindCard(p: Prog, layer: number, cw: number, ch: number, props: LiveProps): void {
            set1(gl, p, "uLayer", layer)
            const na = imageAspect[layer] || 0
            if (!na) {
                set4(gl, p, "uCrop", 0, 0, 1, 1)
                return
            }
            const box = cw / ch
            let sx = 1
            let sy = 1
            if (na > box) sx = box / na
            else sy = na / box
            const off = props.offsets[layer] ?? 0
            // Spans the picture's own overflow, so the ends of the slider are
            // the ends of the crop whatever the picture's proportions.
            const oy = (1 - sy) * (0.5 - (off / 250) * 0.5)
            set4(gl, p, "uCrop", (1 - sx) / 2, oy, sx, sy)
        }

        function bindTex(p: Prog): void {
            seti(gl, p, "uTex", 0)
            gl.activeTexture(gl.TEXTURE1)
            gl.bindTexture(gl.TEXTURE_2D, noise)
            gl.activeTexture(gl.TEXTURE0)
            seti(gl, p, "uNoise", 1)
        }

        function drawScene(props: LiveProps): void {
            const fx = props.fx
            const cw = props.cardWidth
            const ch = props.cardHeight
            const sp = props.spacing / 5
            const n = Math.max(1, layers)
            const spread = Math.max(1, viewW / REF_W)
            const base = Math.round(pos)
            // Only the gap widens on a wide frame; the cards themselves never
            // spread apart, so Spacing 0 stays edge to edge.
            const gap = Math.max(0, fx.pitch - CARD_W) * sp * spread
            const bodyP = progs.dustBody as Prog
            const dotP = progs.dust as Prog
            const pixel = canvas.width / viewW
            const dotSize = Math.max(1, fx.size * pixel)
            for (let a = 2; a >= 0; a--) {
                for (let s = -1; s <= 1; s += 2) {
                    if (a === 0 && s > 0) continue
                    const i = base + a * s
                    const d = i - pos
                    const ad = Math.abs(d)
                    if (ad > 2.2) continue
                    const layer = ((i % n) + n) % n
                    if (!layerReady[layer]) continue
                    const sc = flatScale(ad, fx.depth, fx.depthPower)
                    const cx = Math.sign(d) * cw * flatReach(ad, fx.depth, fx.depthPower) + gap * d * sc
                    // Fitted to where the front stands at d = 0.1, 0.38 and 1, and
                    // past the noise's reach at 0, so a parked card is whole.
                    const reachIn = Math.pow(ad * fx.dissolve, 0.5)
                    const front = 1.46 - 1.48 * Math.min(reachIn, 1.3)
                    const side = d >= 0 ? 1 : -1

                    bindCommon(bodyP, props, cw, ch)
                    bindTex(bodyP)
                    set1(gl, bodyP, "uAlpha", 1)
                    bindCard(bodyP, layer, cw, ch, props)
                    set4(gl, bodyP, "uFlat", cx, sc, 0, 0)
                    set4(gl, bodyP, "uFront", side, front, fx.ragged, fx.speckle)
                    gl.bindVertexArray(quadVao)
                    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

                    if (ad < 0.012 || fx.keep <= 0) continue
                    bindCommon(dotP, props, cw, ch)
                    bindTex(dotP)
                    bindCard(dotP, layer, cw, ch, props)
                    set4(gl, dotP, "uFlat", cx, sc, 0, 0)
                    set4(gl, dotP, "uFront", side, front, fx.ragged, fx.speckle)
                    // Thick while a card breaks up, thin once it has settled as dust.
                    const settled = clamp01((ad - 0.3) / 0.7)
                    set1(gl, dotP, "uThin", (0.5 + 0.6 * settled) * fx.thin)
                    set1(gl, dotP, "uDust2", fx.fadeOut)
                    set1(gl, dotP, "uAlpha", Math.min(1, (1 - 0.3 * settled) * fx.strength))
                    set4(gl, dotP, "uDust", fx.reach, fx.fan, dotSize, DUST_LEVELS[quality] * fx.keep)
                    gl.bindVertexArray(dustVao)
                    gl.drawArrays(gl.POINTS, 0, DUST_COUNT)
                }
            }
        }

        // ----------------------------------------------------------------- loop
        let raf = 0
        let running = false
        let lastTick = 0
        let lastMotion = 0
        let carry = 0
        let dirty = true

        const gaps = new Float64Array(9)
        let gapAt = 0
        let gapN = 0
        let tick = 0
        let every = 1
        let bench = 0
        let slowSince = 0
        let probeAt = 0
        let probeBase = 0
        let bannedUntil = 0
        let banLength = 30000
        let quickSince = 0
        let climbedAt = 0
        let drawnAt = 0
        const medianScratch = new Float64Array(9)

        function median(): number {
            const c = Math.min(gapN, gaps.length)
            if (!c) return 16.7
            const tmp = medianScratch
            for (let i = 0; i < c; i++) tmp[i] = gaps[i]
            for (let i = 1; i < c; i++) {
                const v = tmp[i]
                let j = i - 1
                while (j >= 0 && tmp[j] > v) {
                    tmp[j + 1] = tmp[j]
                    j--
                }
                tmp[j + 1] = v
            }
            return tmp[c >> 1]
        }

        function ladder(now: number, gap: number): void {
            const late = gap > Math.min(every * bench, 33.4) * 1.3
            if (probeAt && now > probeAt) {
                // A step that did not speed frames up was not the bottleneck.
                if (gap > probeBase * 0.87 && quality > 0) {
                    quality -= 1
                    pendingSize = true
                    bannedUntil = now + 30000
                }
                probeAt = 0
                slowSince = 0
                return
            }
            if (!late) {
                slowSince = 0
                if (!quickSince) quickSince = now
                // Win it back once frames have been quick for a while.
                if (quality > 0 && now > bannedUntil && now - quickSince > 4000) {
                    quality -= 1
                    pendingSize = true
                    quickSince = 0
                    climbedAt = now
                }
                return
            }
            quickSince = 0
            if (now < bannedUntil || quality >= QUALITY.length - 1) return
            if (!slowSince) slowSince = now
            if (now - slowSince > 500 && !probeAt) {
                // A climb that failed at once marks that level as too much.
                if (climbedAt && now - climbedAt < 3000) {
                    bannedUntil = now + banLength
                    banLength *= 2
                }
                probeBase = gap
                quality += 1
                pendingSize = true
                probeAt = now + 1500
            }
        }

        function dragPosition(props: LiveProps): number {
            const ang = (props.placement.angle * Math.PI) / 180
            const along = (dragNowX - dragStartX) * Math.cos(ang) + (dragNowY - dragStartY) * Math.sin(ang)
            return dragStartPos - along * dragScale * (props.dragSensitivity / 5)
        }

        function stepMotion(dt: number, props: LiveProps): boolean {
            if (stillMotion()) {
                pos = dragging ? dragPosition(props) : target
                vel = 0
                return dragging
            }
            carry = Math.min(carry + dt, 0.1)
            const follow = dragging ? DRAG_OMEGA : SNAP_OMEGA
            while (carry >= STEP) {
                carry -= STEP
                if (dragging) target = dragPosition(props)
                const force = follow * follow * (target - pos) - 2 * follow * vel
                vel += force * STEP
                pos += vel * STEP
            }
            if (!dragging && !wheelActive && Math.abs(target - pos) < 4e-4 && Math.abs(vel) < 4e-3) {
                if (pos !== target || vel !== 0) restedAt = performance.now()
                pos = target
                vel = 0
                return false
            }
            return true
        }

        function frame(now: number): void {
            raf = 0
            if (!running) return
            const props = live.current
            // Off screen or in a hidden tab nothing runs.
            if (!props || lost || !visible || hidden) {
                running = false
                return
            }
            raf = requestAnimationFrame(frame)

            const rawGap = lastTick ? now - lastTick : 16.7
            lastTick = now
            if (rawGap > 0 && rawGap < 250) {
                gaps[gapAt] = rawGap
                gapAt = (gapAt + 1) % gaps.length
                gapN++
            }
            const period = median()
            if (!bench || period < bench) bench = period
            bench += (period - bench) * 0.02
            // Whole vsyncs only, or steady motion lands unevenly on 144 Hz.
            const x = 16.7 / Math.max(bench, 1)
            if (x < every - 0.1 || x >= every + 1.1) every = Math.max(1, Math.floor(x + 0.1))
            tick = (tick + 1) % every
            const onBeat = tick === 0

            const dt = lastMotion ? Math.min((now - lastMotion) / 1000, 0.05) : 1 / 60
            lastMotion = now

            if (wheelActive && now - lastWheel > 140) {
                wheelActive = false
                target = Math.round(target)
            }

            const active = stepMotion(dt, props)

            const painting = paintQueue.length > 0

            if (painting) {
                paintNext()
                dirty = true
            }

            const due = dirty || pendingSize || active
            if ((active ? onBeat : true) && due) {
                if (pendingSize) applySize()
                gl.clearColor(0, 0, 0, 0)
                gl.clear(gl.COLOR_BUFFER_BIT)
                drawScene(props)

                dirty = false
                if (active && drawnAt) ladder(now, now - drawnAt)
                drawnAt = now
            }

            if (!active && !painting && !dirty && !pendingSize) {
                running = false
                lastMotion = 0
                drawnAt = 0
                cancelAnimationFrame(raf)
                raf = 0
            }
        }

        function wake(): void {
            dirty = true
            if (running || lost || !visible || hidden) return
            running = true
            lastTick = 0
            if (!raf) raf = requestAnimationFrame(frame)
        }
        wakeRef.current = wake

        // ---------------------------------------------------------------- input
        const onDown = (e: PointerEvent) => {
            if (e.button !== 0) return
            const props = live.current
            if (!props) return
            // The press is the carousel's. Left to the browser, a press while
            // anything on the page is selected becomes a native drag of that
            // selection, which cancels the pointer before a card can move. The
            // wheel never goes this way, so the strip scrolls and will not drag.
            if (e.pointerType === "mouse") e.preventDefault()
            const r = root.getBoundingClientRect()
            // Screen px to cards, through the frame's shown scale, along the
            // strip's own axis when Angle has turned it.
            const worldPerPx = viewW / Math.max(1, r.width)
            dragScale = worldPerPx / 300
            dragging = true
            downAt = performance.now()
            lastInput = downAt
            dragStartX = dragNowX = e.clientX
            dragStartY = dragNowY = e.clientY
            dragStartPos = pos
            target = pos
            root.setPointerCapture?.(e.pointerId)
            root.focus({ preventScroll: true })
            root.style.cursor = "grabbing"
            wake()
        }
        const onMove = (e: PointerEvent) => {
            if (!dragging) return
            // Released outside the window: no pointerup ever arrives.
            if (e.pointerType === "mouse" && e.buttons === 0) {
                onUp()
                return
            }
            dragNowX = e.clientX
            dragNowY = e.clientY
            wake()
        }
        const noNativeDrag = (e: Event) => e.preventDefault()
        /**
         * Where a click landed along the strip, in world px from the middle
         * card's centre. It goes through Placement's offset and Angle so the
         * sides stay the sides when the strip is moved or turned.
         */
        const clickAlong = (clientX: number, clientY: number, props: LiveProps): number => {
            const r = root.getBoundingClientRect()
            const k = viewW / Math.max(1, r.width)
            const pl = props.placement
            const px = (clientX - r.left) * k - viewW / 2 - (pl.x / 100) * viewW
            const py = (clientY - r.top) * k - viewH / 2 - (pl.y / 100) * viewH
            const ang = (pl.angle * Math.PI) / 180
            return px * Math.cos(ang) + py * Math.sin(ang)
        }
        const onUp = (e?: Event) => {
            if (!dragging) return
            dragging = false
            root.style.cursor = "grab"
            const props = live.current
            const moved = Math.hypot(dragNowX - dragStartX, dragNowY - dragStartY)
            // A press that barely moved is a click: left of the middle card
            // brings the previous card in, right of it the next.
            if (props && e?.type === "pointerup" && moved < 6 && performance.now() - downAt < 500) {
                const pe = e as PointerEvent
                const along = clickAlong(pe.clientX, pe.clientY, props)
                const half = props.cardWidth / 2
                const settled = Math.round(target)
                if (along > half) target = settled + 1
                else if (along < -half) target = settled - 1
                else target = Math.round(pos)
                wake()
                return
            }
            target = Math.round(pos + vel * 0.14)
            wake()
        }
        const onWheel = (e: WheelEvent) => {
            const props = live.current
            if (!props || props.scrollSensitivity <= 0) return
            const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY)
            if (horizontal) e.preventDefault()
            const delta = horizontal ? e.deltaX : e.deltaY
            target += (delta / 420) * (props.scrollSensitivity / 5)
            wheelActive = true
            lastWheel = performance.now()
            lastInput = lastWheel
            wake()
        }
        const onLost = (e: Event) => {
            e.preventDefault()
            lost = true
            running = false
            if (raf) cancelAnimationFrame(raf)
            raf = 0
        }
        const onRestored = () => {
            lost = false
            tex = null // Died with the old context; there is nothing to delete.
            if (buildGL()) {
                pendingSize = true
                queueAll()
            }
        }
        const onVisibility = () => {
            hidden = document.hidden
            if (!hidden) wake()
        }

        root.addEventListener("pointerdown", onDown)
        root.addEventListener("pointermove", onMove)
        root.addEventListener("pointerup", onUp)
        root.addEventListener("pointercancel", onUp)
        root.addEventListener("lostpointercapture", onUp)
        root.addEventListener("wheel", onWheel, { passive: false })
        root.addEventListener("dragstart", noNativeDrag)
        root.addEventListener("selectstart", noNativeDrag)
        canvas.addEventListener("webglcontextlost", onLost)
        canvas.addEventListener("webglcontextrestored", onRestored)
        document.addEventListener("visibilitychange", onVisibility)

        const keyTarget = root as HTMLElement & { carouselStep?: (dir: number) => void }
        keyTarget.carouselStep = (dir: number) => {
            lastInput = performance.now()
            target = Math.round(target) + dir
            wake()
        }

        // Autoplay: one card forward once the strip has rested for Delay. It
        // waits while the visitor drags or scrolls, off screen, in a hidden tab
        // and under reduced motion.
        const autoTimer = window.setInterval(() => {
            const props = live.current
            if (!props || !props.autoplay || stillMotion()) return
            if (dragging || wheelActive || lost || !visible || hidden) return
            if (Math.abs(target - pos) > 1e-3 || Math.abs(vel) > 1e-2) return
            const now = performance.now()
            if (now - Math.max(restedAt, lastInput) < Math.max(1, props.delay) * 1000) return
            restedAt = now
            target = Math.round(target) + 1
            wake()
        }, 100)

        const ro = new ResizeObserver(measure)
        ro.observe(root)
        const io = new IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting
            if (visible) wake()
        })
        io.observe(root)

        let cancelled = false
        if (buildGL()) {
            measure()
            whenFontReady().then(() => {
                if (cancelled) return
                fontReady = true
                queueAll()
            })
        }

        // Card shape or pictures changed: repaint, a little after the slider
        // rests.
        let repaint = 0
        repaintRef.current = () => {
            const cur = paintRef.current
            if (!cur || !fontReady) return
            if (`${cur.urlKey}|${cur.w}|${cur.h}` === paintedKey) return
            window.clearTimeout(repaint)
            repaint = window.setTimeout(() => {
                if (!cancelled) queueAll()
            }, 120)
        }

        return () => {
            cancelled = true
            running = false
            if (raf) cancelAnimationFrame(raf)
            window.clearTimeout(repaint)
            window.clearInterval(autoTimer)
            repaintRef.current = () => undefined
            ro.disconnect()
            io.disconnect()
            root.removeEventListener("pointerdown", onDown)
            root.removeEventListener("pointermove", onMove)
            root.removeEventListener("pointerup", onUp)
            root.removeEventListener("pointercancel", onUp)
            root.removeEventListener("lostpointercapture", onUp)
            root.removeEventListener("wheel", onWheel)
            root.removeEventListener("dragstart", noNativeDrag)
            root.removeEventListener("selectstart", noNativeDrag)
            canvas.removeEventListener("webglcontextlost", onLost)
            canvas.removeEventListener("webglcontextrestored", onRestored)
            document.removeEventListener("visibilitychange", onVisibility)
            wakeRef.current = () => undefined
        }
    }, [])

    const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
        e.preventDefault()
        const step = (rootRef.current as (HTMLDivElement & { carouselStep?: (dir: number) => void }) | null)?.carouselStep
        step?.(e.key === "ArrowLeft" ? -1 : 1)
    }

    return (
        <div
            ref={rootRef}
            data-carousel-root=""
            tabIndex={0}
            onKeyDown={onKeyDown}
            role="region"
            aria-roledescription="carousel"
            aria-label="Card carousel. Drag, scroll or use the arrow keys."
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                aspectRatio: REF_ASPECT,
                overflow: "hidden",
                outline: "none",
                background,
                cursor: "grab",
                touchAction: "pan-y",
                userSelect: "none",
                WebkitUserSelect: "none",
                ...style,
            }}
        >
            <style>{FOCUS_RING}</style>
            <canvas
                ref={canvasRef}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
            />
        </div>
    )
}

// Control order arranged in the builder.
