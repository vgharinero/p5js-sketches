// 2D incompressible Navier-Stokes solver on a staggered MAC grid.
// Uses RK2 semi-Lagrangian velocity advection, Fedkiw vorticity confinement,
// symmetric Gauss-Seidel SOR pressure projection, and clamped MacCormack dye advection.
// Pure math/physics with zero drawing or DOM dependencies.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Fluid = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    const BASE_WIND = 85

    function clampVal(value, lo, hi)
    {
        return value < lo ? lo : value > hi ? hi : value
    }

    class FluidSim
    {
        constructor({ nx = 120, ny = 75, cellSize = 8 } = {})
        {
            this.nx = nx
            this.ny = ny
            this.cellSize = cellSize
            this.windScale = 1.0
            this.openOutlet = true
            this.smokeRakes = 9
            this.vorticityStrength = 1.8
            this.sorOmega = 1.88
            this.sorIterations = 22
            this.lastDt = 1 / 60

            const cellCount = nx * ny
            this.u = new Float32Array((nx + 1) * ny)
            this.uNext = new Float32Array((nx + 1) * ny)
            this.v = new Float32Array(nx * (ny + 1))
            this.vNext = new Float32Array(nx * (ny + 1))
            this.p = new Float32Array(cellCount)
            this.div = new Float32Array(cellCount)
            this.curl = new Float32Array(cellCount)
            this.invDenom = new Float32Array(cellCount)

            this.dyeA = new Float32Array(cellCount)
            this.dyeB = new Float32Array(cellCount)
            this.hatA = new Float32Array(cellCount)
            this.hatB = new Float32Array(cellCount)
            this.backA = new Float32Array(cellCount)
            this.backB = new Float32Array(cellCount)
            this.minA = new Float32Array(cellCount)
            this.maxA = new Float32Array(cellCount)
            this.minB = new Float32Array(cellCount)
            this.maxB = new Float32Array(cellCount)

            this.solid = new Uint8Array(cellCount)
            this.tracers = []
            this.initTracers(320)
            this.rebuildInvDenom()
        }

        inflowSpeed()
        {
            return this.openOutlet ? BASE_WIND * this.windScale : 0
        }

        initTracers(count)
        {
            this.tracers = new Array(count)
            for (let i = 0; i < count; i++)
            {
                const x = ((i * 73.137) % 1) * this.nx * this.cellSize
                const y = ((i * 37.913) % 1) * this.ny * this.cellSize
                this.tracers[i] = {
                    x,
                    y,
                    px: x,
                    py: y,
                    age: (i % 60),
                    maxAge: 45 + (i % 45),
                }
            }
        }

        rebuildInvDenom()
        {
            const nx = this.nx
            const ny = this.ny
            const solid = this.solid
            const invDenom = this.invDenom
            const open = this.openOutlet

            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                for (let i = 0; i < nx; i++)
                {
                    const idx = row + i
                    if (solid[idx] !== 0)
                    {
                        invDenom[idx] = 0
                        continue
                    }
                    const sL = i > 0 && solid[idx - 1] === 0 ? 1 : 0
                    const sR = i < nx - 1 ? (solid[idx + 1] === 0 ? 1 : 0) : (open ? 1 : 0)
                    const sT = j > 0 && solid[idx - nx] === 0 ? 1 : 0
                    const sB = j < ny - 1 && solid[idx + nx] === 0 ? 1 : 0
                    const denom = sL + sR + sT + sB
                    invDenom[idx] = denom > 0 ? 1 / denom : 0
                }
            }
        }

        reset({ windScale = 1.0, openOutlet = true, smokeRakes = 9, solid = null } = {})
        {
            this.windScale = windScale
            this.openOutlet = openOutlet
            this.smokeRakes = smokeRakes

            this.u.fill(0)
            this.uNext.fill(0)
            this.v.fill(0)
            this.vNext.fill(0)
            this.p.fill(0)
            this.div.fill(0)
            this.curl.fill(0)
            this.dyeA.fill(0)
            this.dyeB.fill(0)

            if (solid)
            {
                this.solid.set(solid)
            }
            else
            {
                this.solid.fill(0)
            }

            if (this.openOutlet)
            {
                const inflow = this.inflowSpeed()
                const nx = this.nx
                const ny = this.ny
                const stride = nx + 1
                for (let j = 0; j < ny; j++)
                {
                    for (let i = 0; i <= nx; i++)
                    {
                        const leftSolid = i > 0 && this.solid[j * nx + i - 1] !== 0
                        const rightSolid = i < nx && this.solid[j * nx + i] !== 0
                        if (!leftSolid && !rightSolid)
                        {
                            this.u[j * stride + i] = inflow
                        }
                    }
                }
            }

            this.rebuildInvDenom()
            this.applyBoundaries()
            this.initTracers(320)
        }

        seedInkVortices()
        {
            const w = this.nx * this.cellSize
            const h = this.ny * this.cellSize
            const pairs = [
                { x: w * 0.36, y: h * 0.50, vx: 260, vy: -120, a: 0.95, b: 0.05 },
                { x: w * 0.64, y: h * 0.50, vx: -260, vy: 120, a: 0.05, b: 0.95 },
                { x: w * 0.50, y: h * 0.34, vx: 170, vy: 190, a: 0.75, b: 0.25 },
                { x: w * 0.50, y: h * 0.66, vx: -170, vy: -190, a: 0.25, b: 0.75 },
            ]
            for (const item of pairs)
            {
                this.addImpulse(item.x, item.y, item.vx, item.vy, 54, item.a, item.b)
            }
        }

        setSolidMask(mask)
        {
            this.solid.set(mask)
            const count = this.nx * this.ny
            for (let idx = 0; idx < count; idx++)
            {
                if (this.solid[idx] !== 0)
                {
                    this.p[idx] = 0
                    this.dyeA[idx] = 0
                    this.dyeB[idx] = 0
                    this.curl[idx] = 0
                }
            }
            this.rebuildInvDenom()
            this.applyBoundaries()
        }

        applyBoundaries()
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const inflow = this.inflowSpeed()
            const u = this.u
            const v = this.v
            const solid = this.solid

            // Top and bottom impenetrable tunnel walls.
            for (let i = 0; i < nx; i++)
            {
                v[i] = 0
                v[ny * nx + i] = 0
            }

            // Left inlet and right outlet/wall.
            if (this.openOutlet)
            {
                for (let j = 0; j < ny; j++)
                {
                    const row = j * stride
                    u[row] = solid[j * nx] === 0 ? inflow : 0
                }
            }
            else
            {
                for (let j = 0; j < ny; j++)
                {
                    const row = j * stride
                    u[row] = 0
                    u[row + nx] = 0
                }
            }

            // Zero all faces bordering any solid cell (no-slip / impenetrable).
            for (let j = 0; j < ny; j++)
            {
                const uRow = j * stride
                const cellRow = j * nx
                for (let i = 0; i < nx; i++)
                {
                    if (solid[cellRow + i] !== 0)
                    {
                        u[uRow + i] = 0
                        u[uRow + i + 1] = 0
                        v[cellRow + i] = 0
                        v[(j + 1) * nx + i] = 0
                    }
                }
            }
        }

        injectSmoke()
        {
            if (!this.openOutlet || this.smokeRakes <= 0 || this.windScale <= 0.01)
            {
                return
            }
            const nx = this.nx
            const ny = this.ny
            const count = this.smokeRakes
            const margin = Math.max(8, Math.floor(ny * 0.11))
            const span = ny - 2 * margin
            const halfWidth = 1.15

            for (let r = 0; r < count; r++)
            {
                const centerJ = count === 1
                    ? ny * 0.5
                    : margin + (r / (count - 1)) * span
                const isCyan = r % 2 === 0
                const j0 = Math.max(1, Math.floor(centerJ - 3))
                const j1 = Math.min(ny - 2, Math.ceil(centerJ + 3))

                for (let j = j0; j <= j1; j++)
                {
                    const d = (j + 0.5 - centerJ) / halfWidth
                    const strength = Math.exp(-d * d)
                    if (strength < 0.02)
                    {
                        continue
                    }
                    for (let i = 0; i < 2; i++)
                    {
                        const idx = j * nx + i
                        if (this.solid[idx] !== 0)
                        {
                            continue
                        }
                        if (isCyan)
                        {
                            if (strength > this.dyeA[idx]) this.dyeA[idx] = strength
                            this.dyeB[idx] *= 0.25
                        }
                        else
                        {
                            if (strength > this.dyeB[idx]) this.dyeB[idx] = strength
                            this.dyeA[idx] *= 0.25
                        }
                    }
                }
            }
        }

        sampleU(gx, gy)
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const cx = gx < 0 ? 0 : gx > nx ? nx : gx
            const cy = gy - 0.5 < 0 ? 0 : gy - 0.5 > ny - 1 ? ny - 1 : gy - 0.5
            const i0 = cx >= nx ? nx - 1 : cx | 0
            const j0 = cy >= ny - 1 ? ny - 2 : cy | 0
            const tx = cx - i0
            const ty = cy - j0
            const r0 = j0 * stride + i0
            const r1 = r0 + stride
            return (this.u[r0] * (1 - tx) + this.u[r0 + 1] * tx) * (1 - ty) +
                   (this.u[r1] * (1 - tx) + this.u[r1 + 1] * tx) * ty
        }

        sampleV(gx, gy)
        {
            const nx = this.nx
            const ny = this.ny
            const cx = gx - 0.5 < 0 ? 0 : gx - 0.5 > nx - 1 ? nx - 1 : gx - 0.5
            const cy = gy < 0 ? 0 : gy > ny ? ny : gy
            const i0 = cx >= nx - 1 ? nx - 2 : cx | 0
            const j0 = cy >= ny ? ny - 1 : cy | 0
            const tx = cx - i0
            const ty = cy - j0
            const r0 = j0 * nx + i0
            const r1 = r0 + nx
            return (this.v[r0] * (1 - tx) + this.v[r0 + 1] * tx) * (1 - ty) +
                   (this.v[r1] * (1 - tx) + this.v[r1 + 1] * tx) * ty
        }

        sampleScalar(field, gx, gy)
        {
            const nx = this.nx
            const ny = this.ny
            const cx = gx - 0.5 < 0 ? 0 : gx - 0.5 > nx - 1 ? nx - 1 : gx - 0.5
            const cy = gy - 0.5 < 0 ? 0 : gy - 0.5 > ny - 1 ? ny - 1 : gy - 0.5
            const i0 = cx >= nx - 1 ? nx - 2 : cx | 0
            const j0 = cy >= ny - 1 ? ny - 2 : cy | 0
            const tx = cx - i0
            const ty = cy - j0
            const r0 = j0 * nx + i0
            const r1 = r0 + nx
            return (field[r0] * (1 - tx) + field[r0 + 1] * tx) * (1 - ty) +
                   (field[r1] * (1 - tx) + field[r1 + 1] * tx) * ty
        }

        sampleVelocity(wx, wy)
        {
            const gx = wx / this.cellSize
            const gy = wy / this.cellSize
            return {
                vx: this.sampleU(gx, gy),
                vy: this.sampleV(gx, gy),
            }
        }

        samplePressure(wx, wy)
        {
            const gx = wx / this.cellSize
            const gy = wy / this.cellSize
            return this.sampleScalar(this.p, gx, gy) / this.lastDt
        }

        advectVelocity(dt)
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const damp = this.openOutlet ? 1.0 : 0.996
            const halfDt = 0.5 * dt
            const u = this.u
            const v = this.v
            const uNext = this.uNext
            const vNext = this.vNext
            const solid = this.solid
            const nx1 = nx - 1
            const ny1 = ny - 1
            const ny2 = ny - 2
            const nx2 = nx - 2

            // Advect interior u faces at (i, j + 0.5).
            for (let j = 0; j < ny; j++)
            {
                const y = j + 0.5
                const row = j * stride
                const cellRow = j * nx
                for (let i = 1; i < nx; i++)
                {
                    if (solid[cellRow + i - 1] !== 0 || solid[cellRow + i] !== 0)
                    {
                        uNext[row + i] = 0
                        continue
                    }
                    const u0 = u[row + i]
                    const vx0 = i - 0.5
                    const vi0 = vx0 >= nx1 ? nx2 : vx0 | 0
                    const vy0 = y
                    const vj0 = vy0 >= ny ? ny1 : vy0 | 0
                    const vtx = vx0 - vi0
                    const vty = vy0 - vj0
                    const vr0 = vj0 * nx + vi0
                    const vr1 = vr0 + nx
                    const v0 = (v[vr0] * (1 - vtx) + v[vr0 + 1] * vtx) * (1 - vty) +
                               (v[vr1] * (1 - vtx) + v[vr1 + 1] * vtx) * vty

                    const mx = i - halfDt * u0
                    const my = y - halfDt * v0

                    // Midpoint sampleU(mx, my)
                    const mcx = mx < 0 ? 0 : mx > nx ? nx : mx
                    const mcy = my - 0.5 < 0 ? 0 : my - 0.5 > ny1 ? ny1 : my - 0.5
                    const mi0 = mcx >= nx ? nx1 : mcx | 0
                    const mj0 = mcy >= ny1 ? ny2 : mcy | 0
                    const mtx = mcx - mi0
                    const mty = mcy - mj0
                    const mr0 = mj0 * stride + mi0
                    const mr1 = mr0 + stride
                    const um = (u[mr0] * (1 - mtx) + u[mr0 + 1] * mtx) * (1 - mty) +
                               (u[mr1] * (1 - mtx) + u[mr1 + 1] * mtx) * mty

                    // Midpoint sampleV(mx, my)
                    const vcx = mx - 0.5 < 0 ? 0 : mx - 0.5 > nx1 ? nx1 : mx - 0.5
                    const vcy = my < 0 ? 0 : my > ny ? ny : my
                    const svi0 = vcx >= nx1 ? nx2 : vcx | 0
                    const svj0 = vcy >= ny ? ny1 : vcy | 0
                    const svtx = vcx - svi0
                    const svty = vcy - svj0
                    const svr0 = svj0 * nx + svi0
                    const svr1 = svr0 + nx
                    const vm = (v[svr0] * (1 - svtx) + v[svr0 + 1] * svtx) * (1 - svty) +
                               (v[svr1] * (1 - svtx) + v[svr1 + 1] * svtx) * svty

                    const sx = i - dt * um
                    const sy = y - dt * vm
                    const si = sx < 0 ? 0 : sx >= nx ? nx1 : sx | 0
                    const sj = sy < 0 ? 0 : sy >= ny ? ny1 : sy | 0
                    if (solid[sj * nx + si] !== 0)
                    {
                        uNext[row + i] = 0
                    }
                    else
                    {
                        const scx = sx < 0 ? 0 : sx > nx ? nx : sx
                        const scy = sy - 0.5 < 0 ? 0 : sy - 0.5 > ny1 ? ny1 : sy - 0.5
                        const si0 = scx >= nx ? nx1 : scx | 0
                        const sj0 = scy >= ny1 ? ny2 : scy | 0
                        const stx = scx - si0
                        const sty = scy - sj0
                        const sr0 = sj0 * stride + si0
                        const sr1 = sr0 + stride
                        uNext[row + i] = ((u[sr0] * (1 - stx) + u[sr0 + 1] * stx) * (1 - sty) +
                                          (u[sr1] * (1 - stx) + u[sr1 + 1] * stx) * sty) * damp
                    }
                }

                // Preserve outlet face cleanly (zero-gradient outflow) when open.
                if (this.openOutlet)
                {
                    uNext[row + nx] = solid[cellRow + nx1] === 0 ? uNext[row + nx1] : 0
                }
            }

            // Advect interior v faces at (i + 0.5, j).
            for (let j = 1; j < ny; j++)
            {
                const row = j * nx
                const prevRow = (j - 1) * nx
                for (let i = 0; i < nx; i++)
                {
                    if (solid[prevRow + i] !== 0 || solid[row + i] !== 0)
                    {
                        vNext[row + i] = 0
                        continue
                    }
                    const x = i + 0.5
                    const v0 = v[row + i]

                    const ucy = j - 0.5
                    const ui0 = i
                    const uj0 = ucy >= ny1 ? ny2 : ucy | 0
                    const utx = 0.5
                    const uty = ucy - uj0
                    const ur0 = uj0 * stride + ui0
                    const ur1 = ur0 + stride
                    const u0 = (u[ur0] * (1 - utx) + u[ur0 + 1] * utx) * (1 - uty) +
                               (u[ur1] * (1 - utx) + u[ur1 + 1] * utx) * uty

                    const mx = x - halfDt * u0
                    const my = j - halfDt * v0

                    const mcx = mx < 0 ? 0 : mx > nx ? nx : mx
                    const mcy = my - 0.5 < 0 ? 0 : my - 0.5 > ny1 ? ny1 : my - 0.5
                    const mi0 = mcx >= nx ? nx1 : mcx | 0
                    const mj0 = mcy >= ny1 ? ny2 : mcy | 0
                    const mtx = mcx - mi0
                    const mty = mcy - mj0
                    const mr0 = mj0 * stride + mi0
                    const mr1 = mr0 + stride
                    const um = (u[mr0] * (1 - mtx) + u[mr0 + 1] * mtx) * (1 - mty) +
                               (u[mr1] * (1 - mtx) + u[mr1 + 1] * mtx) * mty

                    const vcx = mx - 0.5 < 0 ? 0 : mx - 0.5 > nx1 ? nx1 : mx - 0.5
                    const vcy = my < 0 ? 0 : my > ny ? ny : my
                    const svi0 = vcx >= nx1 ? nx2 : vcx | 0
                    const svj0 = vcy >= ny ? ny1 : vcy | 0
                    const svtx = vcx - svi0
                    const svty = vcy - svj0
                    const svr0 = svj0 * nx + svi0
                    const svr1 = svr0 + nx
                    const vm = (v[svr0] * (1 - svtx) + v[svr0 + 1] * svtx) * (1 - svty) +
                               (v[svr1] * (1 - svtx) + v[svr1 + 1] * svtx) * svty

                    const sx = x - dt * um
                    const sy = j - dt * vm
                    const si = sx < 0 ? 0 : sx >= nx ? nx1 : sx | 0
                    const sj = sy < 0 ? 0 : sy >= ny ? ny1 : sy | 0
                    if (solid[sj * nx + si] !== 0)
                    {
                        vNext[row + i] = 0
                    }
                    else
                    {
                        const scx = sx - 0.5 < 0 ? 0 : sx - 0.5 > nx1 ? nx1 : sx - 0.5
                        const scy = sy < 0 ? 0 : sy > ny ? ny : sy
                        const si0 = scx >= nx1 ? nx2 : scx | 0
                        const sj0 = scy >= ny ? ny1 : scy | 0
                        const stx = scx - si0
                        const sty = scy - sj0
                        const sr0 = sj0 * nx + si0
                        const sr1 = sr0 + nx
                        vNext[row + i] = ((v[sr0] * (1 - stx) + v[sr0 + 1] * stx) * (1 - sty) +
                                          (v[sr1] * (1 - stx) + v[sr1 + 1] * stx) * sty) * damp
                    }
                }
            }

            this.u = uNext
            this.uNext = u
            this.v = vNext
            this.vNext = v

            this.applyBoundaries()
        }

        computeCurl()
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const solid = this.solid
            const curl = this.curl
            const u = this.u
            const v = this.v
            curl.fill(0)

            for (let j = 1; j < ny - 1; j++)
            {
                const row = j * nx
                const prevU = (j - 1) * stride
                const nextU = (j + 1) * stride
                for (let i = 1; i < nx - 1; i++)
                {
                    const idx = row + i
                    if (
                        solid[idx] !== 0 ||
                        solid[idx - 1] !== 0 ||
                        solid[idx + 1] !== 0 ||
                        solid[idx - nx] !== 0 ||
                        solid[idx + nx] !== 0
                    )
                    {
                        continue
                    }
                    const dvdx = 0.25 * (
                        (v[idx + 1] + v[idx + nx + 1]) -
                        (v[idx - 1] + v[idx + nx - 1])
                    )
                    const dudy = 0.25 * (
                        (u[nextU + i] + u[nextU + i + 1]) -
                        (u[prevU + i] + u[prevU + i + 1])
                    )
                    curl[idx] = dvdx - dudy
                }
            }
        }

        applyVorticityConfinement(dt)
        {
            if (this.vorticityStrength <= 0)
            {
                return
            }
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const scaleFactor = this.vorticityStrength * dt
            const solid = this.solid
            const curl = this.curl
            const u = this.u
            const v = this.v

            for (let j = 2; j < ny - 2; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 2; i < nx - 2; i++)
                {
                    const idx = row + i
                    if (
                        solid[idx] !== 0 ||
                        solid[idx - 1] !== 0 ||
                        solid[idx + 1] !== 0 ||
                        solid[idx - nx] !== 0 ||
                        solid[idx + nx] !== 0
                    )
                    {
                        continue
                    }
                    const cL = Math.abs(curl[idx - 1])
                    const cR = Math.abs(curl[idx + 1])
                    const cT = Math.abs(curl[idx - nx])
                    const cB = Math.abs(curl[idx + nx])
                    const gx = 0.5 * (cR - cL)
                    const gy = 0.5 * (cB - cT)
                    const len = Math.hypot(gx, gy)
                    if (len < 1e-5)
                    {
                        continue
                    }
                    const w = curl[idx] / len
                    const fx = gy * w * scaleFactor
                    const fy = -gx * w * scaleFactor

                    u[uRow + i] += 0.5 * fx
                    u[uRow + i + 1] += 0.5 * fx
                    v[idx] += 0.5 * fy
                    v[idx + nx] += 0.5 * fy
                }
            }
            this.applyBoundaries()
        }

        project(iterations = this.sorIterations)
        {
            this.applyBoundaries()
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const omega = this.sorOmega
            const open = this.openOutlet
            const u = this.u
            const v = this.v
            const p = this.p
            const div = this.div
            const solid = this.solid
            const invDenom = this.invDenom
            const nx1 = nx - 1
            const ny1 = ny - 1

            // Compute divergence on every fluid cell and clear solid pressures.
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 0; i < nx; i++)
                {
                    const idx = row + i
                    if (solid[idx] !== 0)
                    {
                        div[idx] = 0
                        p[idx] = 0
                        continue
                    }
                    div[idx] = (u[uRow + i + 1] - u[uRow + i]) + (v[idx + nx] - v[idx])
                }
            }

            // Forward Gauss-Seidel SOR sweep.
            // Solid neighbors always have p === 0, so interior fluid cells need zero neighbor branches.
            for (let iter = 0; iter < iterations; iter++)
            {
                // Top border row j = 0.
                for (let i = 0; i < nx; i++)
                {
                    const inv = invDenom[i]
                    if (inv > 0)
                    {
                        const pL = i > 0 ? p[i - 1] : 0
                        const pR = i < nx1 ? p[i + 1] : 0
                        const target = (pL + pR + p[i + nx] - div[i]) * inv
                        p[i] += omega * (target - p[i])
                    }
                }
                // Interior rows j = 1 .. ny - 2.
                for (let j = 1; j < ny1; j++)
                {
                    const row = j * nx
                    const inv0 = invDenom[row]
                    if (inv0 > 0)
                    {
                        const target = (p[row + 1] + p[row - nx] + p[row + nx] - div[row]) * inv0
                        p[row] += omega * (target - p[row])
                    }
                    for (let i = 1; i < nx1; i++)
                    {
                        const idx = row + i
                        const inv = invDenom[idx]
                        if (inv > 0)
                        {
                            const target = (p[idx - 1] + p[idx + 1] + p[idx - nx] + p[idx + nx] - div[idx]) * inv
                            p[idx] += omega * (target - p[idx])
                        }
                    }
                    const endIdx = row + nx1
                    const invEnd = invDenom[endIdx]
                    if (invEnd > 0)
                    {
                        const target = (p[endIdx - 1] + p[endIdx - nx] + p[endIdx + nx] - div[endIdx]) * invEnd
                        p[endIdx] += omega * (target - p[endIdx])
                    }
                }
                // Bottom border row j = ny - 1.
                const botRow = ny1 * nx
                for (let i = 0; i < nx; i++)
                {
                    const idx = botRow + i
                    const inv = invDenom[idx]
                    if (inv > 0)
                    {
                        const pL = i > 0 ? p[idx - 1] : 0
                        const pR = i < nx1 ? p[idx + 1] : 0
                        const target = (pL + pR + p[idx - nx] - div[idx]) * inv
                        p[idx] += omega * (target - p[idx])
                    }
                }
            }

            // Closed tanks have Neumann boundaries everywhere; remove constant pressure offset.
            if (!open)
            {
                let sum = 0
                let count = 0
                for (let idx = 0; idx < nx * ny; idx++)
                {
                    if (solid[idx] === 0)
                    {
                        sum += p[idx]
                        count++
                    }
                }
                if (count > 0)
                {
                    const mean = sum / count
                    for (let idx = 0; idx < nx * ny; idx++)
                    {
                        if (solid[idx] === 0)
                        {
                            p[idx] -= mean
                        }
                    }
                }
            }

            // Subtract pressure gradient from fluid faces.
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 1; i < nx; i++)
                {
                    if (solid[row + i - 1] === 0 && solid[row + i] === 0)
                    {
                        u[uRow + i] -= p[row + i] - p[row + i - 1]
                    }
                }
                if (open && solid[row + nx1] === 0)
                {
                    u[uRow + nx] -= 0 - p[row + nx1]
                }
            }

            for (let j = 1; j < ny; j++)
            {
                const row = j * nx
                const prevRow = (j - 1) * nx
                for (let i = 0; i < nx; i++)
                {
                    if (solid[prevRow + i] === 0 && solid[row + i] === 0)
                    {
                        v[row + i] -= p[row + i] - p[prevRow + i]
                    }
                }
            }

            this.applyBoundaries()
        }

        // Combined Clamped MacCormack advection for both dyeA and dyeB in one trace pass.
        advectDyesMacCormack(dt, decay)
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const halfDt = 0.5 * dt
            const u = this.u
            const v = this.v
            const solid = this.solid
            const dyeA = this.dyeA
            const dyeB = this.dyeB
            const hatA = this.hatA
            const hatB = this.hatB
            const backA = this.backA
            const backB = this.backB
            const minA = this.minA
            const maxA = this.maxA
            const minB = this.minB
            const maxB = this.maxB
            const nx1 = nx - 1
            const ny1 = ny - 1
            const nx2 = nx - 2
            const ny2 = ny - 2

            // Pass 1: forward RK2 semi-Lagrangian trace for both dye channels.
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                const y = j + 0.5
                for (let i = 0; i < nx; i++)
                {
                    const idx = row + i
                    if (solid[idx] !== 0)
                    {
                        hatA[idx] = 0
                        hatB[idx] = 0
                        minA[idx] = -1
                        continue
                    }
                    const x = i + 0.5
                    const u0 = 0.5 * (u[uRow + i] + u[uRow + i + 1])
                    const v0 = 0.5 * (v[idx] + v[idx + nx])
                    const mx = x - halfDt * u0
                    const my = y - halfDt * v0

                    // Midpoint velocity
                    const mcx = mx < 0 ? 0 : mx > nx ? nx : mx
                    const mcy = my - 0.5 < 0 ? 0 : my - 0.5 > ny1 ? ny1 : my - 0.5
                    const mi0 = mcx >= nx ? nx1 : mcx | 0
                    const mj0 = mcy >= ny1 ? ny2 : mcy | 0
                    const mtx = mcx - mi0
                    const mty = mcy - mj0
                    const mr0 = mj0 * stride + mi0
                    const mr1 = mr0 + stride
                    const um = (u[mr0] * (1 - mtx) + u[mr0 + 1] * mtx) * (1 - mty) +
                               (u[mr1] * (1 - mtx) + u[mr1 + 1] * mtx) * mty

                    const vcx = mx - 0.5 < 0 ? 0 : mx - 0.5 > nx1 ? nx1 : mx - 0.5
                    const vcy = my < 0 ? 0 : my > ny ? ny : my
                    const vi0 = vcx >= nx1 ? nx2 : vcx | 0
                    const vj0 = vcy >= ny ? ny1 : vcy | 0
                    const vtx = vcx - vi0
                    const vty = vcy - vj0
                    const vr0 = vj0 * nx + vi0
                    const vr1 = vr0 + nx
                    const vm = (v[vr0] * (1 - vtx) + v[vr0 + 1] * vtx) * (1 - vty) +
                               (v[vr1] * (1 - vtx) + v[vr1 + 1] * vtx) * vty

                    const sx = x - dt * um
                    const sy = y - dt * vm
                    const cx = sx - 0.5 < 0 ? 0 : sx - 0.5 > nx1 ? nx1 : sx - 0.5
                    const cy = sy - 0.5 < 0 ? 0 : sy - 0.5 > ny1 ? ny1 : sy - 0.5
                    const i0 = cx >= nx1 ? nx2 : cx | 0
                    const j0 = cy >= ny1 ? ny2 : cy | 0
                    const tx = cx - i0
                    const ty = cy - j0

                    const k00 = j0 * nx + i0
                    const k10 = k00 + 1
                    const k01 = k00 + nx
                    const k11 = k01 + 1

                    const s00 = solid[k00] !== 0
                    const s10 = solid[k10] !== 0
                    const s01 = solid[k01] !== 0
                    const s11 = solid[k11] !== 0

                    if (s00 || s10 || s01 || s11)
                    {
                        const w00 = s00 ? 0 : (1 - tx) * (1 - ty)
                        const w10 = s10 ? 0 : tx * (1 - ty)
                        const w01 = s01 ? 0 : (1 - tx) * ty
                        const w11 = s11 ? 0 : tx * ty
                        const wSum = w00 + w10 + w01 + w11
                        if (wSum > 1e-4)
                        {
                            hatA[idx] = (dyeA[k00] * w00 + dyeA[k10] * w10 + dyeA[k01] * w01 + dyeA[k11] * w11) / wSum
                            hatB[idx] = (dyeB[k00] * w00 + dyeB[k10] * w10 + dyeB[k01] * w01 + dyeB[k11] * w11) / wSum
                        }
                        else
                        {
                            hatA[idx] = dyeA[idx]
                            hatB[idx] = dyeB[idx]
                        }
                        minA[idx] = -1
                        continue
                    }

                    const a00 = dyeA[k00]
                    const a10 = dyeA[k10]
                    const a01 = dyeA[k01]
                    const a11 = dyeA[k11]
                    hatA[idx] = (a00 * (1 - tx) + a10 * tx) * (1 - ty) + (a01 * (1 - tx) + a11 * tx) * ty
                    minA[idx] = Math.min(a00, a10, a01, a11)
                    maxA[idx] = Math.max(a00, a10, a01, a11)

                    const b00 = dyeB[k00]
                    const b10 = dyeB[k10]
                    const b01 = dyeB[k01]
                    const b11 = dyeB[k11]
                    hatB[idx] = (b00 * (1 - tx) + b10 * tx) * (1 - ty) + (b01 * (1 - tx) + b11 * tx) * ty
                    minB[idx] = Math.min(b00, b10, b01, b11)
                    maxB[idx] = Math.max(b00, b10, b01, b11)
                }
            }

            // Pass 2: backward trace from hatA & hatB.
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                const y = j + 0.5
                for (let i = 0; i < nx; i++)
                {
                    const idx = row + i
                    if (minA[idx] < 0)
                    {
                        continue
                    }
                    const x = i + 0.5
                    const u0 = 0.5 * (u[uRow + i] + u[uRow + i + 1])
                    const v0 = 0.5 * (v[idx] + v[idx + nx])
                    const mx = x + halfDt * u0
                    const my = y + halfDt * v0

                    const mcx = mx < 0 ? 0 : mx > nx ? nx : mx
                    const mcy = my - 0.5 < 0 ? 0 : my - 0.5 > ny1 ? ny1 : my - 0.5
                    const mi0 = mcx >= nx ? nx1 : mcx | 0
                    const mj0 = mcy >= ny1 ? ny2 : mcy | 0
                    const mtx = mcx - mi0
                    const mty = mcy - mj0
                    const mr0 = mj0 * stride + mi0
                    const mr1 = mr0 + stride
                    const um = (u[mr0] * (1 - mtx) + u[mr0 + 1] * mtx) * (1 - mty) +
                               (u[mr1] * (1 - mtx) + u[mr1 + 1] * mtx) * mty

                    const vcx = mx - 0.5 < 0 ? 0 : mx - 0.5 > nx1 ? nx1 : mx - 0.5
                    const vcy = my < 0 ? 0 : my > ny ? ny : my
                    const vi0 = vcx >= nx1 ? nx2 : vcx | 0
                    const vj0 = vcy >= ny ? ny1 : vcy | 0
                    const vtx = vcx - vi0
                    const vty = vcy - vj0
                    const vr0 = vj0 * nx + vi0
                    const vr1 = vr0 + nx
                    const vm = (v[vr0] * (1 - vtx) + v[vr0 + 1] * vtx) * (1 - vty) +
                               (v[vr1] * (1 - vtx) + v[vr1 + 1] * vtx) * vty

                    const fx = x + dt * um
                    const fy = y + dt * vm
                    const cx = fx - 0.5 < 0 ? 0 : fx - 0.5 > nx1 ? nx1 : fx - 0.5
                    const cy = fy - 0.5 < 0 ? 0 : fy - 0.5 > ny1 ? ny1 : fy - 0.5
                    const i0 = cx >= nx1 ? nx2 : cx | 0
                    const j0 = cy >= ny1 ? ny2 : cy | 0
                    const tx = cx - i0
                    const ty = cy - j0
                    const r0 = j0 * nx + i0
                    const r1 = r0 + nx

                    backA[idx] = (hatA[r0] * (1 - tx) + hatA[r0 + 1] * tx) * (1 - ty) +
                                 (hatA[r1] * (1 - tx) + hatA[r1 + 1] * tx) * ty
                    backB[idx] = (hatB[r0] * (1 - tx) + hatB[r0 + 1] * tx) * (1 - ty) +
                                 (hatB[r1] * (1 - tx) + hatB[r1 + 1] * tx) * ty
                }
            }

            // Combine with clamping and decay.
            for (let idx = 0; idx < nx * ny; idx++)
            {
                if (solid[idx] !== 0)
                {
                    dyeA[idx] = 0
                    dyeB[idx] = 0
                    continue
                }
                const loA = minA[idx]
                let vA = hatA[idx]
                let vB = hatB[idx]
                if (loA >= 0)
                {
                    vA = clampVal(vA + 0.5 * (dyeA[idx] - backA[idx]), loA, maxA[idx])
                    vB = clampVal(vB + 0.5 * (dyeB[idx] - backB[idx]), minB[idx], maxB[idx])
                }
                dyeA[idx] = clampVal(vA * decay, 0, 1)
                dyeB[idx] = clampVal(vB * decay, 0, 1)
            }
        }

        stepTracers(dt)
        {
            const maxX = this.nx * this.cellSize
            const maxY = this.ny * this.cellSize
            const scalePx = this.cellSize * dt
            const open = this.openOutlet

            for (let i = 0; i < this.tracers.length; i++)
            {
                const tr = this.tracers[i]
                tr.px = tr.x
                tr.py = tr.y
                const vel = this.sampleVelocity(tr.x, tr.y)
                tr.x += vel.vx * scalePx
                tr.y += vel.vy * scalePx
                tr.age++

                const ci = Math.floor(tr.x / this.cellSize)
                const cj = Math.floor(tr.y / this.cellSize)
                const out = tr.x < 0 || tr.x >= maxX || tr.y < 0 || tr.y >= maxY
                const hitSolid = !out && this.solid[cj * this.nx + ci] !== 0

                if (out || hitSolid || tr.age >= tr.maxAge)
                {
                    if (open && tr.x >= maxX)
                    {
                        tr.x = 2 + (i % 8)
                        tr.y = ((tr.y + i * 17) % (maxY - 24)) + 12
                    }
                    else
                    {
                        const seed = (i * 197 + tr.age * 31) % 997
                        tr.x = open ? (seed % 18) + 4 : ((seed * 37) % (maxX - 16)) + 8
                        tr.y = ((seed * 53) % (maxY - 16)) + 8
                    }
                    tr.px = tr.x
                    tr.py = tr.y
                    tr.age = 0
                }
            }
        }

        step(dt = 1 / 60)
        {
            this.lastDt = dt
            this.injectSmoke()
            this.advectVelocity(dt)
            this.computeCurl()
            this.applyVorticityConfinement(dt)
            this.project()

            const decay = this.openOutlet ? 0.9986 : 0.9965
            this.advectDyesMacCormack(dt, decay)
            this.computeCurl()
            this.stepTracers(dt)
        }

        addImpulse(wx, wy, vx, vy, radiusPx = 36, amountA = 0, amountB = 0)
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            const gx = wx / this.cellSize
            const gy = wy / this.cellSize
            const radCells = radiusPx / this.cellSize
            const radSq = radCells * radCells

            const i0 = Math.max(0, Math.floor(gx - radCells - 1))
            const i1 = Math.min(nx - 1, Math.ceil(gx + radCells + 1))
            const j0 = Math.max(0, Math.floor(gy - radCells - 1))
            const j1 = Math.min(ny - 1, Math.ceil(gy + radCells + 1))

            for (let j = j0; j <= j1; j++)
            {
                const dy = j + 0.5 - gy
                const row = j * nx
                const uRow = j * stride
                for (let i = i0; i <= i1; i++)
                {
                    const idx = row + i
                    if (this.solid[idx] !== 0)
                    {
                        continue
                    }
                    const dx = i + 0.5 - gx
                    const d2 = dx * dx + dy * dy
                    if (d2 > radSq)
                    {
                        continue
                    }
                    const weight = Math.exp(-d2 / (0.45 * radSq))
                    if (amountA > 0)
                    {
                        this.dyeA[idx] = Math.min(1, this.dyeA[idx] + amountA * weight)
                    }
                    if (amountB > 0)
                    {
                        this.dyeB[idx] = Math.min(1, this.dyeB[idx] + amountB * weight)
                    }
                    if (i > 0 && this.solid[idx - 1] === 0)
                    {
                        this.u[uRow + i] += vx * weight
                    }
                    if (j > 0 && this.solid[idx - nx] === 0)
                    {
                        this.v[idx] += vy * weight
                    }
                }
            }
        }

        // Integrate pressure over all fluid faces adjacent to interactive bodies (solid >= 2).
        computeForces()
        {
            const nx = this.nx
            const ny = this.ny
            const invDt = 1 / (this.lastDt || 1 / 60)
            let fx = 0
            let fy = 0
            let sumX = 0
            let sumY = 0
            let cellCount = 0
            let minJ = ny
            let maxJ = -1

            for (let j = 1; j < ny - 1; j++)
            {
                const row = j * nx
                for (let i = 1; i < nx - 1; i++)
                {
                    const idx = row + i
                    if (this.solid[idx] < 2)
                    {
                        continue
                    }
                    sumX += (i + 0.5) * this.cellSize
                    sumY += (j + 0.5) * this.cellSize
                    cellCount++
                    if (j < minJ) minJ = j
                    if (j > maxJ) maxJ = j

                    if (this.solid[idx - 1] === 0) fx += this.p[idx - 1] * invDt
                    if (this.solid[idx + 1] === 0) fx -= this.p[idx + 1] * invDt
                    if (this.solid[idx - nx] === 0) fy += this.p[idx - nx] * invDt
                    if (this.solid[idx + nx] === 0) fy -= this.p[idx + nx] * invDt
                }
            }

            const drag = fx
            const lift = -fy
            const inflow = this.inflowSpeed()
            const refSpan = Math.max(12, cellCount > 0 ? Math.max(maxJ - minJ + 1, 18) : 20)
            const q = 0.5 * inflow * inflow * refSpan
            const cl = q > 1 ? lift / q : 0
            const cd = q > 1 ? drag / q : 0

            return {
                lift,
                drag,
                cl,
                cd,
                centerX: cellCount > 0 ? sumX / cellCount : nx * this.cellSize * 0.5,
                centerY: cellCount > 0 ? sumY / cellCount : ny * this.cellSize * 0.5,
                cellCount,
            }
        }

        maxDivergence()
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            let maxDiv = 0
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 0; i < nx; i++)
                {
                    if (this.solid[row + i] !== 0)
                    {
                        continue
                    }
                    const d = Math.abs(
                        (this.u[uRow + i + 1] - this.u[uRow + i]) +
                        (this.v[row + i + nx] - this.v[row + i])
                    )
                    if (d > maxDiv) maxDiv = d
                }
            }
            return maxDiv
        }

        rmsDivergence()
        {
            const nx = this.nx
            const ny = this.ny
            const stride = nx + 1
            let sumSq = 0
            let count = 0
            for (let j = 0; j < ny; j++)
            {
                const row = j * nx
                const uRow = j * stride
                for (let i = 0; i < nx; i++)
                {
                    if (this.solid[row + i] !== 0)
                    {
                        continue
                    }
                    const d =
                        (this.u[uRow + i + 1] - this.u[uRow + i]) +
                        (this.v[row + i + nx] - this.v[row + i])
                    sumSq += d * d
                    count++
                }
            }
            return count > 0 ? Math.sqrt(sumSq / count) : 0
        }
    }

    return {
        BASE_WIND,
        FluidSim,
    }
})
