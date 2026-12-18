// Offscreen field colormap renderer + full-resolution vector overlays for Slipstream.
// Uses direct Uint32Array ImageData writes for the 160x100 grid and native Canvas 2D
// batching for tracers, metallic bodies, force vectors, and telemetry HUD.

class SlipstreamRenderer
{
    constructor(nx, ny, cellSize)
    {
        this.nx = nx
        this.ny = ny
        this.cellSize = cellSize
        this.w = nx * cellSize
        this.h = ny * cellSize

        this.fieldCanvas = document.createElement('canvas')
        this.fieldCanvas.width = nx
        this.fieldCanvas.height = ny
        this.fieldCtx = this.fieldCanvas.getContext('2d')
        this.imageData = this.fieldCtx.createImageData(nx, ny)
        this.pixels32 = new Uint32Array(this.imageData.data.buffer)

        // Detect endianness once for fast 32-bit RGBA packing.
        const testBuf = new ArrayBuffer(4)
        new Uint32Array(testBuf)[0] = 0x0a0b0c0d
        this.littleEndian = new Uint8Array(testBuf)[0] === 0x0d
    }

    packRGBA(rCh, gCh, bCh)
    {
        const rr = rCh < 0 ? 0 : rCh > 255 ? 255 : rCh | 0
        const gg = gCh < 0 ? 0 : gCh > 255 ? 255 : gCh | 0
        const bb = bCh < 0 ? 0 : bCh > 255 ? 255 : bCh | 0
        return this.littleEndian
            ? (0xff000000 | (bb << 16) | (gg << 8) | rr) >>> 0
            : ((rr << 24) | (gg << 16) | (bb << 8) | 0xff) >>> 0
    }

    renderFieldToBuffer(sim, viewMode)
    {
        const nx = this.nx
        const ny = this.ny
        const stride = nx + 1
        const buf = this.pixels32
        const solid = sim.solid
        const inflow = sim.inflowSpeed()

        if (viewMode === 'vorticity')
        {
            const curl = sim.curl
            for (let idx = 0; idx < nx * ny; idx++)
            {
                if (solid[idx] !== 0)
                {
                    buf[idx] = this.packRGBA(18, 23, 35)
                    continue
                }
                const scaled = curl[idx] * 0.085
                const s = scaled / (1 + Math.abs(scaled))
                if (s >= 0)
                {
                    const t = s
                    const t2 = t * t
                    const rCh = 10 + 240 * t - 10 * t2
                    const gCh = 14 + 135 * t + 70 * t2
                    const bCh = 24 + 52 * t + 38 * t2
                    buf[idx] = this.packRGBA(rCh, gCh, bCh)
                }
                else
                {
                    const t = -s
                    const t2 = t * t
                    const rCh = 10 + 36 * t + 54 * t2
                    const gCh = 14 + 138 * t + 90 * t2
                    const bCh = 24 + 215 * t + 16 * t2
                    buf[idx] = this.packRGBA(rCh, gCh, bCh)
                }
            }
        }
        else if (viewMode === 'pressure')
        {
            const pres = sim.p
            const invDt = 1 / (sim.lastDt || 1 / 60)
            const qRef = inflow > 5 ? 0.36 * inflow * inflow : 1800
            for (let idx = 0; idx < nx * ny; idx++)
            {
                if (solid[idx] !== 0)
                {
                    buf[idx] = this.packRGBA(18, 23, 35)
                    continue
                }
                const phys = pres[idx] * invDt
                const normVal = phys / (qRef + Math.abs(phys))
                if (normVal >= 0)
                {
                    const t = normVal
                    const t2 = t * t
                    const rCh = 12 + 235 * t + 8 * t2
                    const gCh = 16 + 102 * t + 108 * t2
                    const bCh = 28 + 38 * t + 88 * t2
                    buf[idx] = this.packRGBA(rCh, gCh, bCh)
                }
                else
                {
                    const t = -normVal
                    const t2 = t * t
                    const rCh = 12 + 28 * t + 72 * t2
                    const gCh = 16 + 115 * t + 110 * t2
                    const bCh = 28 + 225 * t
                    buf[idx] = this.packRGBA(rCh, gCh, bCh)
                }
            }
        }
        else if (viewMode === 'speed')
        {
            const uArr = sim.u
            const vArr = sim.v
            const speedRef = inflow > 5 ? inflow * 1.55 : 140
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 0; i < nx; i++)
                {
                    const idx = row + i
                    if (solid[idx] !== 0)
                    {
                        buf[idx] = this.packRGBA(18, 23, 35)
                        continue
                    }
                    const uMid = 0.5 * (uArr[uRow + i] + uArr[uRow + i + 1])
                    const vMid = 0.5 * (vArr[idx] + vArr[idx + nx])
                    const magVal = Math.hypot(uMid, vMid) / speedRef
                    const t = magVal < 0 ? 0 : magVal > 1.25 ? 1.25 : magVal

                    let rCh
                    let gCh
                    let bCh
                    if (t < 0.35)
                    {
                        const k = t / 0.35
                        rCh = 9 + 14 * k
                        gCh = 13 + 56 * k
                        bCh = 26 + 116 * k
                    }
                    else if (t < 0.72)
                    {
                        const k = (t - 0.35) / 0.37
                        rCh = 23 + 32 * k
                        gCh = 69 + 135 * k
                        bCh = 142 + 44 * k
                    }
                    else if (t < 1.0)
                    {
                        const k = (t - 0.72) / 0.28
                        rCh = 55 + 195 * k
                        gCh = 204 + 14 * k
                        bCh = 186 - 92 * k
                    }
                    else
                    {
                        const k = (t - 1.0) / 0.25
                        rCh = 250 + 5 * k
                        gCh = 218 + 30 * k
                        bCh = 94 + 132 * k
                    }
                    buf[idx] = this.packRGBA(rCh, gCh, bCh)
                }
            }
        }
        else
        {
            // Default: luminous dual-dye smoke ribbons over subtle speed-tinted tunnel.
            const dyeA = sim.dyeA
            const dyeB = sim.dyeB
            const uArr = sim.u
            const vArr = sim.v
            const speedRef = inflow > 5 ? inflow * 1.4 : 140
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 0; i < nx; i++)
                {
                    const idx = row + i
                    if (solid[idx] !== 0)
                    {
                        buf[idx] = this.packRGBA(18, 23, 35)
                        continue
                    }
                    const uMid = 0.5 * (uArr[uRow + i] + uArr[uRow + i + 1])
                    const vMid = 0.5 * (vArr[idx] + vArr[idx + nx])
                    const spd = Math.min(1, Math.hypot(uMid, vMid) / speedRef)
                    const baseR = 8 + 10 * spd
                    const baseG = 12 + 18 * spd
                    const baseB = 22 + 28 * spd

                    const dA = dyeA[idx]
                    const dB = dyeB[idx]
                    const mixLift = Math.min(dA, dB) * 75

                    const rCh = baseR + dA * 56 + dB * 246 + mixLift
                    const gCh = baseG + dA * 212 + dB * 158 + mixLift
                    const bCh = baseB + dA * 242 + dB * 58 + mixLift
                    buf[idx] = this.packRGBA(rCh, gCh, bCh)
                }
            }
        }

        this.fieldCtx.putImageData(this.imageData, 0, 0)
    }

    drawGridAndManifold(ctx, sim)
    {
        const cw = this.w
        const ch = this.h

        // Subtle wind-tunnel calibration blueprint grid.
        ctx.save()
        ctx.strokeStyle = 'rgba(150, 190, 245, 0.055)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let x = 60; x < cw; x += 60)
        {
            ctx.moveTo(x + 0.5, 0)
            ctx.lineTo(x + 0.5, ch)
        }
        for (let y = 60; y < ch; y += 60)
        {
            ctx.moveTo(0, y + 0.5)
            ctx.lineTo(cw, y + 0.5)
        }
        ctx.stroke()

        // Top and bottom scale ticks.
        ctx.strokeStyle = 'rgba(170, 205, 255, 0.14)'
        ctx.beginPath()
        for (let x = 30; x < cw; x += 30)
        {
            const tick = x % 120 === 0 ? 7 : 4
            ctx.moveTo(x + 0.5, 0)
            ctx.lineTo(x + 0.5, tick)
            ctx.moveTo(x + 0.5, ch)
            ctx.lineTo(x + 0.5, ch - tick)
        }
        ctx.stroke()

        // Anodized left intake smoke rake manifold when wind tunnel is active.
        if (sim.openOutlet)
        {
            const barGrad = ctx.createLinearGradient(0, 0, 12, 0)
            barGrad.addColorStop(0, '#101624')
            barGrad.addColorStop(1, '#1e293d')
            ctx.fillStyle = barGrad
            ctx.fillRect(0, 0, 9, ch)

            ctx.strokeStyle = 'rgba(130, 180, 255, 0.22)'
            ctx.beginPath()
            ctx.moveTo(9.5, 0)
            ctx.lineTo(9.5, ch)
            ctx.stroke()

            if (sim.smokeRakes > 0)
            {
                const ny = sim.ny
                const margin = Math.max(8, Math.floor(ny * 0.11))
                const span = ny - 2 * margin
                for (let r = 0; r < sim.smokeRakes; r++)
                {
                    const centerJ = sim.smokeRakes === 1
                        ? ny * 0.5
                        : margin + (r / (sim.smokeRakes - 1)) * span
                    const ry = (centerJ + 0.5) * this.cellSize
                    ctx.fillStyle = r % 2 === 0 ? 'rgba(85, 232, 255, 0.85)' : 'rgba(255, 186, 86, 0.85)'
                    ctx.beginPath()
                    ctx.arc(8, ry, 2.4, 0, Math.PI * 2)
                    ctx.fill()
                }
            }
        }
        ctx.restore()
    }

    drawTracers(ctx, sim, viewMode)
    {
        if (viewMode !== 'smoke' && viewMode !== 'speed')
        {
            return
        }
        const tracers = sim.tracers
        ctx.save()
        ctx.lineCap = 'round'
        ctx.lineWidth = 1.25
        ctx.strokeStyle = viewMode === 'smoke'
            ? 'rgba(210, 238, 255, 0.24)'
            : 'rgba(255, 255, 255, 0.28)'
        ctx.beginPath()
        for (let i = 0; i < tracers.length; i++)
        {
            const tr = tracers[i]
            const dx = tr.x - tr.px
            const dy = tr.y - tr.py
            if (dx * dx + dy * dy > 400 || tr.age < 2)
            {
                continue
            }
            ctx.moveTo(tr.px, tr.py)
            ctx.lineTo(tr.x + dx * 1.4, tr.y + dy * 1.4)
        }
        ctx.stroke()
        ctx.restore()
    }

    drawVelocityGlyphs(ctx, sim)
    {
        const nx = sim.nx
        const ny = sim.ny
        const stride = nx + 1
        const cell = this.cellSize
        const step = 7
        const inflow = sim.inflowSpeed()
        const ref = inflow > 5 ? inflow : 90

        ctx.save()
        ctx.strokeStyle = 'rgba(235, 245, 255, 0.34)'
        ctx.lineWidth = 1.15
        ctx.beginPath()
        for (let j = 4; j < ny - 2; j += step)
        {
            const row = j * nx
            const uRow = j * stride
            const cy = (j + 0.5) * cell
            for (let i = 4; i < nx - 2; i += step)
            {
                const idx = row + i
                if (sim.solid[idx] !== 0)
                {
                    continue
                }
                const uMid = 0.5 * (sim.u[uRow + i] + sim.u[uRow + i + 1])
                const vMid = 0.5 * (sim.v[idx] + sim.v[idx + nx])
                const magVal = Math.hypot(uMid, vMid)
                if (magVal < 4)
                {
                    continue
                }
                const cx = (i + 0.5) * cell
                const len = Math.min(20, 4 + (magVal / ref) * 14)
                const ux = uMid / magVal
                const uy = vMid / magVal
                const tx = cx + ux * len
                const ty = cy + uy * len
                ctx.moveTo(cx, cy)
                ctx.lineTo(tx, ty)
                ctx.lineTo(tx - ux * 4 + uy * 2.5, ty - uy * 4 - ux * 2.5)
                ctx.moveTo(tx, ty)
                ctx.lineTo(tx - ux * 4 - uy * 2.5, ty - uy * 4 + ux * 2.5)
            }
        }
        ctx.stroke()
        ctx.restore()
    }

    drawUserWalls(ctx, wallGrid)
    {
        if (!wallGrid)
        {
            return
        }
        const nx = this.nx
        const ny = this.ny
        const cell = this.cellSize
        let anyWall = false
        for (let i = 0; i < wallGrid.length; i++)
        {
            if (wallGrid[i])
            {
                anyWall = true
                break
            }
        }
        if (!anyWall)
        {
            return
        }

        ctx.save()
        ctx.fillStyle = '#252f42'
        ctx.beginPath()
        for (let j = 0; j < ny; j++)
        {
            const row = j * nx
            const py = j * cell
            for (let i = 0; i < nx; i++)
            {
                if (wallGrid[row + i])
                {
                    ctx.rect(i * cell, py, cell + 0.4, cell + 0.4)
                }
            }
        }
        ctx.fill()

        ctx.strokeStyle = 'rgba(130, 175, 225, 0.45)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let j = 0; j < ny; j++)
        {
            const row = j * nx
            const py = j * cell
            for (let i = 0; i < nx; i++)
            {
                const idx = row + i
                if (!wallGrid[idx])
                {
                    continue
                }
                const px = i * cell
                if (j === 0 || !wallGrid[idx - nx])
                {
                    ctx.moveTo(px, py + 0.5)
                    ctx.lineTo(px + cell, py + 0.5)
                }
                if (j === ny - 1 || !wallGrid[idx + nx])
                {
                    ctx.moveTo(px, py + cell - 0.5)
                    ctx.lineTo(px + cell, py + cell - 0.5)
                }
                if (i === 0 || !wallGrid[idx - 1])
                {
                    ctx.moveTo(px + 0.5, py)
                    ctx.lineTo(px + 0.5, py + cell)
                }
                if (i === nx - 1 || !wallGrid[idx + 1])
                {
                    ctx.moveTo(px + cell - 0.5, py)
                    ctx.lineTo(px + cell - 0.5, py + cell)
                }
            }
        }
        ctx.stroke()
        ctx.restore()
    }

    drawBody(ctx, body, isHovered, isActive, isHandleHovered, isHandleActive)
    {
        ctx.save()

        const rimColor = (isActive || isHandleActive)
            ? '#7ceeff'
            : (isHovered || isHandleHovered)
                ? '#b9e7ff'
                : '#8ba4c8'

        if (body.type === 'cylinder')
        {
            const grad = ctx.createRadialGradient(
                body.x - body.r * 0.28,
                body.y - body.r * 0.3,
                body.r * 0.1,
                body.x,
                body.y,
                body.r
            )
            grad.addColorStop(0, '#46546e')
            grad.addColorStop(0.55, '#252e40')
            grad.addColorStop(1, '#151b28')

            ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
            ctx.shadowBlur = 14
            ctx.fillStyle = grad
            ctx.beginPath()
            ctx.arc(body.x, body.y, body.r, 0, Math.PI * 2)
            ctx.fill()

            ctx.shadowBlur = 0
            ctx.strokeStyle = rimColor
            ctx.lineWidth = isActive || isHovered ? 2 : 1.5
            ctx.stroke()

            // Subtle inner machined ring.
            ctx.strokeStyle = 'rgba(200, 224, 255, 0.16)'
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.arc(body.x, body.y, body.r * 0.72, 0, Math.PI * 2)
            ctx.stroke()
        }
        else
        {
            const poly = Bodies.bodyPolygon(body)
            if (poly && poly.length > 2)
            {
                ctx.beginPath()
                ctx.moveTo(poly[0].x, poly[0].y)
                for (let i = 1; i < poly.length; i++)
                {
                    ctx.lineTo(poly[i].x, poly[i].y)
                }
                ctx.closePath()

                let grad
                if (body.type === 'venturi')
                {
                    grad = ctx.createLinearGradient(0, body.side === 'top' ? 0 : this.h, 0, body.side === 'top' ? body.depth : this.h - body.depth)
                    grad.addColorStop(0, '#141925')
                    grad.addColorStop(1, '#293347')
                }
                else
                {
                    grad = ctx.createLinearGradient(body.x, body.y - 36, body.x, body.y + 36)
                    grad.addColorStop(0, '#44526b')
                    grad.addColorStop(0.5, '#252e40')
                    grad.addColorStop(1, '#141925')
                }

                ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
                ctx.shadowBlur = body.type === 'venturi' ? 10 : 14
                ctx.fillStyle = grad
                ctx.fill()

                ctx.shadowBlur = 0
                ctx.strokeStyle = body.type === 'venturi' ? 'rgba(139, 164, 200, 0.65)' : rimColor
                ctx.lineWidth = isActive || isHovered ? 2 : 1.5
                ctx.stroke()

                if (body.type === 'airfoil')
                {
                    const camber = Bodies.transformPoints(
                        Bodies.nacaCamberPoints(body.code, body.chord, 20),
                        body.x,
                        body.y,
                        body.angle || 0
                    )
                    ctx.save()
                    ctx.setLineDash([4, 4])
                    ctx.strokeStyle = 'rgba(165, 210, 255, 0.34)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(camber[0].x, camber[0].y)
                    for (let i = 1; i < camber.length; i++)
                    {
                        ctx.lineTo(camber[i].x, camber[i].y)
                    }
                    ctx.stroke()
                    ctx.restore()

                    // Pivot center dot.
                    ctx.fillStyle = 'rgba(170, 214, 255, 0.45)'
                    ctx.beginPath()
                    ctx.arc(body.x, body.y, 2.2, 0, Math.PI * 2)
                    ctx.fill()
                }
            }
        }

        // Pitch rotation handle extending behind the trailing edge.
        if (body.rotatable)
        {
            const handle = Bodies.handlePosition(body)
            const rad = (body.angle || 0) * Math.PI / 180
            const tailDist = body.type === 'airfoil' ? body.chord * 0.65 : body.length * 0.5
            const tailX = body.x + tailDist * Math.cos(rad)
            const tailY = body.y + tailDist * Math.sin(rad)

            ctx.strokeStyle = isHandleHovered || isHandleActive
                ? 'rgba(124, 238, 255, 0.9)'
                : 'rgba(155, 195, 245, 0.45)'
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.moveTo(tailX, tailY)
            ctx.lineTo(handle.x, handle.y)
            ctx.stroke()

            ctx.fillStyle = isHandleActive
                ? '#7ceeff'
                : isHandleHovered
                    ? '#43d6f5'
                    : '#182132'
            ctx.strokeStyle = isHandleHovered || isHandleActive ? '#ffffff' : '#79b8ff'
            ctx.lineWidth = 1.8
            ctx.beginPath()
            ctx.arc(handle.x, handle.y, isHandleHovered || isHandleActive ? 8.5 : 7, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()

            ctx.fillStyle = isHandleActive || isHandleHovered ? '#0a101b' : '#b7d7ff'
            ctx.beginPath()
            ctx.arc(handle.x, handle.y, 2.2, 0, Math.PI * 2)
            ctx.fill()

            if (isHandleHovered || isHandleActive || isHovered || isActive)
            {
                const sign = body.angle > 0.05 ? '+' : ''
                const label = `${sign}${Math.round(body.angle)}°`
                ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace'
                const badgeW = ctx.measureText(label).width + 12
                const bx = Math.min(this.w - badgeW - 8, handle.x + 14)
                const by = Math.max(18, Math.min(this.h - 14, handle.y - 10))
                ctx.fillStyle = 'rgba(10, 14, 24, 0.85)'
                ctx.strokeStyle = 'rgba(124, 238, 255, 0.45)'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.roundRect(bx, by, badgeW, 20, 5)
                ctx.fill()
                ctx.stroke()
                ctx.fillStyle = '#d8f3ff'
                ctx.textBaseline = 'middle'
                ctx.fillText(label, bx + 6, by + 10.5)
            }
        }

        ctx.restore()
    }

    drawArrow(ctx, x1, y1, x2, y2, strokeCol, headSize = 7)
    {
        const dx = x2 - x1
        const dy = y2 - y1
        const len = Math.hypot(dx, dy)
        if (len < 3)
        {
            return
        }
        const ux = dx / len
        const uy = dy / len

        ctx.strokeStyle = strokeCol
        ctx.fillStyle = strokeCol
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(x2, y2)
        ctx.lineTo(x2 - ux * headSize + uy * (headSize * 0.52), y2 - uy * headSize - ux * (headSize * 0.52))
        ctx.lineTo(x2 - ux * headSize - uy * (headSize * 0.52), y2 - uy * headSize + ux * (headSize * 0.52))
        ctx.closePath()
        ctx.fill()
    }

    drawForceVectors(ctx, forces, smoothTelemetry)
    {
        if (!forces || forces.cellCount === 0)
        {
            return
        }
        const cx = forces.centerX
        const cy = forces.centerY
        const liftLen = Math.max(-135, Math.min(135, smoothTelemetry.cl * 95))
        const dragLen = Math.max(-110, Math.min(125, smoothTelemetry.cd * 95))

        ctx.save()
        ctx.lineWidth = 2.4
        ctx.lineCap = 'round'

        if (Math.abs(liftLen) > 4 || Math.abs(dragLen) > 4)
        {
            ctx.save()
            ctx.setLineDash([4, 4])
            ctx.lineWidth = 1.4
            this.drawArrow(ctx, cx, cy, cx + dragLen, cy - liftLen, 'rgba(220, 236, 255, 0.35)', 5)
            ctx.restore()
        }

        if (Math.abs(liftLen) > 3)
        {
            this.drawArrow(ctx, cx, cy, cx, cy - liftLen, '#4ef2a8', 7)
            ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace'
            ctx.fillStyle = '#6cf7ba'
            ctx.fillText('L', cx + 7, cy - liftLen + (liftLen > 0 ? 4 : -4))
        }

        if (Math.abs(dragLen) > 3)
        {
            this.drawArrow(ctx, cx, cy, cx + dragLen, cy, '#ffb454', 7)
            ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace'
            ctx.fillStyle = '#ffc578'
            ctx.fillText('D', cx + dragLen + (dragLen > 0 ? 6 : -14), cy - 6)
        }

        ctx.restore()
    }

    drawTelemetryHud(ctx, preset, sim, smoothTelemetry, history)
    {
        const panelW = 236
        const panelH = 108
        const px = this.w - panelW - 14
        const py = 14

        ctx.save()
        ctx.fillStyle = 'rgba(10, 14, 24, 0.78)'
        ctx.strokeStyle = 'rgba(140, 185, 240, 0.24)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(px, py, panelW, panelH, 10)
        ctx.fill()
        ctx.stroke()

        ctx.textBaseline = 'top'

        if (preset.id === 'venturi')
        {
            const ratio = smoothTelemetry.throatRatio
            const drop = smoothTelemetry.pressureDrop
            ctx.font = '600 10px "Space Grotesk", system-ui, sans-serif'
            ctx.fillStyle = '#8fa6c8'
            ctx.fillText('BERNOULLI VENTURI TELEMETRY', px + 12, py + 10)

            ctx.font = '600 12.5px "IBM Plex Mono", ui-monospace, monospace'
            ctx.fillStyle = '#73e8ff'
            ctx.fillText(`THROAT  ${ratio.toFixed(2)}×`, px + 12, py + 28)
            ctx.fillStyle = '#ffb454'
            ctx.fillText(`ΔP  ${drop.toFixed(2)} q₀`, px + 128, py + 28)
        }
        else if (preset.id === 'ink')
        {
            ctx.font = '600 10px "Space Grotesk", system-ui, sans-serif'
            ctx.fillStyle = '#8fa6c8'
            ctx.fillText('CLOSED TANK TELEMETRY', px + 12, py + 10)

            ctx.font = '600 12.5px "IBM Plex Mono", ui-monospace, monospace'
            ctx.fillStyle = '#73e8ff'
            ctx.fillText(`PEAK |ω| ${smoothTelemetry.peakCurl.toFixed(1)}`, px + 12, py + 28)
            ctx.fillStyle = '#ffb454'
            ctx.fillText(`MAX V ${smoothTelemetry.peakSpeed.toFixed(0)}`, px + 132, py + 28)
        }
        else
        {
            const cl = smoothTelemetry.cl
            const cd = smoothTelemetry.cd
            const ld = Math.abs(cd) > 0.02 ? cl / Math.abs(cd) : 0
            ctx.font = '600 10px "Space Grotesk", system-ui, sans-serif'
            ctx.fillStyle = '#8fa6c8'
            ctx.fillText('AERODYNAMIC COEFFICIENTS', px + 12, py + 10)

            ctx.font = '600 12.5px "IBM Plex Mono", ui-monospace, monospace'
            ctx.fillStyle = '#4ef2a8'
            ctx.fillText(`CL ${cl >= 0 ? '+' : ''}${cl.toFixed(2)}`, px + 12, py + 28)
            ctx.fillStyle = '#ffb454'
            ctx.fillText(`CD ${cd.toFixed(2)}`, px + 98, py + 28)
            ctx.fillStyle = '#c8dbf5'
            ctx.fillText(`L/D ${ld >= 0 ? '+' : ''}${ld.toFixed(1)}`, px + 170, py + 28)
        }

        // Sparkline chart inside HUD.
        const gx = px + 12
        const gy = py + 52
        const gw = panelW - 24
        const gh = 44

        ctx.fillStyle = 'rgba(6, 9, 16, 0.55)'
        ctx.beginPath()
        ctx.roundRect(gx, gy, gw, gh, 5)
        ctx.fill()

        const midY = gy + gh * 0.5
        ctx.strokeStyle = 'rgba(145, 175, 220, 0.18)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(gx + 2, midY)
        ctx.lineTo(gx + gw - 2, midY)
        ctx.stroke()

        if (history.length > 1)
        {
            const span = Math.max(1, history.length - 1)
            const rangeMax = preset.id === 'ink' ? 150 : preset.id === 'venturi' ? 3.2 : 1.6

            // Primary trace (Lift CL / Throat ratio / Peak speed).
            ctx.strokeStyle = preset.id === 'ink' || preset.id === 'venturi' ? '#73e8ff' : '#4ef2a8'
            ctx.lineWidth = 1.6
            ctx.beginPath()
            for (let i = 0; i < history.length; i++)
            {
                const sx = gx + 3 + (i / span) * (gw - 6)
                const v = history[i].a
                const sy = preset.id === 'ink' || preset.id === 'venturi'
                    ? gy + gh - 4 - Math.max(0, Math.min(1, v / rangeMax)) * (gh - 8)
                    : midY - Math.max(-1, Math.min(1, v / rangeMax)) * (gh * 0.42)
                if (i === 0) ctx.moveTo(sx, sy)
                else ctx.lineTo(sx, sy)
            }
            ctx.stroke()

            // Secondary trace (Drag CD / ΔP / Peak curl).
            ctx.strokeStyle = '#ffb454'
            ctx.lineWidth = 1.4
            ctx.beginPath()
            for (let i = 0; i < history.length; i++)
            {
                const sx = gx + 3 + (i / span) * (gw - 6)
                const v = history[i].b
                const bMax = preset.id === 'ink' ? 40 : preset.id === 'venturi' ? 2.5 : 1.6
                const sy = preset.id === 'ink' || preset.id === 'venturi'
                    ? gy + gh - 4 - Math.max(0, Math.min(1, v / bMax)) * (gh - 8)
                    : midY - Math.max(-1, Math.min(1, v / bMax)) * (gh * 0.42)
                if (i === 0) ctx.moveTo(sx, sy)
                else ctx.lineTo(sx, sy)
            }
            ctx.stroke()
        }

        ctx.restore()
    }

    drawHintPill(ctx, textStr, fadeAlpha)
    {
        if (fadeAlpha <= 0.02)
        {
            return
        }
        ctx.save()
        ctx.globalAlpha = fadeAlpha
        ctx.font = '500 12px "Space Grotesk", system-ui, sans-serif'
        const tw = ctx.measureText(textStr).width + 22
        const hx = 22
        const hy = this.h - 40
        ctx.fillStyle = 'rgba(10, 14, 24, 0.78)'
        ctx.strokeStyle = 'rgba(140, 185, 240, 0.24)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(hx, hy, tw, 26, 999)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#d3e4fa'
        ctx.textBaseline = 'middle'
        ctx.fillText(textStr, hx + 11, hy + 13.5)
        ctx.restore()
    }

    render(ctx, state)
    {
        const {
            sim,
            preset,
            bodies,
            wallGrid,
            viewMode,
            forces,
            smoothTelemetry,
            history,
            hoverBody,
            activeBody,
            hoverHandle,
            activeHandle,
            hintAlpha,
        } = state

        this.renderFieldToBuffer(sim, viewMode)

        ctx.save()
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(this.fieldCanvas, 0, 0, this.w, this.h)

        this.drawGridAndManifold(ctx, sim)
        this.drawTracers(ctx, sim, viewMode)
        if (viewMode === 'speed')
        {
            this.drawVelocityGlyphs(ctx, sim)
        }
        this.drawUserWalls(ctx, wallGrid)

        for (let i = 0; i < bodies.length; i++)
        {
            const body = bodies[i]
            this.drawBody(
                ctx,
                body,
                hoverBody === i,
                activeBody === i,
                hoverHandle === i,
                activeHandle === i
            )
        }

        if (sim.openOutlet && sim.windScale > 0.05 && preset.id !== 'venturi')
        {
            this.drawForceVectors(ctx, forces, smoothTelemetry)
        }

        this.drawTelemetryHud(ctx, preset, sim, smoothTelemetry, history)
        this.drawHintPill(ctx, preset.subtitle, hintAlpha)
        ctx.restore()
    }
}
