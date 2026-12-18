// The pocket mouse ecosystem, with no drawing code: terrain, seeds, mice and owls.
//
// world.step(dt) advances everything by dt seconds. The sketch draws whatever
// the world holds, and the unit tests run the same code in Node, so natural
// selection can be checked without a browser.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory(require('./genetics.js'))
    }
    else
    {
        root.Simulation = factory(root.Genetics)
    }
})(typeof self !== 'undefined' ? self : this, function (Genetics)
{
    const CELL = 8                 // terrain cell size in pixels
    const MATURE_AGE = 8           // seconds until a mouse can breed
    const GESTATION = 4
    const BREED_COOLDOWN = 6
    const MAX_MICE = 130
    const HOME_RADIUS = 55
    const CROWD_RADIUS = 50
    const CROWD_LIMIT = 6
    const MAX_SEEDS = 320
    const BUSH_SEED_LIMIT = 16
    const SEED_ENERGY = 0.3
    const SEED_MARGIN = 34         // seeds stay clear of the edges, where mice turn back
    const OWL_SCAN_RADIUS = 115
    const OWL_ALARM_RADIUS = 140
    const OWL_APPETITE = 4         // catches before an owl leaves

    function clamp(value, low, high)
    {
        return Math.max(low, Math.min(high, value))
    }

    function smoothstep(edge0, edge1, x)
    {
        const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
        return t * t * (3 - 2 * t)
    }

    function angleTo(from, to)
    {
        return Math.atan2(to.y - from.y, to.x - from.x)
    }

    // Shortest signed difference between two angles, in (-PI, PI].
    function angleDiff(a, b)
    {
        let d = (b - a) % (Math.PI * 2)
        if (d > Math.PI)
        {
            d -= Math.PI * 2
        }
        if (d < -Math.PI)
        {
            d += Math.PI * 2
        }
        return d
    }

    // Deterministic 2D value noise in [0, 1], so the art and the simulation
    // agree on exactly where the lava edge is.
    function makeNoise(seed)
    {
        function hash(x, y)
        {
            let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519)
            h = Math.imul(h ^ (h >>> 13), 1274126177)
            return ((h ^ (h >>> 16)) >>> 0) / 4294967296
        }
        function noise(x, y)
        {
            const ix = Math.floor(x)
            const iy = Math.floor(y)
            const fx = x - ix
            const fy = y - iy
            const sx = fx * fx * (3 - 2 * fx)
            const sy = fy * fy * (3 - 2 * fy)
            const a = hash(ix, iy)
            const b = hash(ix + 1, iy)
            const c = hash(ix, iy + 1)
            const d = hash(ix + 1, iy + 1)
            return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
        }
        function fbm(x, y, octaves = 3)
        {
            let sum = 0
            let amplitude = 0.5
            let total = 0
            for (let i = 0; i < octaves; i++)
            {
                sum += noise(x, y) * amplitude
                total += amplitude
                x = x * 2.03 + 17.1
                y = y * 2.03 + 9.7
                amplitude *= 0.5
            }
            return sum / total
        }
        return { hash, noise, fbm }
    }

    // Buckets objects by position, so "who is near here?" checks only nearby cells.
    class SpatialHash
    {
        constructor(width, height, size)
        {
            this.size = size
            this.cols = Math.ceil(width / size)
            this.rows = Math.ceil(height / size)
            this.buckets = Array.from({ length: this.cols * this.rows }, () => [])
        }

        rebuild(items)
        {
            for (const bucket of this.buckets)
            {
                bucket.length = 0
            }
            for (const item of items)
            {
                const col = clamp(Math.floor(item.x / this.size), 0, this.cols - 1)
                const row = clamp(Math.floor(item.y / this.size), 0, this.rows - 1)
                this.buckets[row * this.cols + col].push(item)
            }
        }

        // Calls visit(item, distanceSquared) for every item within radius of (x, y).
        query(x, y, radius, visit)
        {
            const r2 = radius * radius
            const c0 = clamp(Math.floor((x - radius) / this.size), 0, this.cols - 1)
            const c1 = clamp(Math.floor((x + radius) / this.size), 0, this.cols - 1)
            const r0 = clamp(Math.floor((y - radius) / this.size), 0, this.rows - 1)
            const r1 = clamp(Math.floor((y + radius) / this.size), 0, this.rows - 1)
            for (let row = r0; row <= r1; row++)
            {
                for (let col = c0; col <= c1; col++)
                {
                    for (const item of this.buckets[row * this.cols + col])
                    {
                        const dx = item.x - x
                        const dy = item.y - y
                        const d2 = dx * dx + dy * dy
                        if (d2 <= r2)
                        {
                            visit(item, d2)
                        }
                    }
                }
            }
        }
    }

    class World
    {
        // options: width, height, random (a function returning [0, 1)),
        // mice (starting population), terrain ('flow', 'sand' or 'lava')
        constructor(options = {})
        {
            this.width = options.width || 960
            this.height = options.height || 600
            this.random = options.random || Math.random
            this.cols = Math.ceil(this.width / CELL)
            this.rows = Math.ceil(this.height / CELL)
            this.rock = new Float32Array(this.cols * this.rows)
            this.noise = makeNoise(Math.floor(this.random() * 1e9))
            this.mutationRate = options.mutationRate !== undefined ? options.mutationRate : 0.02
            this.owlsEnabled = options.owls !== undefined ? options.owls : true

            this.mouseHash = new SpatialHash(this.width, this.height, 40)
            this.seedHash = new SpatialHash(this.width, this.height, 40)
            this.generateTerrain(options.terrain || 'flow')
            this.placeBushes()
            this.reset(options.mice !== undefined ? options.mice : 50)
        }

        // A fresh population on the current terrain.
        reset(count)
        {
            this.time = 0
            this.nextId = 1
            this.mice = []
            this.owls = []
            this.seeds = []
            this.events = []
            this.history = []
            this.sampleTimer = 0
            this.owlTimer = 6
            this.births = 0
            this.caught = 0
            this.mutations = 0
            this.byId = new Map()

            for (let i = 0; i < 140; i++)
            {
                this.dropSeed()
            }
            for (let i = 0; i < count; i++)
            {
                const genome = i < Math.ceil(count * 0.3) ? [Genetics.DARK, Genetics.LIGHT] : [Genetics.LIGHT, Genetics.LIGHT]
                const mouse = this.addMouse({
                    x: 30 + this.random() * (this.width - 60),
                    y: 30 + this.random() * (this.height - 60),
                    genome,
                    generation: 1,
                    age: this.random() * 45,
                })
                mouse.energy = 0.55 + this.random() * 0.35
            }
            this.sample()
        }

        // ---------- Terrain ----------

        // A lava flow snaking from the top edge to the bottom, plus a small outcrop.
        generateTerrain(kind)
        {
            const { fbm } = this.noise
            for (let row = 0; row < this.rows; row++)
            {
                for (let col = 0; col < this.cols; col++)
                {
                    const x = (col + 0.5) * CELL
                    const y = (row + 0.5) * CELL
                    let rock = kind === 'lava' ? 1 : 0
                    if (kind === 'flow')
                    {
                        const along = y / this.height
                        const centre = this.width * 0.6 + Math.sin(along * 3.6 + 0.4) * this.width * 0.11 + (fbm(y * 0.008, 3.1) - 0.5) * 160
                        const halfWidth = 150 + (fbm(y * 0.011, 9.7) - 0.5) * 110
                        const wobble = (fbm(x * 0.018, y * 0.018) - 0.5) * 90
                        rock = smoothstep(halfWidth + 26, halfWidth - 26, Math.abs(x - centre + wobble))

                        const ox = this.width * 0.2
                        const oy = this.height * 0.3
                        const outcrop = Math.hypot(x - ox, (y - oy) * 1.25) + (fbm(x * 0.03, y * 0.03 + 50) - 0.5) * 60
                        rock = Math.max(rock, smoothstep(78, 52, outcrop))
                    }
                    this.rock[row * this.cols + col] = rock
                }
            }
            this.updateLavaShare()
        }

        rockSample(x, y)
        {
            const gx = clamp(x / CELL - 0.5, 0, this.cols - 1)
            const gy = clamp(y / CELL - 0.5, 0, this.rows - 1)
            const x0 = Math.floor(gx)
            const y0 = Math.floor(gy)
            const x1 = Math.min(x0 + 1, this.cols - 1)
            const y1 = Math.min(y0 + 1, this.rows - 1)
            const fx = gx - x0
            const fy = gy - y0
            const r = this.rock
            const top = r[y0 * this.cols + x0] * (1 - fx) + r[y0 * this.cols + x1] * fx
            const bottom = r[y1 * this.cols + x0] * (1 - fx) + r[y1 * this.cols + x1] * fx
            return top * (1 - fy) + bottom * fy
        }

        // How much lava covers this point, from 0 (sand) to 1 (lava). The edge
        // is roughened with noise so painted strokes look like rock, not blobs.
        lavaAt(x, y)
        {
            const rock = this.rockSample(x, y)
            if (rock < 0.15)
            {
                return 0
            }
            if (rock > 0.85)
            {
                return 1
            }
            const n = this.noise.fbm(x * 0.045, y * 0.045, 2) - 0.5
            return smoothstep(0.46, 0.54, rock + n * 0.62)
        }

        // Pushes the terrain towards lava (target 1) or sand (target 0) around (x, y).
        // Returns the pixel rectangle that changed, for the art to redraw.
        paint(x, y, radius, target, strength = 0.5)
        {
            const reach = radius + CELL
            const c0 = clamp(Math.floor((x - reach) / CELL), 0, this.cols - 1)
            const c1 = clamp(Math.floor((x + reach) / CELL), 0, this.cols - 1)
            const r0 = clamp(Math.floor((y - reach) / CELL), 0, this.rows - 1)
            const r1 = clamp(Math.floor((y + reach) / CELL), 0, this.rows - 1)
            for (let row = r0; row <= r1; row++)
            {
                for (let col = c0; col <= c1; col++)
                {
                    const d = Math.hypot((col + 0.5) * CELL - x, (row + 0.5) * CELL - y)
                    const weight = smoothstep(radius, radius * 0.45, d) * strength
                    const i = row * this.cols + col
                    this.rock[i] += (target - this.rock[i]) * weight
                }
            }
            this.updateLavaShare()
            const margin = CELL * 2
            return {
                x: Math.max(0, c0 * CELL - margin),
                y: Math.max(0, r0 * CELL - margin),
                right: Math.min(this.width, (c1 + 1) * CELL + margin),
                bottom: Math.min(this.height, (r1 + 1) * CELL + margin),
            }
        }

        updateLavaShare()
        {
            let lava = 0
            for (const value of this.rock)
            {
                lava += value > 0.5
            }
            this.lavaShare = lava / this.rock.length
        }

        // ---------- Plants ----------

        placeBushes()
        {
            this.bushes = []
            for (let tries = 0; this.bushes.length < 16 && tries < 2000; tries++)
            {
                const x = 50 + this.random() * (this.width - 100)
                const y = 50 + this.random() * (this.height - 100)
                if (this.bushes.every(bush => Math.hypot(bush.x - x, bush.y - y) > 105))
                {
                    this.bushes.push({ x, y, radius: 13 + this.random() * 9, seedTimer: this.random(), seed: Math.floor(this.random() * 1e6) })
                }
            }
        }

        // A seed near a random bush, or now and then anywhere.
        dropSeed(bush)
        {
            if (this.seeds.length >= MAX_SEEDS)
            {
                return
            }
            let x
            let y
            if (bush || this.random() < 0.45)
            {
                bush = bush || this.bushes[Math.floor(this.random() * this.bushes.length)]
                const angle = this.random() * Math.PI * 2
                const distance = bush.radius + 4 + this.random() * 52
                x = bush.x + Math.cos(angle) * distance
                y = bush.y + Math.sin(angle) * distance
            }
            else
            {
                x = this.random() * this.width
                y = this.random() * this.height
            }
            if (x > SEED_MARGIN && y > SEED_MARGIN && x < this.width - SEED_MARGIN && y < this.height - SEED_MARGIN)
            {
                this.seeds.push({ x, y, angle: this.random() * Math.PI, eaten: false })
            }
        }

        // ---------- Mice ----------

        addMouse({ x, y, genome, generation, motherId = null, fatherId = null, age = 0, home = null })
        {
            const dark = Genetics.isDark(genome)
            const base = dark ? Genetics.COLORS.darkFur : Genetics.COLORS.lightFur
            // Each mouse is a slightly different shade of its fur colour.
            const shade = (this.random() - 0.5) * 18
            const fur = base.map(channel => clamp(Math.round(channel + shade), 0, 255))
            const mouse = {
                id: this.nextId++,
                sex: this.random() < 0.5 ? 'female' : 'male',
                genome,
                dark,
                fur,
                furLuma: Genetics.luma(fur),
                x,
                y,
                // Pocket mice keep to a small home range, which is what lets
                // the lava and sand populations adapt to their own ground.
                home: home || { x, y },
                heading: this.random() * Math.PI * 2,
                turn: 0,
                speed: 0,
                moving: false,
                moveTimer: this.random(),
                hop: this.random() * 10,
                age,
                lifespan: 105 + this.random() * 45,
                energy: 0.6,
                generation,
                motherId,
                fatherId,
                children: 0,
                nerve: this.random(),
                pregnancy: null,
                cooldown: 0,
                target: null,
                targetTime: 0,
                frozen: false,
                fleeing: 0,
                alive: true,
                cause: null,
                diedAt: null,
            }
            this.mice.push(mouse)
            this.byId.set(mouse.id, mouse)
            return mouse
        }

        kill(mouse, cause)
        {
            mouse.alive = false
            mouse.cause = cause
            mouse.diedAt = this.time
            this.events.push({ type: 'death', cause, mouse })
        }

        isAdult(mouse)
        {
            return mouse.age >= MATURE_AGE
        }

        // 0 for a newborn, growing to 1 at adulthood.
        growth(mouse)
        {
            return Math.min(1, 0.5 + 0.5 * mouse.age / MATURE_AGE)
        }

        visibility(mouse)
        {
            return Genetics.contrast(mouse.furLuma, Genetics.groundLuma(this.lavaAt(mouse.x, mouse.y)))
        }

        nearestThreat(mouse)
        {
            let nearest = null
            let best = OWL_ALARM_RADIUS
            for (const owl of this.owls)
            {
                if (owl.state === 'patrol' || owl.state === 'dive')
                {
                    const d = Math.hypot(owl.x - mouse.x, owl.y - mouse.y)
                    if (d < best)
                    {
                        best = d
                        nearest = owl
                    }
                }
            }
            return nearest
        }

        nearestSeed(mouse, radius)
        {
            let best = null
            let bestD2 = Infinity
            this.seedHash.query(mouse.x, mouse.y, radius, (seed, d2) =>
            {
                if (!seed.eaten && d2 < bestD2)
                {
                    best = seed
                    bestD2 = d2
                }
            })
            return best
        }

        stepMouse(mouse, dt)
        {
            const random = this.random
            mouse.age += dt
            mouse.cooldown = Math.max(0, mouse.cooldown - dt)
            mouse.energy -= dt * (mouse.pregnancy ? 0.026 : 0.019)
            if (mouse.energy <= 0)
            {
                return this.kill(mouse, 'starved')
            }
            if (mouse.age >= mouse.lifespan)
            {
                return this.kill(mouse, 'old age')
            }

            // An owl nearby: most mice freeze and trust their fur, a few bolt.
            const threat = mouse.caughtBy ? mouse.caughtBy : this.nearestThreat(mouse)
            mouse.frozen = false
            if (threat && (mouse.caughtBy || mouse.nerve > 0.25))
            {
                mouse.frozen = true
                mouse.moving = false
                mouse.speed = 0
                return
            }
            if (threat && mouse.fleeing <= 0)
            {
                mouse.fleeing = 1.2
                mouse.heading = angleTo(threat, mouse)
            }

            const growth = this.growth(mouse)
            let desired = null
            if (mouse.fleeing > 0)
            {
                mouse.fleeing -= dt
                mouse.moving = true
            }
            else
            {
                // Give up on a seed that is taking too long to reach.
                mouse.targetTime -= dt
                if (mouse.target && (mouse.target.eaten || mouse.targetTime <= 0))
                {
                    mouse.target = null
                }
                if (!mouse.target && mouse.energy < 0.82)
                {
                    mouse.target = this.nearestSeed(mouse, mouse.energy < 0.4 ? 160 : 90)
                    mouse.targetTime = 6
                }
                if (mouse.target)
                {
                    desired = angleTo(mouse, mouse.target)
                    mouse.moving = true
                }
                else
                {
                    // Pocket mice move in short dashes with pauses in between.
                    mouse.moveTimer -= dt
                    if (mouse.moveTimer <= 0)
                    {
                        mouse.moving = !mouse.moving
                        mouse.moveTimer = mouse.moving ? 0.6 + random() * 1.8 : 0.3 + random() * 1.2
                    }
                }
            }

            // Steer: towards a target, back home, away from the edges, otherwise a meandering walk.
            if (desired === null && mouse.fleeing <= 0 && Math.hypot(mouse.home.x - mouse.x, mouse.home.y - mouse.y) > HOME_RADIUS)
            {
                desired = angleTo(mouse, mouse.home)
            }
            const margin = 26
            if (mouse.x < margin || mouse.y < margin || mouse.x > this.width - margin || mouse.y > this.height - margin)
            {
                desired = angleTo(mouse, { x: this.width / 2, y: this.height / 2 })
            }
            if (desired !== null)
            {
                mouse.heading += clamp(angleDiff(mouse.heading, desired), -7 * dt, 7 * dt)
            }
            else
            {
                mouse.turn = clamp(mouse.turn + (random() - 0.5) * 16 * dt, -2.6, 2.6)
                mouse.heading += mouse.turn * dt
            }

            const topSpeed = mouse.fleeing > 0 ? 62 : mouse.target ? 40 : 30
            const goal = mouse.moving ? topSpeed * (0.65 + 0.35 * growth) : 0
            mouse.speed += (goal - mouse.speed) * Math.min(1, dt * 9)
            mouse.x = clamp(mouse.x + Math.cos(mouse.heading) * mouse.speed * dt, 4, this.width - 4)
            mouse.y = clamp(mouse.y + Math.sin(mouse.heading) * mouse.speed * dt, 4, this.height - 4)
            mouse.hop += mouse.speed * dt * 0.38

            if (mouse.target && Math.hypot(mouse.target.x - mouse.x, mouse.target.y - mouse.y) < 6)
            {
                mouse.target.eaten = true
                mouse.target = null
                mouse.energy = Math.min(1, mouse.energy + SEED_ENERGY)
            }

            if (mouse.sex === 'female')
            {
                this.stepBreeding(mouse, dt)
            }
        }

        stepBreeding(mother, dt)
        {
            if (mother.pregnancy)
            {
                mother.pregnancy.timer -= dt
                if (mother.pregnancy.timer <= 0)
                {
                    this.giveBirth(mother)
                }
                return
            }
            if (!this.isAdult(mother) || mother.cooldown > 0 || mother.energy < 0.55 || this.mice.length >= MAX_MICE)
            {
                return
            }
            // Crowded neighbourhoods breed less, so space freed by owls is
            // refilled by local families rather than by mice from far away.
            let neighbours = 0
            this.mouseHash.query(mother.x, mother.y, CROWD_RADIUS, () => neighbours++)
            if (neighbours > CROWD_LIMIT)
            {
                return
            }
            let father = null
            this.mouseHash.query(mother.x, mother.y, 32, other =>
            {
                if (!father && other.alive && other.sex === 'male' && this.isAdult(other) && other.energy > 0.4)
                {
                    father = other
                }
            })
            if (father)
            {
                mother.pregnancy = { timer: GESTATION, genome: father.genome.slice(), fatherId: father.id, generation: father.generation }
                father.energy -= 0.04
            }
        }

        // Most pups settle next to their mother's home; a few wander off to find their own.
        pupHome(mother)
        {
            const angle = this.random() * Math.PI * 2
            const distance = this.random() < 0.1 ? 60 + this.random() * 110 : this.random() * 24
            return {
                x: clamp(mother.home.x + Math.cos(angle) * distance, 40, this.width - 40),
                y: clamp(mother.home.y + Math.sin(angle) * distance, 40, this.height - 40),
            }
        }

        giveBirth(mother)
        {
            const { genome: fatherGenome, fatherId, generation } = mother.pregnancy
            mother.pregnancy = null
            mother.cooldown = BREED_COOLDOWN
            const litter = 2 + Math.floor(this.random() * 3)
            const father = this.byId.get(fatherId)
            for (let i = 0; i < litter && this.mice.length < MAX_MICE; i++)
            {
                const { genome, mutations } = Genetics.inherit(mother.genome, fatherGenome, this.mutationRate, this.random)
                const angle = this.random() * Math.PI * 2
                const pup = this.addMouse({
                    x: clamp(mother.x + Math.cos(angle) * 6, 4, this.width - 4),
                    y: clamp(mother.y + Math.sin(angle) * 6, 4, this.height - 4),
                    genome,
                    generation: Math.max(mother.generation, generation) + 1,
                    motherId: mother.id,
                    fatherId,
                    home: this.pupHome(mother),
                })
                pup.energy = 0.62
                mother.children++
                if (father)
                {
                    father.children++
                }
                this.births++
                this.mutations += mutations
                this.events.push({ type: 'birth', mouse: pup, mutated: mutations > 0 })
            }
            mother.energy -= 0.06 * litter
        }

        // ---------- Owls ----------

        spawnOwl()
        {
            const random = this.random
            const side = Math.floor(random() * 4)
            const pad = 90
            // Where along an edge the owl enters or leaves, avoiding the corners.
            const along = () => 0.15 + random() * 0.7
            let start
            let exit
            if (side < 2)
            {
                // Across from the left or right edge.
                start = { x: side === 0 ? -pad : this.width + pad, y: along() * this.height }
                exit = { x: side === 0 ? this.width + pad : -pad, y: along() * this.height }
            }
            else
            {
                // Across from the top or bottom edge.
                start = { x: along() * this.width, y: side === 2 ? -pad : this.height + pad }
                exit = { x: along() * this.width, y: side === 2 ? this.height + pad : -pad }
            }
            const owl = {
                id: this.nextId++,
                x: start.x,
                y: start.y,
                heading: angleTo(start, exit),
                exit,
                height: 1,
                state: 'patrol',
                target: null,
                diveFrom: 1,
                weave: random() * 10,
                flap: random() * 10,
                catches: 0,
            }
            this.owls.push(owl)
            this.events.push({ type: 'owl', owl })
            return owl
        }

        stepOwl(owl, dt)
        {
            owl.flap += dt
            owl.weave += dt

            if (owl.state === 'dive')
            {
                const mouse = owl.target
                if (!mouse.alive)
                {
                    owl.state = 'climb'
                    owl.target = null
                    return
                }
                const d = Math.hypot(mouse.x - owl.x, mouse.y - owl.y)
                const stepLength = Math.min(d, 175 * dt)
                owl.heading = angleTo(owl, mouse)
                owl.x += Math.cos(owl.heading) * stepLength
                owl.y += Math.sin(owl.heading) * stepLength
                owl.height = clamp((d - stepLength) / owl.diveFrom, 0, 1)
                if (d - stepLength < 2)
                {
                    mouse.caughtBy = null
                    if (this.random() < 0.85)
                    {
                        this.caught++
                        this.kill(mouse, 'owl')
                        this.events.push({ type: 'caught', owl, mouse })
                    }
                    else
                    {
                        mouse.fleeing = 1.5
                        mouse.heading = owl.heading
                        this.events.push({ type: 'escaped', owl, mouse })
                    }
                    owl.state = 'climb'
                    owl.target = null
                    owl.catches++
                }
                return
            }

            // Patrolling, climbing or leaving: glide towards the exit with a slow weave.
            const desired = angleTo(owl, owl.exit) + Math.sin(owl.weave * 0.9) * 0.45
            owl.heading += clamp(angleDiff(owl.heading, desired), -1.4 * dt, 1.4 * dt)
            const speed = owl.state === 'climb' ? 105 : 88
            owl.x += Math.cos(owl.heading) * speed * dt
            owl.y += Math.sin(owl.heading) * speed * dt

            if (owl.state === 'climb')
            {
                owl.height = Math.min(1, owl.height + dt / 1.2)
                if (owl.height >= 1)
                {
                    // Back to hunting, until it has had its fill.
                    owl.state = owl.catches < OWL_APPETITE ? 'patrol' : 'leave'
                }
            }

            if (owl.state === 'patrol')
            {
                let spotted = null
                this.mouseHash.query(owl.x, owl.y, OWL_SCAN_RADIUS, mouse =>
                {
                    if (spotted || !mouse.alive)
                    {
                        return
                    }
                    const moving = mouse.speed > 4
                    const rate = Genetics.detectionRate(this.visibility(mouse), moving)
                    if (this.random() < 1 - Math.exp(-rate * dt))
                    {
                        spotted = mouse
                    }
                })
                if (spotted)
                {
                    owl.state = 'dive'
                    owl.target = spotted
                    owl.diveFrom = Math.max(30, Math.hypot(spotted.x - owl.x, spotted.y - owl.y))
                    spotted.caughtBy = owl
                    this.events.push({ type: 'dive', owl, mouse: spotted })
                }
            }
        }

        // Off the map and done: at its exit, or well outside the edges.
        owlGone(owl)
        {
            const pad = 130
            return Math.hypot(owl.exit.x - owl.x, owl.exit.y - owl.y) < 45 ||
                owl.x < -pad || owl.y < -pad || owl.x > this.width + pad || owl.y > this.height + pad
        }

        // ---------- Time ----------

        step(dt)
        {
            this.time += dt

            for (const bush of this.bushes)
            {
                bush.seedTimer -= dt
                if (bush.seedTimer <= 0)
                {
                    bush.seedTimer = 0.5 + this.random() * 0.6
                    // A bush nobody visits stops piling up seeds around itself.
                    let nearby = 0
                    this.seedHash.query(bush.x, bush.y, bush.radius + 60, () => nearby++)
                    if (nearby < BUSH_SEED_LIMIT)
                    {
                        this.dropSeed(bush)
                    }
                }
            }
            if (this.random() < dt * 9)
            {
                this.dropSeed()
            }

            this.seedHash.rebuild(this.seeds)
            this.mouseHash.rebuild(this.mice)

            for (const mouse of this.mice)
            {
                if (mouse.alive)
                {
                    this.stepMouse(mouse, dt)
                }
            }

            if (this.owlsEnabled && this.mice.length > 6)
            {
                this.owlTimer -= dt
                if (this.owlTimer <= 0 && this.owls.length < 3)
                {
                    this.spawnOwl()
                    this.owlTimer = 1.2 + this.random() * 1.8
                }
            }
            for (const owl of this.owls)
            {
                this.stepOwl(owl, dt)
            }
            this.owls = this.owls.filter(owl => !(owl.state !== 'dive' && this.owlGone(owl)))

            if (this.seeds.some(seed => seed.eaten))
            {
                this.seeds = this.seeds.filter(seed => !seed.eaten)
            }
            if (this.mice.some(mouse => !mouse.alive))
            {
                for (const mouse of this.mice)
                {
                    if (!mouse.alive)
                    {
                        this.byId.delete(mouse.id)
                    }
                }
                this.mice = this.mice.filter(mouse => mouse.alive)
            }

            this.sampleTimer += dt
            if (this.sampleTimer >= 1)
            {
                this.sampleTimer -= 1
                this.sample()
            }
        }

        // Owls off: any owl still in the air flies away without hunting.
        setOwls(enabled)
        {
            this.owlsEnabled = enabled
            if (!enabled)
            {
                for (const owl of this.owls)
                {
                    if (owl.target)
                    {
                        owl.target.caughtBy = null
                        owl.target = null
                    }
                    if (owl.state !== 'leave')
                    {
                        owl.state = 'climb'
                    }
                }
            }
        }

        // ---------- Statistics ----------

        census()
        {
            const counts = { DD: 0, Dd: 0, dd: 0 }
            let onLava = 0
            let darkOnLava = 0
            let onSand = 0
            let darkOnSand = 0
            let generation = 0
            for (const mouse of this.mice)
            {
                counts[Genetics.genotype(mouse.genome)]++
                generation = Math.max(generation, mouse.generation)
                if (this.lavaAt(mouse.x, mouse.y) > 0.5)
                {
                    onLava++
                    darkOnLava += mouse.dark
                }
                else
                {
                    onSand++
                    darkOnSand += mouse.dark
                }
            }
            return {
                time: this.time,
                total: this.mice.length,
                counts,
                generation,
                onLava,
                onSand,
                darkOnLava: onLava ? darkOnLava / onLava : null,
                darkOnSand: onSand ? darkOnSand / onSand : null,
                darkAllele: Genetics.darkAlleleFrequency(this.mice.map(mouse => mouse.genome)),
                lavaShare: this.lavaShare,
            }
        }

        sample()
        {
            this.history.push(this.census())
            // Keep the history bounded by thinning out the older half.
            if (this.history.length > 720)
            {
                const half = this.history.length >> 1
                this.history = this.history.filter((entry, i) => i >= half || i % 2 === 0)
            }
        }

        drainEvents()
        {
            const events = this.events
            this.events = []
            return events
        }
    }

    return { World, CELL, MATURE_AGE, makeNoise, smoothstep, clamp }
})
