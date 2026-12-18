// Drawing for everything that lives on the ground or flies over it, seen from above.
// Every function draws in world pixels; light comes from the top left.

const SHADOW = 'rgba(28, 18, 10, 0.24)'

function rgb(color, alpha = 255)
{
    return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha / 255})`
}

function mix(a, b, t)
{
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

// p5 remembers the last fill() and stroke() and skips re-applying them when
// they have not changed. Code that sets the canvas styles directly calls this
// afterwards, so p5's next fill() or stroke() really applies.
function forgetStyles()
{
    if (window._renderer)
    {
        window._renderer._cachedFillStyle = undefined
        window._renderer._cachedStrokeStyle = undefined
    }
}

// ---------- Plants ----------

// Creosote bushes are drawn once into their own small canvas.
function makeBushSprite(bush)
{
    const { hash } = Simulation.makeNoise(bush.seed)
    const size = Math.ceil(bush.radius * 2 + 34)
    const g = createGraphics(size, size)
    const c = size / 2
    let n = 0
    const rand = () => hash(n++, 3)

    g.noStroke()
    g.drawingContext.filter = 'blur(3px)'
    g.fill(28, 18, 10, 70)
    g.ellipse(c + 5, c + 6, bush.radius * 2.1, bush.radius * 1.9)
    g.drawingContext.filter = 'none'

    const leaves = [[62, 72, 38], [86, 100, 50], [112, 126, 64], [140, 150, 80]]
    const clusters = Math.round(bush.radius * 1.6)
    for (let layer = 0; layer < leaves.length; layer++)
    {
        g.fill(...leaves[layer])
        for (let i = 0; i < clusters; i++)
        {
            const angle = rand() * Math.PI * 2
            const distance = Math.sqrt(rand()) * bush.radius * (1 - layer * 0.16)
            // Lighter layers sit higher and towards the light.
            const x = c + Math.cos(angle) * distance - layer * 1.4
            const y = c + Math.sin(angle) * distance - layer * 1.6
            const s = 4 + rand() * 4 - layer * 0.6
            g.ellipse(x, y, s, s * 0.82)
        }
    }
    g.fill(236, 198, 74)
    for (let i = 0; i < bush.radius * 0.5; i++)
    {
        const angle = rand() * Math.PI * 2
        const distance = rand() * bush.radius * 0.85
        g.circle(c + Math.cos(angle) * distance - 3, c + Math.sin(angle) * distance - 3, 2.2)
    }
    return g
}

// Seeds and mice are the most numerous things on screen, so they are drawn
// with the canvas API directly, batching shapes of one colour into one path.
function ellipsePath(context, x, y, w, h, rotation = 0)
{
    context.moveTo(x + Math.cos(rotation) * w / 2, y + Math.sin(rotation) * w / 2)
    context.ellipse(x, y, w / 2, h / 2, rotation, 0, Math.PI * 2)
}

function drawSeeds(seeds)
{
    const context = drawingContext
    context.fillStyle = 'rgb(120, 84, 46)'
    context.beginPath()
    for (const seed of seeds)
    {
        ellipsePath(context, seed.x + 0.4, seed.y + 0.6, 3.4, 2.2, seed.angle)
    }
    context.fill()
    context.fillStyle = 'rgb(176, 132, 78)'
    context.beginPath()
    for (const seed of seeds)
    {
        ellipsePath(context, seed.x, seed.y, 3, 1.8, seed.angle)
    }
    context.fill()
    forgetStyles()
}

// ---------- Mice ----------

// Colour strings for a mouse, worked out once from its fur.
function mouseStyles(mouse)
{
    if (!mouse.styles || mouse.styles.fur !== mouse.fur)
    {
        const fur = mouse.fur
        mouse.styles = {
            fur,
            body: rgb(fur),
            back: rgb(mix(fur, [255, 255, 255], 0.14)),
            edge: rgb(mix(fur, [0, 0, 0], 0.28)),
            pink: rgb(mix([226, 150, 146], fur, 0.35)),
        }
    }
    return mouse.styles
}

// A pocket mouse: big hind quarters, small head, long tufted tail.
// The body is drawn here in mouse space, facing +x; the tail is added by the callers.
function drawMouseBody(context, style, stretch, frozen)
{
    // Haunches, then the head and shoulders, with a lighter stripe down the back.
    // Ears perk up when the mouse freezes.
    const earOut = frozen ? 4.4 : 3.8
    context.fillStyle = style.edge
    context.beginPath()
    ellipsePath(context, -2 * stretch, 0, 15.5 * stretch, 11.5)
    context.fill()
    context.fillStyle = style.body
    context.beginPath()
    ellipsePath(context, -2.4 * stretch, -0.3, 14 * stretch, 10.4)
    ellipsePath(context, 4.5, 0, 9.5, 7.6)
    context.fill()
    context.fillStyle = style.back
    context.beginPath()
    ellipsePath(context, -1.5 * stretch, -1, 9 * stretch, 4.2)
    context.fill()
    context.fillStyle = style.edge
    context.beginPath()
    ellipsePath(context, 2.6, -earOut, 4.6, 4)
    ellipsePath(context, 2.6, earOut, 4.6, 4)
    context.fill()
    context.fillStyle = style.pink
    context.beginPath()
    ellipsePath(context, 2.9, -earOut, 2.6, 2.2)
    ellipsePath(context, 2.9, earOut, 2.6, 2.2)
    ellipsePath(context, 9.3, 0, 1.6, 1.6)
    context.fill()
    context.fillStyle = 'rgb(18, 12, 10)'
    context.beginPath()
    ellipsePath(context, 6.6, -1.9, 1.5, 1.5)
    ellipsePath(context, 6.6, 1.9, 1.5, 1.5)
    context.fill()

    context.strokeStyle = 'rgba(255, 255, 255, 0.27)'
    context.lineWidth = 0.35
    context.beginPath()
    for (const side of [-1, 1])
    {
        context.moveTo(8.4, side * 0.8)
        context.lineTo(12.2, side * 2.6)
        context.moveTo(8.4, side * 0.8)
        context.lineTo(12.6, side * 0.6)
    }
    context.stroke()
}

// A thin curving tail with a dark tuft at the end.
function drawMouseTail(context, style, tailY)
{
    context.strokeStyle = style.edge
    context.lineWidth = 1.5
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(-7, tailY(0))
    for (let i = 1; i <= 6; i++)
    {
        const u = i / 6
        context.lineTo(-7 - u * 15, tailY(u))
    }
    context.stroke()
    context.fillStyle = style.edge
    context.beginPath()
    ellipsePath(context, -22, tailY(1), 4, 2.6)
    context.fill()
}

function mouseMotion(mouse, time, still)
{
    const s = 0.55 + 0.45 * Math.min(1, mouse.age / Simulation.MATURE_AGE)
    const moving = mouse.speed > 4
    // A hop squashes and stretches the body along its heading.
    const stretch = 1 + (moving ? Math.sin(mouse.hop * 1.3) : 0) * 0.09
    const wiggle = still || mouse.frozen ? 0 : Math.sin(time * 7 + mouse.id) * (moving ? 0.25 : 0.1)
    const tailY = u => Math.sin(u * 3 + time * 5 + mouse.id) * wiggle * 9 * u + u * u * 2
    return { s, stretch, tailY }
}

// One mouse drawn as vectors, for the inspector's enlarged portrait.
// options: scale, still (no tail wiggle)
function drawMouse(mouse, time, options = {})
{
    const context = drawingContext
    const style = mouseStyles(mouse)
    const { s, stretch, tailY } = mouseMotion(mouse, time, options.still)

    context.save()
    context.translate(mouse.x, mouse.y)
    context.rotate(mouse.heading)
    context.scale(s * (options.scale || 1), s * (options.scale || 1))
    context.fillStyle = SHADOW
    context.beginPath()
    ellipsePath(context, 0.5, 2.4, 18 * stretch, 10)
    context.fill()
    drawMouseTail(context, style, tailY)
    drawMouseBody(context, style, stretch, mouse.frozen)
    context.restore()
    forgetStyles()
}

// Bodies and their shadows are rendered once per fur colour and pose, at
// twice their size, into one shared atlas canvas: a crowd of mice then costs
// one image per mouse per frame, all from the same source.
const MOUSE_SPRITE = { left: 12, top: 8, width: 27, height: 16, scale: 2, columns: 10, rows: 8 }
const mouseSlots = new Map()
let mouseAtlas = null

function mouseSprite(style, frozen)
{
    const key = style.body + frozen
    let slot = mouseSlots.get(key)
    if (slot === undefined)
    {
        const { left, top, width, height, scale, columns, rows } = MOUSE_SPRITE
        if (!mouseAtlas)
        {
            mouseAtlas = document.createElement('canvas')
            mouseAtlas.width = columns * width * scale
            mouseAtlas.height = rows * height * scale
        }
        // Fur comes in a few dozen shades, so the atlas never really fills up;
        // if it ever did, the oldest slot is reused.
        slot = mouseSlots.size % (columns * rows)
        mouseSlots.set(key, slot)
        const context = mouseAtlas.getContext('2d')
        const x = (slot % columns) * width
        const y = Math.floor(slot / columns) * height
        context.setTransform(scale, 0, 0, scale, 0, 0)
        context.clearRect(x, y, width, height)
        context.translate(x + left, y + top)
        context.fillStyle = SHADOW
        context.beginPath()
        ellipsePath(context, 0.5, 2.4, 18, 10)
        context.fill()
        drawMouseBody(context, style, 1, frozen)
    }
    return slot
}

// Every mouse on the field: tails in one path per colour, worked out in
// world space, then each body is a single image from the atlas.
function drawMice(mice, time)
{
    const context = drawingContext
    const density = pixelDensity()
    const { left, top, width, height, scale, columns } = MOUSE_SPRITE
    const poses = mice.map(mouse =>
    {
        const { s, stretch, tailY } = mouseMotion(mouse, time, false)
        const cos = Math.cos(mouse.heading) * s
        const sin = Math.sin(mouse.heading) * s
        // Mouse space to world space.
        const at = (u, v) => [mouse.x + u * cos - v * sin, mouse.y + u * sin + v * cos]
        return { mouse, s, stretch, tailY, cos, sin, at, style: mouseStyles(mouse) }
    })

    const byColor = new Map()
    for (const pose of poses)
    {
        const group = byColor.get(pose.style.edge)
        group ? group.push(pose) : byColor.set(pose.style.edge, [pose])
    }
    context.lineWidth = 1.3
    context.lineCap = 'round'
    context.lineJoin = 'round'
    for (const [color, group] of byColor)
    {
        context.strokeStyle = color
        context.fillStyle = color
        context.beginPath()
        for (const { tailY, at } of group)
        {
            context.moveTo(...at(-7, tailY(0)))
            for (let i = 1; i <= 6; i++)
            {
                context.lineTo(...at(-7 - i * 2.5, tailY(i / 6)))
            }
        }
        context.stroke()
        context.beginPath()
        for (const { mouse, s, tailY, at } of group)
        {
            const [x, y] = at(-22, tailY(1))
            ellipsePath(context, x, y, 4 * s, 2.6 * s, mouse.heading)
        }
        context.fill()
    }

    context.save()
    for (const { mouse, stretch, cos, sin, style } of poses)
    {
        const slot = mouseSprite(style, mouse.frozen)
        const sx = (slot % columns) * width * scale
        const sy = Math.floor(slot / columns) * height * scale
        context.setTransform(cos * stretch * density, sin * stretch * density, -sin * density, cos * density, mouse.x * density, mouse.y * density)
        context.drawImage(mouseAtlas, sx, sy, width * scale, height * scale, -left, -top, width, height)
    }
    context.restore()
    forgetStyles()
}

// ---------- Owls ----------

function owlSpan(owl)
{
    if (owl.state === 'dive')
    {
        return 0.4 + 0.4 * owl.height
    }
    const flapping = owl.state === 'climb' || Math.sin(owl.flap * 0.8) > 0.55
    return flapping ? 0.7 + 0.3 * Math.cos(owl.flap * 9) : 1
}

const OWL_COLORS = {
    flight: [92, 66, 42],
    bar: [150, 118, 80],
    wing: [118, 88, 58],
    covert: [176, 140, 96],
    spot: [96, 70, 46],
    body: [146, 112, 74],
    head: [134, 102, 68],
    tuft: [104, 78, 50],
}

// An owl seen from above, facing +x, with broad fingered wings. In silhouette
// mode everything is drawn in the current fill, for the shadow. g is where to
// draw: the sketch itself, or an offscreen p5.Graphics.
function drawOwlShape(span, silhouette, g = window)
{
    const paint = color =>
    {
        if (!silhouette)
        {
            g.fill(...color)
        }
    }
    const W = 50 * span + 10

    for (const side of [-1, 1])
    {
        const y = v => side * v

        // Five primaries fan out from the wingtip like fingers.
        for (let f = 0; f < 5; f++)
        {
            g.push()
            g.translate(-1 - f * 1.6, y(W * 0.84))
            g.rotate(side * (Math.PI / 2 + 0.55 - f * 0.3))
            paint(OWL_COLORS.flight)
            g.ellipse(10, 0, 24, 6.5)
            if (!silhouette)
            {
                g.stroke(...OWL_COLORS.bar, 160)
                g.strokeWeight(1.1)
                g.line(8, -2.8, 8, 2.8)
                g.line(15, -2.4, 15, 2.4)
                g.noStroke()
            }
            g.pop()
        }

        // The arm of the wing: swept leading edge, rounded trailing edge.
        paint(OWL_COLORS.flight)
        g.beginShape()
        g.vertex(6, y(5))
        g.bezierVertex(13, y(W * 0.25), 13, y(W * 0.48), 9, y(W * 0.62))
        g.bezierVertex(6, y(W * 0.76), 4, y(W * 0.86), 1, y(W * 0.9))
        g.vertex(-7, y(W * 0.87))
        g.bezierVertex(-14, y(W * 0.72), -16, y(W * 0.4), -12, y(6))
        g.endShape(g.CLOSE)

        if (!silhouette)
        {
            // Pale bars across the secondaries.
            g.noFill()
            g.stroke(...OWL_COLORS.bar, 130)
            g.strokeWeight(1.3)
            for (let k = 0; k < 3; k++)
            {
                const x = -4.5 - k * 3.2
                g.bezier(x, y(7), x - 1.5, y(W * 0.3), x - 1.5, y(W * 0.55), x + 1 + k, y(W * 0.8 - k * 4))
            }
            g.noStroke()

            // Coverts: the lighter, spotted front half of the wing.
            paint(OWL_COLORS.covert)
            g.beginShape()
            g.vertex(6, y(5))
            g.bezierVertex(13, y(W * 0.25), 13, y(W * 0.48), 9, y(W * 0.62))
            g.bezierVertex(6, y(W * 0.7), 1, y(W * 0.68), -1, y(W * 0.56))
            g.bezierVertex(-2.5, y(W * 0.36), -2.5, y(W * 0.2), -1, y(5))
            g.endShape(g.CLOSE)
            paint(OWL_COLORS.spot)
            for (let k = 0; k < 6; k++)
            {
                g.circle(2 + (k % 3) * 2.6, y(W * (0.16 + k * 0.075)), 2)
            }
        }
    }

    // A short fanned tail, the body, and the head with two ear tufts.
    paint(OWL_COLORS.flight)
    for (const a of [-0.35, 0, 0.35])
    {
        g.push()
        g.translate(-17, 0)
        g.rotate(Math.PI + a)
        g.ellipse(8, 0, 18, 8)
        g.pop()
    }
    paint(OWL_COLORS.body)
    g.ellipse(-3, 0, 36, 21)
    paint(OWL_COLORS.tuft)
    g.triangle(10, -5, 21, -10.5, 16, -2)
    g.triangle(10, 5, 21, 10.5, 16, 2)
    paint(OWL_COLORS.head)
    g.circle(12, 0, 19)
    if (!silhouette)
    {
        paint(OWL_COLORS.spot)
        for (let k = 0; k < 5; k++)
        {
            g.ellipse(-14 + k * 4.5, k % 2 ? 2.2 : -2.2, 3.4, 1.8)
        }
        paint(OWL_COLORS.covert)
        g.ellipse(13.5, 0, 7, 10)
        paint(OWL_COLORS.spot)
        g.circle(11, -3, 1.6)
        g.circle(11, 3, 1.6)
        g.circle(15, 0, 1.6)
    }
}

// Owls are drawn once for a handful of wing spans and the nearest one is
// reused. The shadow is a blurred silhouette, which is slow to blur every frame.
const OWL_SPRITE = { size: 200, steps: 12, minSpan: 0.4 }
const owlSprites = { shadow: null, owl: null }

function owlSprite(span, silhouette)
{
    const { size, steps, minSpan } = OWL_SPRITE
    const kind = silhouette ? 'shadow' : 'owl'
    if (!owlSprites[kind])
    {
        owlSprites[kind] = []
        for (let i = 0; i < steps; i++)
        {
            const g = createGraphics(size, size)
            // The owl grows as it lifts, so it is rendered at twice its size.
            g.pixelDensity(silhouette ? 1 : 2)
            g.noStroke()
            g.fill(28, 18, 10)
            g.translate(size / 2, size / 2)
            if (silhouette && 'filter' in g.drawingContext)
            {
                g.drawingContext.filter = 'blur(3px)'
            }
            drawOwlShape(minSpan + (1 - minSpan) * i / (steps - 1), silhouette, g)
            owlSprites[kind].push(g)
        }
    }
    const i = Math.round((span - minSpan) / (1 - minSpan) * (steps - 1))
    return owlSprites[kind][Math.max(0, Math.min(steps - 1, i))]
}

function drawOwlSprite(owl, x, y, scaleBy, silhouette)
{
    const half = OWL_SPRITE.size / 2
    push()
    translate(x, y)
    rotate(owl.heading)
    scale(scaleBy)
    image(owlSprite(owlSpan(owl), silhouette), -half, -half, half * 2, half * 2)
    pop()
}

function drawOwlShadow(owl)
{
    const lift = owl.height
    drawingContext.globalAlpha = (55 + 60 * (1 - lift)) / 255
    drawOwlSprite(owl, owl.x + 30 * lift, owl.y + 38 * lift, 0.9 + 0.2 * (1 - lift), true)
    drawingContext.globalAlpha = 1
}

function drawOwl(owl)
{
    drawOwlSprite(owl, owl.x, owl.y, 1 + 0.3 * owl.height, false)
}

// ---------- Effects ----------

const effects = {
    list: [],

    // Feathers and dust where an owl struck.
    strike(x, y)
    {
        for (let i = 0; i < 9; i++)
        {
            const angle = Math.random() * Math.PI * 2
            const speed = 14 + Math.random() * 30
            this.list.push({ kind: 'feather', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, angle, spin: (Math.random() - 0.5) * 6, life: 1.4 + Math.random() * 0.8, age: 0 })
        }
        this.list.push({ kind: 'ring', x, y, life: 0.6, age: 0, color: [255, 236, 200] })
    },

    // A glint for a pup whose fur colour is new to its family line.
    mutation(x, y)
    {
        this.list.push({ kind: 'ring', x, y, life: 1.1, age: 0, color: [255, 214, 110] })
        this.list.push({ kind: 'spark', x, y, life: 1.1, age: 0 })
    },

    update(dt)
    {
        for (const e of this.list)
        {
            e.age += dt
            if (e.kind === 'feather')
            {
                e.x += e.vx * dt
                e.y += e.vy * dt
                e.vx *= 1 - dt * 2.5
                e.vy *= 1 - dt * 2.5
                e.angle += e.spin * dt
            }
        }
        this.list = this.list.filter(e => e.age < e.life)
    },

    draw()
    {
        const context = drawingContext
        for (const e of this.list)
        {
            const t = e.age / e.life
            context.beginPath()
            if (e.kind === 'feather')
            {
                context.fillStyle = `rgba(196, 176, 150, ${1 - t})`
                ellipsePath(context, e.x, e.y, 6, 2.2, e.angle)
                context.fill()
            }
            else if (e.kind === 'ring')
            {
                context.strokeStyle = rgb(e.color, 220 * (1 - t))
                context.lineWidth = 2 * (1 - t) + 0.5
                context.arc(e.x, e.y, 4 + t * 20, 0, Math.PI * 2)
                context.stroke()
            }
            else if (e.kind === 'spark')
            {
                // A four-pointed star that grows and turns as it fades.
                context.fillStyle = `rgba(255, 226, 140, ${1 - t})`
                const r = 3 + t * 5
                for (let k = 0; k < 4; k++)
                {
                    const a = t * 2 + (k + 1) * Math.PI / 2
                    const cos = Math.cos(a)
                    const sin = Math.sin(a)
                    const point = (u, v) => [e.x + u * cos - v * sin, e.y + u * sin + v * cos]
                    context.moveTo(...point(0, -r * 2.2))
                    context.lineTo(...point(-r * 0.35, 0))
                    context.lineTo(...point(r * 0.35, 0))
                    context.closePath()
                }
                context.fill()
            }
        }
        forgetStyles()
    },

    clear()
    {
        this.list = []
    },
}
