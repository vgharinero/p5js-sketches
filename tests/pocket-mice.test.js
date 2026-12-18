const test = require('node:test')
const assert = require('node:assert/strict')

const Genetics = require('../guests/pocket-mice/scripts/genetics.js')
const { World } = require('../guests/pocket-mice/scripts/simulation.js')

const { DARK: D, LIGHT: d, COLORS } = Genetics

// Small seeded random generator so the "random" tests are reproducible.
function mulberry32(seed)
{
    return function ()
    {
        seed |= 0
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function run(world, seconds, dt = 1 / 20)
{
    for (let t = 0; t < seconds; t += dt)
    {
        world.step(dt)
    }
    return world.census()
}

test('dark fur is dominant', () =>
{
    assert.equal(Genetics.isDark([D, D]), true)
    assert.equal(Genetics.isDark([D, d]), true)
    assert.equal(Genetics.isDark([d, D]), true)
    assert.equal(Genetics.isDark([d, d]), false)
    assert.equal(Genetics.genotype([d, D]), 'Dd')
})

test('two Dd parents give the Mendelian 1:2:1 ratio', () =>
{
    const random = mulberry32(1)
    const counts = { DD: 0, Dd: 0, dd: 0 }
    const pups = 20000
    for (let i = 0; i < pups; i++)
    {
        counts[Genetics.genotype(Genetics.inherit([D, d], [D, d], 0, random).genome)]++
    }
    assert.ok(Math.abs(counts.DD / pups - 0.25) < 0.015, `DD ${counts.DD}`)
    assert.ok(Math.abs(counts.Dd / pups - 0.5) < 0.015, `Dd ${counts.Dd}`)
    assert.ok(Math.abs(counts.dd / pups - 0.25) < 0.015, `dd ${counts.dd}`)
})

test('mutations flip alleles at the given rate', () =>
{
    const random = mulberry32(2)
    const genomes = []
    let mutations = 0
    for (let i = 0; i < 20000; i++)
    {
        const pup = Genetics.inherit([d, d], [d, d], 0.05, random)
        genomes.push(pup.genome)
        mutations += pup.mutations
    }
    const frequency = Genetics.darkAlleleFrequency(genomes)
    assert.ok(Math.abs(frequency - 0.05) < 0.006, `D frequency ${frequency}`)
    assert.equal(mutations, Math.round(frequency * genomes.length * 2))
    assert.equal(Genetics.inherit([D, D], [d, d], 0, random).genome.join(''), 'Dd')
})

test('camouflage comes from the colours on screen', () =>
{
    const visibility = (fur, ground) => Genetics.contrast(Genetics.luma(COLORS[fur]), Genetics.groundLuma(ground))
    assert.ok(visibility('lightFur', 0) < 0.15, 'light fur hides on sand')
    assert.ok(visibility('darkFur', 1) < 0.1, 'dark fur hides on lava')
    assert.equal(visibility('lightFur', 1), 1)
    assert.ok(visibility('darkFur', 0) > 0.85, 'dark fur stands out on sand')

    // Owls notice visible mice far more often, and moving ones more than frozen ones.
    assert.ok(Genetics.detectionRate(1, true) > 20 * Genetics.detectionRate(0.1, true))
    assert.ok(Genetics.detectionRate(0.8, true) > Genetics.detectionRate(0.8, false))
    assert.equal(Genetics.detectionRate(0, true), 0)
})

test('painting turns sand into lava and back', () =>
{
    const world = new World({ random: mulberry32(3), terrain: 'sand', mice: 0 })
    assert.equal(world.lavaAt(300, 300), 0)
    for (let i = 0; i < 10; i++)
    {
        world.paint(300, 300, 40, 1)
    }
    assert.equal(world.lavaAt(300, 300), 1)
    assert.equal(world.lavaAt(500, 300), 0, 'only the brush area changes')
    assert.ok(world.lavaShare > 0)

    for (let i = 0; i < 10; i++)
    {
        world.paint(300, 300, 40, 0)
    }
    assert.equal(world.lavaAt(300, 300), 0)
})

test('the population stays alive and within its limits', () =>
{
    const world = new World({ random: mulberry32(4) })
    for (let t = 0; t < 120; t += 5)
    {
        const census = run(world, 5)
        assert.ok(census.total > 20 && census.total <= 130, `${census.total} mice at ${t} s`)
    }
    assert.ok(world.births > 100)
    assert.ok(world.caught > 10)
})

test('on lava, owls catch light mice far more often than dark ones', () =>
{
    const world = new World({ random: mulberry32(1), terrain: 'lava' })
    const exposure = { dark: 0, light: 0 }
    const caught = { dark: 0, light: 0 }
    const dt = 1 / 20
    for (let t = 0; t < 300; t += dt)
    {
        world.step(dt)
        for (const mouse of world.mice)
        {
            exposure[mouse.dark ? 'dark' : 'light'] += dt
        }
        for (const event of world.drainEvents())
        {
            if (event.type === 'caught')
            {
                caught[event.mouse.dark ? 'dark' : 'light']++
            }
        }
    }
    // Catches per mouse-second: the risk of being one of each colour.
    const risk = colour => caught[colour] / exposure[colour]
    assert.ok(caught.light > 50, `${caught.light} light mice caught`)
    assert.ok(risk('light') > 5 * risk('dark'), `light ${risk('light')}, dark ${risk('dark')}`)
})

test('owls drive natural selection on lava', () =>
{
    // Same seed, same starting mice; only the owls differ.
    const hunted = run(new World({ random: mulberry32(2), terrain: 'lava' }), 400)
    const safe = run(new World({ random: mulberry32(2), terrain: 'lava', owls: false }), 400)
    assert.ok(hunted.darkAllele > 2 * safe.darkAllele, `with owls ${hunted.darkAllele}, without ${safe.darkAllele}`)
})

test('on sand the same owls weed dark fur out', () =>
{
    const hunted = run(new World({ random: mulberry32(1), terrain: 'sand' }), 400)
    const safe = run(new World({ random: mulberry32(1), terrain: 'sand', owls: false }), 400)
    assert.ok(hunted.darkAllele < 0.03, `with owls ${hunted.darkAllele}`)
    assert.ok(safe.darkAllele > hunted.darkAllele)
})

test('without owls the ground colour makes no difference', () =>
{
    const onLava = run(new World({ random: mulberry32(5), terrain: 'lava', owls: false }), 100)
    const onSand = run(new World({ random: mulberry32(5), terrain: 'sand', owls: false }), 100)
    assert.deepEqual(onLava.counts, onSand.counts)
})
