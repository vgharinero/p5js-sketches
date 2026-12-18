// Aerodynamic body geometry, NACA 4-digit airfoils, hit-testing, rasterization,
// and wind-tunnel presets. Pure math/geometry with no drawing or DOM dependencies.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Bodies = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    const WORLD_W = 960
    const WORLD_H = 600
    const GRID_W = 120
    const GRID_H = 75
    const CELL = 8

    function parseNaca(code)
    {
        const str = String(code || '0012').padStart(4, '0')
        const m = Number(str[0]) / 100
        const p = Number(str[1]) / 10
        const t = Number(str.slice(2, 4)) / 100
        return { m, p, t }
    }

    // Closed-trailing-edge NACA 4-digit airfoil in local coordinates.
    // Leading edge sits at -0.35 * chord, trailing edge at +0.65 * chord,
    // and positive camber arches upward (-y in screen coordinates).
    function nacaLocalPoints(code, chord, samples = 36)
    {
        const { m, p, t } = parseNaca(code)
        const upper = []
        const lower = []
        const pivot = 0.35

        for (let i = 0; i <= samples; i++)
        {
            const beta = (i / samples) * Math.PI
            const xc = 0.5 * (1 - Math.cos(beta))
            const yt = 5 * t * (
                0.2969 * Math.sqrt(xc) -
                0.1260 * xc -
                0.3516 * xc * xc +
                0.2843 * xc * xc * xc -
                0.1036 * xc * xc * xc * xc
            )

            let yc = 0
            let dyc = 0
            if (m > 0 && p > 0)
            {
                if (xc < p)
                {
                    yc = (m / (p * p)) * (2 * p * xc - xc * xc)
                    dyc = (2 * m / (p * p)) * (p - xc)
                }
                else
                {
                    const om = 1 - p
                    yc = (m / (om * om)) * (1 - 2 * p + 2 * p * xc - xc * xc)
                    dyc = (2 * m / (om * om)) * (p - xc)
                }
            }

            const theta = Math.atan(dyc)
            const sinT = Math.sin(theta)
            const cosT = Math.cos(theta)

            upper.push({
                x: (xc - yt * sinT - pivot) * chord,
                y: -(yc + yt * cosT) * chord,
            })
            lower.push({
                x: (xc + yt * sinT - pivot) * chord,
                y: -(yc - yt * cosT) * chord,
            })
        }

        // Order around the perimeter: trailing upper -> leading edge -> trailing lower.
        const poly = []
        for (let i = upper.length - 1; i >= 0; i--)
        {
            poly.push(upper[i])
        }
        for (let i = 1; i < lower.length - 1; i++)
        {
            poly.push(lower[i])
        }
        return poly
    }

    function nacaCamberPoints(code, chord, samples = 24)
    {
        const { m, p } = parseNaca(code)
        const pts = []
        const pivot = 0.35
        for (let i = 0; i <= samples; i++)
        {
            const xc = i / samples
            let yc = 0
            if (m > 0 && p > 0)
            {
                if (xc < p)
                {
                    yc = (m / (p * p)) * (2 * p * xc - xc * xc)
                }
                else
                {
                    const om = 1 - p
                    yc = (m / (om * om)) * (1 - 2 * p + 2 * p * xc - xc * xc)
                }
            }
            pts.push({
                x: (xc - pivot) * chord,
                y: -yc * chord,
            })
        }
        return pts
    }

    function plateLocalPoints(length, thickness, samples = 10)
    {
        const r = thickness * 0.5
        const half = Math.max(0, length * 0.5 - r)
        const poly = []
        for (let i = 0; i <= samples; i++)
        {
            const a = -Math.PI * 0.5 + (i / samples) * Math.PI
            poly.push({ x: half + r * Math.cos(a), y: r * Math.sin(a) })
        }
        for (let i = 0; i <= samples; i++)
        {
            const a = Math.PI * 0.5 + (i / samples) * Math.PI
            poly.push({ x: -half + r * Math.cos(a), y: r * Math.sin(a) })
        }
        return poly
    }

    function venturiWallPoints(side, xStart, xEnd, depth, samples = 48)
    {
        const baseY = side === 'top' ? 0 : WORLD_H
        const dir = side === 'top' ? 1 : -1
        const poly = [{ x: xStart, y: baseY }]
        for (let i = 0; i <= samples; i++)
        {
            const u = i / samples
            const x = xStart + (xEnd - xStart) * u
            const bell = 0.5 * (1 - Math.cos(2 * Math.PI * u))
            poly.push({ x, y: baseY + dir * depth * bell })
        }
        poly.push({ x: xEnd, y: baseY })
        return poly
    }

    function transformPoints(pts, cx, cy, angleDeg)
    {
        const rad = angleDeg * Math.PI / 180
        const cosA = Math.cos(rad)
        const sinA = Math.sin(rad)
        const out = new Array(pts.length)
        for (let i = 0; i < pts.length; i++)
        {
            const lx = pts[i].x
            const ly = pts[i].y
            out[i] = {
                x: cx + lx * cosA - ly * sinA,
                y: cy + lx * sinA + ly * cosA,
            }
        }
        return out
    }

    function bodyPolygon(body)
    {
        if (body.type === 'airfoil')
        {
            return transformPoints(
                nacaLocalPoints(body.code, body.chord, 36),
                body.x,
                body.y,
                body.angle || 0
            )
        }
        if (body.type === 'plate')
        {
            return transformPoints(
                plateLocalPoints(body.length, body.thickness || 14, 10),
                body.x,
                body.y,
                body.angle || 0
            )
        }
        if (body.type === 'venturi')
        {
            return venturiWallPoints(body.side, body.xStart, body.xEnd, body.depth, 48)
        }
        return null
    }

    function pointInPolygon(x, y, poly)
    {
        let inside = false
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
        {
            const xi = poly[i].x
            const yi = poly[i].y
            const xj = poly[j].x
            const yj = poly[j].y
            const intersects = (yi > y) !== (yj > y) &&
                x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi
            if (intersects)
            {
                inside = !inside
            }
        }
        return inside
    }

    function distanceToSegmentSq(px, py, ax, ay, bx, by)
    {
        const dx = bx - ax
        const dy = by - ay
        const lenSq = dx * dx + dy * dy
        if (lenSq <= 1e-9)
        {
            const ex = px - ax
            const ey = py - ay
            return ex * ex + ey * ey
        }
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
        const cx = ax + t * dx
        const cy = ay + t * dy
        const ex = px - cx
        const ey = py - cy
        return ex * ex + ey * ey
    }

    function polygonNearPoint(x, y, poly, pad)
    {
        if (pointInPolygon(x, y, poly))
        {
            return true
        }
        if (pad <= 0)
        {
            return false
        }
        const padSq = pad * pad
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
        {
            if (distanceToSegmentSq(x, y, poly[j].x, poly[j].y, poly[i].x, poly[i].y) <= padSq)
            {
                return true
            }
        }
        return false
    }

    function containsPoint(body, x, y, pad = 0)
    {
        if (body.type === 'cylinder')
        {
            const dx = x - body.x
            const dy = y - body.y
            const r = body.r + pad
            return dx * dx + dy * dy <= r * r
        }
        const poly = bodyPolygon(body)
        if (!poly)
        {
            return false
        }
        return polygonNearPoint(x, y, poly, pad)
    }

    function handlePosition(body)
    {
        if (!body.rotatable)
        {
            return null
        }
        const baseOffset = body.type === 'airfoil' ? body.chord * 0.65 : body.length * 0.5
        const reach = baseOffset + 34
        const rad = (body.angle || 0) * Math.PI / 180
        return {
            x: body.x + reach * Math.cos(rad),
            y: body.y + reach * Math.sin(rad),
        }
    }

    function bodyBounds(body, poly, pad)
    {
        if (body.type === 'cylinder')
        {
            const r = body.r + pad
            return {
                minX: body.x - r,
                maxX: body.x + r,
                minY: body.y - r,
                maxY: body.y + r,
            }
        }
        let minX = Infinity
        let maxX = -Infinity
        let minY = Infinity
        let maxY = -Infinity
        for (let i = 0; i < poly.length; i++)
        {
            const pt = poly[i]
            if (pt.x < minX) minX = pt.x
            if (pt.x > maxX) maxX = pt.x
            if (pt.y < minY) minY = pt.y
            if (pt.y > maxY) maxY = pt.y
        }
        return {
            minX: minX - pad,
            maxX: maxX + pad,
            minY: minY - pad,
            maxY: maxY + pad,
        }
    }

    // Rasterize all bodies + optional user-drawn wall grid into a cell mask:
    // 0 = fluid, 1 = static wall, 2 + i = interactive body i.
    function rasterizeBodies(bodies, wallGrid, nx = GRID_W, ny = GRID_H, cellSize = CELL)
    {
        const mask = new Uint8Array(nx * ny)
        if (wallGrid)
        {
            const count = Math.min(mask.length, wallGrid.length)
            for (let i = 0; i < count; i++)
            {
                if (wallGrid[i])
                {
                    mask[i] = 1
                }
            }
        }

        const subOffset = cellSize * 0.25
        for (let b = 0; b < bodies.length; b++)
        {
            const body = bodies[b]
            const tag = body.movable === false ? 1 : 2 + b
            const poly = body.type === 'cylinder' ? null : bodyPolygon(body)
            const edgePad = body.type === 'airfoil' || body.type === 'plate' ? 1.4 : 0
            const bounds = bodyBounds(body, poly, cellSize + edgePad)

            const i0 = Math.max(0, Math.floor(bounds.minX / cellSize))
            const i1 = Math.min(nx - 1, Math.ceil(bounds.maxX / cellSize))
            const j0 = Math.max(0, Math.floor(bounds.minY / cellSize))
            const j1 = Math.min(ny - 1, Math.ceil(bounds.maxY / cellSize))

            for (let j = j0; j <= j1; j++)
            {
                const cy = (j + 0.5) * cellSize
                for (let i = i0; i <= i1; i++)
                {
                    const cx = (i + 0.5) * cellSize
                    let hit = false
                    if (body.type === 'cylinder')
                    {
                        const dx = cx - body.x
                        const dy = cy - body.y
                        hit = dx * dx + dy * dy <= body.r * body.r
                    }
                    else if (poly)
                    {
                        hit = polygonNearPoint(cx, cy, poly, edgePad) ||
                            pointInPolygon(cx - subOffset, cy, poly) ||
                            pointInPolygon(cx + subOffset, cy, poly) ||
                            pointInPolygon(cx, cy - subOffset, poly) ||
                            pointInPolygon(cx, cy + subOffset, poly)
                    }
                    if (hit)
                    {
                        mask[j * nx + i] = tag
                    }
                }
            }
        }

        return mask
    }

    const PRESETS = [
        {
            id: 'airfoil',
            name: 'NACA 2412 Wing',
            subtitle: 'Asymmetric camber generates lift; drag the wing or pitch its trailing handle.',
            wind: 1.0,
            openOutlet: true,
            smokeRakes: 9,
            bodies: [
                {
                    type: 'airfoil',
                    code: '2412',
                    label: 'NACA 2412',
                    x: 310,
                    y: 300,
                    chord: 220,
                    angle: 12,
                    movable: true,
                    rotatable: true,
                },
            ],
        },
        {
            id: 'vortex',
            name: 'Vortex Street',
            subtitle: 'Alternating von Kármán vortices shed behind a bluff cylinder.',
            wind: 1.0,
            openOutlet: true,
            smokeRakes: 7,
            bodies: [
                {
                    type: 'cylinder',
                    label: 'Cylinder',
                    x: 245,
                    y: 301.5,
                    r: 36,
                    movable: true,
                    rotatable: false,
                },
            ],
        },
        {
            id: 'flap',
            name: 'Slotted Flap',
            subtitle: 'High-lift multi-element wing: slot flow energizes the flap boundary layer.',
            wind: 1.0,
            openOutlet: true,
            smokeRakes: 9,
            bodies: [
                {
                    type: 'airfoil',
                    code: '2412',
                    label: 'Main',
                    x: 275,
                    y: 288,
                    chord: 180,
                    angle: 12,
                    movable: true,
                    rotatable: true,
                },
                {
                    type: 'airfoil',
                    code: '2415',
                    label: 'Flap',
                    x: 420,
                    y: 332,
                    chord: 82,
                    angle: 26,
                    movable: true,
                    rotatable: true,
                },
            ],
        },
        {
            id: 'venturi',
            name: 'Venturi Nozzle',
            subtitle: 'Switch to Pressure or Speed view to watch Bernoulli acceleration in the throat.',
            wind: 0.85,
            openOutlet: true,
            smokeRakes: 9,
            bodies: [
                {
                    type: 'venturi',
                    side: 'top',
                    xStart: 130,
                    xEnd: 790,
                    depth: 175,
                    movable: false,
                    rotatable: false,
                },
                {
                    type: 'venturi',
                    side: 'bottom',
                    xStart: 130,
                    xEnd: 790,
                    depth: 175,
                    movable: false,
                    rotatable: false,
                },
            ],
        },
        {
            id: 'ink',
            name: 'Free Ink Tank',
            subtitle: 'Closed fluid tank: drag anywhere to stir luminous eddies or paint walls.',
            wind: 0,
            openOutlet: false,
            smokeRakes: 0,
            bodies: [],
        },
    ]

    function clonePreset(id)
    {
        const preset = PRESETS.find(item => item.id === id) || PRESETS[0]
        return {
            ...preset,
            bodies: preset.bodies.map(body => ({ ...body })),
        }
    }

    return {
        WORLD_W,
        WORLD_H,
        GRID_W,
        GRID_H,
        CELL,
        parseNaca,
        nacaLocalPoints,
        nacaCamberPoints,
        plateLocalPoints,
        venturiWallPoints,
        transformPoints,
        bodyPolygon,
        pointInPolygon,
        containsPoint,
        handlePosition,
        rasterizeBodies,
        PRESETS,
        clonePreset,
    }
})
