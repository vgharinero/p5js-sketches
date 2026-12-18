// A little print shop for the static part of each chart. Work at canvas
// resolution so the grain is the same size on a moon and in deep space.
function makeSkyArt()
{
    let seed = 1879
    function roll()
    {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        return seed / 4294967296
    }

    const values = Float32Array.from({ length: 65536 }, roll)
    function cloud(x, y)
    {
        const ix = Math.floor(x)
        const iy = Math.floor(y)
        const a = (iy & 255) * 256
        const b = ((iy + 1) & 255) * 256
        const i = ix & 255
        const j = (ix + 1) & 255
        let u = x - ix
        let v = y - iy
        u *= u * (3 - 2 * u)
        v *= v * (3 - 2 * v)
        return (values[a + i] * (1 - u) + values[a + j] * u) * (1 - v) +
            (values[b + i] * (1 - u) + values[b + j] * u) * v
    }

    function mist(x, y)
    {
        return cloud(x, y) * 0.5 + cloud(y * 2.2, x * 2.2) * 0.25 +
            cloud(x * 5, y * 5) * 0.15 + cloud(x * 13, y * 13) * 0.1
    }

    const sky = document.createElement('canvas')
    sky.width = Orbit.BOUNDS.w
    sky.height = Orbit.BOUNDS.h
    const ctx = sky.getContext('2d')
    const plate = ctx.createImageData(sky.width, sky.height)
    const ink = plate.data
    for (let y = 0; y < sky.height; y++)
    {
        for (let x = 0; x < sky.width; x++)
        {
            const i = (x + y * sky.width) * 4
            const broad = mist(x / 185, y / 142)
            const haze = mist(x / 92 + broad * 3, y / 88 + broad * 3)
            const vein = (y + x * 0.45 - 512) / 170 + broad * 2 - 1
            const gas = Math.exp(-vein * vein) * haze * haze
            const dust = (roll() - 0.5) * (7 + 18 * gas)
            const dusk = (y / sky.height) ** 5
            ink[i] = 6 + broad * 11 + gas * 12 + dusk * 49 + dust
            ink[i + 1] = 10 + broad * 24 + gas * 111 + dusk * 23 + dust
            ink[i + 2] = 26 + broad * 38 + gas * 119 + dusk * 38 + dust
            ink[i + 3] = 255
        }
    }
    ctx.putImageData(plate, 0, 0)
    for (let i = 0; i < 2450; i++)
    {
        const x = roll() * sky.width
        const y = roll() * sky.height
        const r = 0.25 + roll() ** 6 * 1.1
        ctx.globalAlpha = 0.15 + roll() * 0.75
        ctx.fillStyle = ['#98e3ff', '#fff9dc', '#efb992'][i % 3]
        if (i % 59 === 0)
        {
            sparkle(ctx, x, y, 2 + roll() * 3.5)
        }
        else
        {
            ctx.fillRect(x, y, r, r)
        }
    }
    ctx.globalAlpha = 1
    horizon(ctx, roll, cloud)
    // Render each material just once at the largest radius used by a chart.
    // Switching charts then needs only scaled blits and a few ring strokes.
    const globes = new Map()
    for (const kind of ['amber', 'ice', 'violet'])
    {
        const planets = Charts.flatMap(chart => chart.planets).filter(planet => planet.kind === kind)
        const radius = Math.max(...planets.map(planet => planet.r))
        globes.set(kind, makeGlobe(kind, radius, mist, cloud))
    }
    return function printChart(field)
    {
        const sheet = sky.cloneNode()
        const paper = sheet.getContext('2d')
        paper.drawImage(sky, 0, 0)
        for (const planet of field.planets)
        {
            paintPlanet(paper, planet, globes.get(planet.kind))
        }
        return sheet
    }
}

function sparkle(ctx, x, y, r)
{
    ctx.beginPath()
    ctx.moveTo(x, y - r)
    for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]])
    {
        ctx.quadraticCurveTo(x, y, x + a * r, y + b * r)
    }
    ctx.fill()
}

function halo(ctx, x, y, r, glow)
{
    const light = ctx.createRadialGradient(x, y, 0, x, y, r)
    light.addColorStop(0, glow)
    light.addColorStop(1, glow.slice(0, 7) + '00')
    ctx.fillStyle = light
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// Broken mountain silhouettes and an observatory on the near ridge.
function horizon(ctx, roll, cloud)
{
    const ridge = ctx.createLinearGradient(0, 528, 0, 600)
    ridge.addColorStop(0, '#ff967e00')
    ridge.addColorStop(1, '#ff987895')
    ctx.fillStyle = ridge
    ctx.fillRect(0, 528, 960, 72)
    for (let layer = 0; layer < 3; layer++)
    {
        if (layer === 2)
        {
            halo(ctx, 883, 539, 59, '#ff93714d')
        }
        ctx.fillStyle = ['#503a56', '#29243e', '#0a1023'][layer]
        ctx.beginPath()
        ctx.moveTo(0, 600)
        for (let x = 0; x <= 960; x++)
        {
            const edge = Math.abs((x - 480) / 480) ** 4
            const rough = cloud(x * 0.021, layer + 6) * 18 + cloud(x * 0.1, layer) * 5 + roll() * 3
            const hill = Math.max(0, 1 - Math.abs(x - 883) / 88)
            const y = 581 + layer * 12 - edge * 40 - rough - hill * (layer === 2 ? 41 : 20)
            ctx.lineTo(x, y)
        }
        ctx.lineTo(960, 600)
        ctx.fill()
    }

    ctx.fillStyle = '#0a1023'
    ctx.beginPath()
    ctx.arc(883, 534, 15, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(866, 533, 34, 29)
    ctx.fillRect(860, 544, 47, 19)
    ctx.fillRect(909, 516, 1, 46)
    ctx.fillRect(905, 522, 9, 1)
    ctx.save()
    ctx.translate(883, 533)
    ctx.rotate(-0.88)
    ctx.fillRect(-3, -25, 6, 18)
    ctx.fillRect(-4, -25, 8, 2)
    ctx.restore()
    ctx.fillStyle = '#ffbc73'
    ctx.fillRect(866, 548, 4, 3)
    ctx.fillRect(873, 548, 4, 3)
    ctx.fillRect(880, 548, 4, 3)
    ctx.fillRect(909, 515, 2, 2)
    ctx.fillRect(867, 534, 17, 1)
}

function paintPlanet(ctx, planet, globe)
{
    const { x, y, r, kind } = planet
    const gas = kind === 'amber'
    const glow = { amber: '#ff8649', ice: '#4be2e9', violet: '#cc81e6' }[kind]
    halo(ctx, x, y, r * 1.65, glow + '77')
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(gas ? -0.31 : 0.42)
    if (gas)
    {
        paintRings(ctx, r, Math.PI)
    }

    ctx.drawImage(globe, -r, -r, r * 2, r * 2)
    if (gas)
    {
        paintRings(ctx, r, 0)
    }
    ctx.restore()
}

// Project a unit sphere, then light each surface normal from the upper left.
// Gas bands follow latitude. The rocky moons use crater rims with opposing
// light and shadow on their inner and outer walls.
function makeGlobe(kind, r, mist, cloud)
{
    const gas = kind === 'amber'
    const globe = document.createElement('canvas')
    globe.width = globe.height = r * 2
    const surface = globe.getContext('2d')
    const pixelsData = surface.createImageData(r * 2, r * 2)
    const ink = pixelsData.data
    const craters = kind === 'violet' ? [
        [-0.29, 0.19, 0.31], [0.14, -0.38, 0.17], [-0.53, -0.4, 0.14],
        [-0.24, -0.26, 0.085], [0.41, 0.4, 0.12], [-0.68, 0.01, 0.07],
        [-0.42, 0.61, 0.055], [-0.23, 0.63, 0.11], [0.35, -0.63, 0.08],
    ] : [
        [-0.52, -0.28, 0.24], [0.03, 0.36, 0.18], [-0.13, -0.56, 0.12],
        [-0.58, 0.36, 0.09], [-0.44, 0.56, 0.15], [0.38, -0.31, 0.21],
        [-0.06, 0.05, 0.06], [0.38, 0.18, 0.08], [-0.83, 0.06, 0.065],
    ]
    for (let j = 0; j < r * 2; j++)
    {
        for (let i = 0; i < r * 2; i++)
        {
            const u = (i + 0.5) / r - 1
            const v = (j + 0.5) / r - 1
            const z2 = 1 - u * u - v * v
            if (z2 <= 0)
            {
                continue
            }
            const z = Math.sqrt(z2)
            const direct = gas ? -0.46 * u - 0.81 * v + 0.36 * z : -0.86 * u - 0.35 * v + 0.36 * z
            let light = Math.max(0, Math.min(1, 0.29 + direct * 0.91))
            const grain = (cloud(i, j) - 0.5) * 23
            const relief = mist(4 * u, 4 * v)
            let pigment
            if (gas)
            {
                const latitude = v - 0.19 * z + 0.09 * relief + 0.03 * mist(10 * u, 13 * v)
                const bands = cloud(0.6 * u, latitude * 15) + 0.4 * cloud(u, latitude * 48)
                const stripe = bands * 0.86 + 0.14 * Math.sin(latitude * 72)
                pigment = [301, 62 + stripe * 139, 35 + stripe * 93]
                if (v > 0.28 * z && v < 0.39 * z)
                {
                    light *= 0.53
                }
            }
            else
            {
                let rock = relief * 0.6 + 0.58
                for (const [cx, cy, size] of craters)
                {
                    const dx = (u - cx) / size
                    const dy = (v - cy) / size
                    const d = dx * dx + dy * dy
                    if (d < 1.35)
                    {
                        rock += d < 0.84 ? -0.2 + dx * 0.31 : -dx * 0.36
                    }
                }
                pigment = (kind === 'ice' ? [95, 235, 237] : [221, 141, 249]).map(channel => channel * rock)
            }
            const rim = Math.pow(1 - z, 3) * (0.5 + light)
            const k = (j * r * 2 + i) * 4
            ink[k] = 22 + pigment[0] * light + rim * 208 + grain
            ink[k + 1] = 16 + pigment[1] * light + rim * 176 + grain
            ink[k + 2] = 46 + pigment[2] * light + rim * 129 + grain
            ink[k + 3] = Math.min(255, z2 * r * 150)
        }
    }
    surface.putImageData(pixelsData, 0, 0)
    return globe
}

function paintRings(ctx, r, start)
{
    ctx.save()
    ctx.scale(1, 0.235)
    for (const [radius, thickness, ink] of [
        [1.92, 0.009, '#ffdfaa9c'], [1.81, 0.025, '#ffbf86'], [1.73, 0.11, '#e58968'],
        [1.64, 0.05, '#ffd695'], [1.55, 0.09, '#ffe1a9'], [1.45, 0.08, '#c06f56'],
        [1.37, 0.016, '#ffc699'], [1.31, 0.03, '#ffbe7c77'],
    ])
    {
        ctx.strokeStyle = ink
        ctx.lineWidth = thickness * r
        ctx.beginPath()
        ctx.arc(0, 0, r * radius, start, start + Math.PI)
        ctx.stroke()
    }
    ctx.restore()
}
