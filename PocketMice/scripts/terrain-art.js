// Paints the ground from the world's lava map: rippled sand, cracked basalt,
// and a lit rim and cast shadow where the flow stands above the sand.
// Light comes from the top left. Painting only redraws the area that changed.
class TerrainArt
{
    constructor(world)
    {
        this.world = world
        this.width = world.width
        this.height = world.height
        this.canvas = document.createElement('canvas')
        this.canvas.width = this.width
        this.canvas.height = this.height
        this.context = this.canvas.getContext('2d')
        this.image = this.context.createImageData(this.width, this.height)
        this.field = new Float32Array(this.width * this.height)
        this.buildTextures()
        this.redraw({ x: 0, y: 0, right: this.width, bottom: this.height })
    }

    // Two full-size colour layers, one for sand and one for lava, blended later.
    buildTextures()
    {
        const { width, height } = this
        const { fbm, hash } = Simulation.makeNoise(7)
        const sandBase = Genetics.COLORS.sand
        const lavaBase = Genetics.COLORS.lava
        this.sand = new Uint8ClampedArray(width * height * 3)
        this.lava = new Uint8ClampedArray(width * height * 3)

        for (let y = 0; y < height; y++)
        {
            for (let x = 0; x < width; x++)
            {
                const i = (y * width + x) * 3
                const grain = hash(x, y) - 0.5

                // Sand: broad warm and cool patches, wind ripples lit from the top left, fine grain.
                const patch = fbm(x * 0.005, y * 0.005, 2) - 0.5
                const phase = x * 0.05 + y * 0.12 + fbm(x * 0.012, y * 0.012, 2) * 10
                const ripple = Math.sin(phase)
                const slope = Math.cos(phase)
                const sandLight = patch * 22 + ripple * 2.5 - slope * 4.5 + grain * 12
                this.sand[i] = sandBase[0] + sandLight + patch * 8
                this.sand[i + 1] = sandBase[1] + sandLight
                this.sand[i + 2] = sandBase[2] + sandLight - patch * 10

                // Lava: lumpy basalt with an embossed relief, polygonal cooling
                // cracks, gas bubbles and a faint rusty tint.
                const lump = fbm(x * 0.03, y * 0.03, 3)
                const relief = (lump - fbm((x - 1.5) * 0.03, (y - 1.5) * 0.03, 3)) * 420
                let lavaLight = (lump - 0.5) * 10 + relief + grain * 8
                // Warp the lookup so the crack polygons come out irregular.
                const warp = (fbm(x * 0.02 + 70, y * 0.02, 2) - 0.5) * 26
                const edge = this.crackDistance(x + warp, y - warp, hash)
                if (edge < 1)
                {
                    lavaLight -= 15 * (1 - edge)
                }
                else if (edge < 2.2)
                {
                    lavaLight += 3
                }
                if (hash(x + 9000, y) < 0.004)
                {
                    lavaLight -= 16
                }
                const rust = Math.max(0, fbm(x * 0.007 + 40, y * 0.007, 2) - 0.58) * 60
                this.lava[i] = lavaBase[0] + lavaLight + rust
                this.lava[i + 1] = lavaBase[1] + lavaLight + rust * 0.3
                this.lava[i + 2] = lavaBase[2] + lavaLight - rust * 0.2
            }
        }
    }

    // Distance from (x, y) to the nearest edge between Voronoi cells, which
    // traces the polygon cracks of cooled lava.
    crackDistance(x, y, hash)
    {
        const size = 42
        const cx = Math.floor(x / size)
        const cy = Math.floor(y / size)
        let f1 = Infinity
        let f2 = Infinity
        for (let j = -1; j <= 1; j++)
        {
            for (let i = -1; i <= 1; i++)
            {
                const px = (cx + i + 0.15 + hash(cx + i, cy + j + 500) * 0.7) * size
                const py = (cy + j + 0.15 + hash(cx + i + 500, cy + j) * 0.7) * size
                const d = Math.hypot(px - x, py - y)
                if (d < f1)
                {
                    f2 = f1
                    f1 = d
                }
                else if (d < f2)
                {
                    f2 = d
                }
            }
        }
        return (f2 - f1) / 2
    }

    fieldAt(x, y)
    {
        x = Math.max(0, Math.min(this.width - 1, x))
        y = Math.max(0, Math.min(this.height - 1, y))
        return this.field[y * this.width + x]
    }

    // Recomputes the pixels inside rect ({ x, y, right, bottom }).
    redraw(rect)
    {
        const { width, height, world } = this
        const pad = 6
        const x0 = Math.max(0, Math.floor(rect.x))
        const y0 = Math.max(0, Math.floor(rect.y))
        const x1 = Math.min(width, Math.ceil(rect.right))
        const y1 = Math.min(height, Math.ceil(rect.bottom))

        for (let y = Math.max(0, y0 - pad); y < Math.min(height, y1 + pad); y++)
        {
            for (let x = Math.max(0, x0 - pad); x < Math.min(width, x1 + pad); x++)
            {
                this.field[y * width + x] = world.lavaAt(x + 0.5, y + 0.5)
            }
        }

        const data = this.image.data
        for (let y = y0; y < y1; y++)
        {
            for (let x = x0; x < x1; x++)
            {
                const t = this.field[y * width + x]
                const i = (y * width + x) * 3
                let r = this.sand[i] + (this.lava[i] - this.sand[i]) * t
                let g = this.sand[i + 1] + (this.lava[i + 1] - this.sand[i + 1]) * t
                let b = this.sand[i + 2] + (this.lava[i + 2] - this.sand[i + 2]) * t

                // The flow is raised: it casts a shadow onto the sand below and
                // to the right, and its upper-left rim catches the light.
                const shadow = Math.max(0, this.fieldAt(x - 4, y - 5) - t)
                const rim = Math.max(0, t - this.fieldAt(x - 2, y - 2))
                const underside = Math.max(0, t - this.fieldAt(x + 2, y + 3))
                const darken = 1 - shadow * 0.32 - underside * 0.35
                r = r * darken + rim * 46
                g = g * darken + rim * 40
                b = b * darken + rim * 34

                const o = (y * width + x) * 4
                data[o] = r
                data[o + 1] = g
                data[o + 2] = b
                data[o + 3] = 255
            }
        }
        this.context.putImageData(this.image, 0, 0, x0, y0, x1 - x0, y1 - y0)
    }

    draw()
    {
        drawingContext.drawImage(this.canvas, 0, 0, width, height)
    }
}
