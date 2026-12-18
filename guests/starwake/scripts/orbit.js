// A shot is a short, immutable-in-use timeline. Scrubbing it drives both the
// dotted guide and the live comet, even when the browser misses a frame.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Orbit = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    const STEP = 1 / 120
    const COMET_RADIUS = 7
    const REACH = 30
    const SPEEDS = [225, 310, 400]
    const LIMIT = 7
    const BOUNDS = { w: 960, h: 600 }

    // Earliest entry along the displacement (dx, dy), in fractions of a step.
    // A separating contact must not reflect a second time on the next step.
    function entry(x, y, dx, dy, target, radius)
    {
        const rx = x - target.x
        const ry = y - target.y
        const c = rx * rx + ry * ry - radius * radius
        const b = rx * dx + ry * dy
        if (b >= 0)
        {
            return Infinity
        }
        const a = dx * dx + dy * dy
        const discriminant = b * b - a * c
        return discriminant < 0 ? Infinity : Math.max(0, c / (-b + Math.sqrt(discriminant)))
    }

    // Each planet specifies its surface gravity. Outside it, acceleration
    // falls as 1/r². Split the impulse around the drift (velocity Verlet).
    function kick(body, planets, dt)
    {
        for (const planet of planets)
        {
            const dx = planet.x - body.x
            const dy = planet.y - body.y
            const d2 = dx * dx + dy * dy
            const factor = planet.g * planet.r ** 2 * dt / (d2 * Math.sqrt(d2))
            body.vx += dx * factor
            body.vy += dy * factor
        }
    }

    function trace(field, bearing, speed)
    {
        const { planets, stars, origin } = field
        const angleRad = bearing * Math.PI / 180
        const body = { ...origin, vx: speed * Math.cos(angleRad), vy: speed * Math.sin(angleRad) }
        const samples = [{ ...origin, t: 0 }]
        const hits = []
        const rebounds = []
        const collected = new Set()

        function drift(dt, t)
        {
            const { x, y, vx, vy } = body
            const dx = vx * dt
            const dy = vy * dt
            const before = hits.length
            for (const star of stars)
            {
                if (collected.has(star))
                {
                    continue
                }
                const u = entry(x, y, dx, dy, star, REACH)
                if (u <= 1)
                {
                    collected.add(star)
                    hits.push({ star, t: t + u * dt })
                }
            }
            if (hits.length - before > 1)
            {
                hits.sort((a, b) => a.t - b.t)
            }
            body.x += dx
            body.y += dy
            samples.push({ x: body.x, y: body.y, t: t + dt })
        }

        for (let tick = 0; tick < LIMIT / STEP; tick++)
        {
            const t = tick * STEP
            kick(body, planets, STEP / 2)
            let first = Infinity
            let surface
            for (const planet of planets)
            {
                const u = entry(body.x, body.y, body.vx * STEP, body.vy * STEP, planet, planet.r + COMET_RADIUS)
                if (u < first)
                {
                    surface = planet
                    first = u
                }
            }
            // The fields leave much more than one step of space between
            // surfaces. Save the exact corner so interpolation can't cut it.
            if (first <= 1)
            {
                drift(first * STEP, t)
                rebounds.push(samples.at(-1))
                const nx = (body.x - surface.x) / (surface.r + COMET_RADIUS)
                const ny = (body.y - surface.y) / (surface.r + COMET_RADIUS)
                const normalSpeed = body.vx * nx + body.vy * ny
                body.vx -= 2 * normalSpeed * nx
                body.vy -= 2 * normalSpeed * ny
                drift((1 - first) * STEP, t + first * STEP)
            }
            else
            {
                drift(STEP, t)
            }
            kick(body, planets, STEP / 2)
            if (stars.length && hits.length === stars.length)
            {
                break
            }
            if (body.x < -COMET_RADIUS || body.x > BOUNDS.w + COMET_RADIUS || body.y < -COMET_RADIUS || body.y > BOUNDS.h + COMET_RADIUS)
            {
                break
            }
        }
        return { samples, hits, rebounds, duration: samples.at(-1).t }
    }

    function positionAt(shot, t)
    {
        const path = shot.samples
        let lo = 0
        let hi = path.length - 1
        if (t <= 0 || t >= shot.duration)
        {
            return t <= 0 ? path[0] : path[hi]
        }
        while (hi - lo > 1)
        {
            const mid = (lo + hi) >> 1
            if (path[mid].t <= t)
            {
                lo = mid
            }
            else
            {
                hi = mid
            }
        }
        const a = path[lo]
        const b = path[hi]
        const u = (t - a.t) / (b.t - a.t)
        return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, t }
    }

    return { trace, positionAt, SPEEDS, BOUNDS, COMET_RADIUS, REACH, LIMIT }
})
