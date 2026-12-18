const test = require('node:test')
const assert = require('node:assert/strict')
const { trace, positionAt, SPEEDS, COMET_RADIUS, REACH, LIMIT } = require('../guests/starwake/scripts/orbit.js')
const charts = require('../guests/starwake/scripts/charts.js')

function near(actual, expected, tolerance = 1e-7)
{
    assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be within ${tolerance} of ${expected}`)
}

const launchSite = { x: 100, y: 300 }
const rock = { x: 400, y: 300, r: 73, g: 0 }

test('empty space gives uniform motion and clamps playback at both ends', () =>
{
    const shot = trace({ origin: launchSite, planets: [], stars: [] }, -30, 200)
    assert.deepEqual(positionAt(shot, -1), { ...launchSite, t: 0 })
    const p = positionAt(shot, 1.237)
    near(p.x, 100 + Math.sqrt(3) * 100 * 1.237)
    near(p.y, 300 - 100 * 1.237)
    assert.equal(positionAt(shot, 10), shot.samples.at(-1))
    assert.ok(shot.samples.at(-1).y < -COMET_RADIUS)
})

test('a fast shot rebounds at first contact and spends the rest of the step moving away', () =>
{
    // One step would pass through the entire planet without a swept test.
    const shot = trace({ origin: launchSite, planets: [rock], stars: [] }, 0, 60000)
    assert.equal(shot.rebounds.length, 1)
    near(shot.rebounds[0].t, 220 / 60000)
    near(shot.rebounds[0].x, 320)
    near(positionAt(shot, 0.005).x, 240)
    near(positionAt(shot, 0.006).x, 180)
})

test('a glancing collision reverses normal velocity and keeps tangential velocity', () =>
{
    const shot = trace({ origin: { x: 100, y: 252 }, planets: [rock], stars: [] }, 0, 300)
    assert.equal(shot.rebounds.length, 1)
    const contact = shot.rebounds[0]
    // A 3:4:5 triangle gives an exact 0.8, 0.6 normal.
    near(contact.x, 336)
    near(contact.y, 252)
    const p = positionAt(shot, contact.t + 0.1)
    near(p.x, 336 + 30 * (1 - 2 * 0.8 ** 2))
    near(p.y, 252 - 30 * 2 * 0.6 * 0.8)
})

test('a circular orbit returns to its start and stays outside the planet', () =>
{
    // GM = g * r². For a circular orbit, v² = GM / orbital radius.
    const planet = { ...rock, g: 600 }
    const radius = 120
    const speed = Math.sqrt(planet.g * planet.r ** 2 / radius)
    const start = { x: planet.x + radius, y: planet.y }
    const shot = trace({ origin: start, planets: [planet], stars: [] }, 90, speed)
    near(shot.duration, LIMIT)
    assert.equal(shot.rebounds.length, 0)
    for (const p of shot.samples)
    {
        near(Math.hypot(p.x - planet.x, p.y - planet.y), radius, 0.01)
    }
    const end = positionAt(shot, 2 * Math.PI * radius / speed)
    near(end.x, start.x, 0.01)
    near(end.y, start.y, 0.05)
})

test('a return pass cannot collect the same star twice', () =>
{
    const stars = [{ x: 220, y: 300 }, { x: 240, y: 300 + REACH + 0.01 }]
    const shot = trace({ origin: launchSite, planets: [rock], stars }, 0, 300)
    assert.equal(shot.hits.length, 1)
    assert.equal(shot.hits[0].star, stars[0])
    near(shot.hits[0].t, (120 - REACH) / 300)
})

test('a single step can collect multiple stars in order of arrival', () =>
{
    const stars = [{ x: 300, y: 300 }, { x: 200, y: 300 }]
    const shot = trace({ origin: launchSite, planets: [], stars }, 0, 36000)
    assert.deepEqual(shot.hits.map(hit => hit.star), stars.slice().reverse())
    for (const hit of shot.hits)
    {
        near(positionAt(shot, hit.t).x, hit.star.x - REACH)
    }
})

test('every chart can be won at a selectable speed and a quarter-degree bearing', () =>
{
    for (const [i, field] of charts.entries())
    {
        const [angle, gear] = field.hint
        assert.ok(Number.isInteger(4 * angle))
        const shot = trace(field, angle, SPEEDS[gear])
        assert.equal(new Set(shot.hits.map(hit => hit.star)).size, 3, field.name)
        assert.equal(shot.rebounds.length, [0, 1, 1, 1, 2, 2][i], field.name)
        for (const hit of shot.hits)
        {
            const p = positionAt(shot, hit.t)
            near(Math.hypot(p.x - hit.star.x, p.y - hit.star.y), REACH)
        }
        const [initial, speedIndex] = field.initial
        assert.ok(trace(field, initial, SPEEDS[speedIndex]).hits.length < 3)
    }
})

test('sampled trajectories never pass through a planet, even around grazing contacts', () =>
{
    for (const field of charts)
    {
        for (const speed of SPEEDS)
        {
            for (let angle = -60; angle <= 60; angle += 2)
            {
                const shot = trace(field, angle, speed)
                for (const p of shot.samples)
                {
                    for (const planet of field.planets)
                    {
                        const d = Math.hypot(p.x - planet.x, p.y - planet.y)
                        assert.ok(d >= planet.r + COMET_RADIUS - 1e-7, field.name)
                    }
                }
            }
        }
    }
})
