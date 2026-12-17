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

// Canvas blur for soft shadows, where the browser supports it.
function withBlur(amount, draw)
{
    const context = drawingContext
    const supported = 'filter' in context
    if (supported)
    {
        context.filter = `blur(${amount}px)`
    }
    draw()
    if (supported)
    {
        context.filter = 'none'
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
// options: scale, still (no tail wiggle)
function drawMouse(mouse, time, options = {})
{
    const context = drawingContext
    const style = mouseStyles(mouse)
    const s = (options.scale || 1) * (0.55 + 0.45 * Math.min(1, mouse.age / Simulation.MATURE_AGE))
    const moving = mouse.speed > 4
    // A hop squashes and stretches the body along its heading.
    const stretch = 1 + (moving ? Math.sin(mouse.hop * 1.3) : 0) * 0.09
    const wiggle = options.still || mouse.frozen ? 0 : Math.sin(time * 7 + mouse.id) * (moving ? 0.25 : 0.1)
    const tailY = u => Math.sin(u * 3 + time * 5 + mouse.id) * wiggle * 9 * u + u * u * 2

    context.save()
    context.translate(mouse.x, mouse.y)
    context.rotate(mouse.heading)
    context.scale(s, s)

    context.fillStyle = SHADOW
    context.beginPath()
    ellipsePath(context, 0.5, 2.4, 18 * stretch, 10)
    context.fill()

    // Tail: a thin curve with a dark tuft at the end.
    context.strokeStyle = style.edge
    context.lineWidth = 1.5
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    for (let i = 0; i <= 8; i++)
    {
        const u = i / 8
        if (i === 0)
        {
            context.moveTo(-7, tailY(0))
        }
        else
        {
            context.lineTo(-7 - u * 15, tailY(u))
        }
    }
    context.stroke()

    // Haunches, then the head and shoulders, with a lighter stripe down the back.
    // Ears perk up when the mouse freezes.
    const earOut = mouse.frozen ? 4.4 : 3.8
    context.fillStyle = style.edge
    context.beginPath()
    ellipsePath(context, -22, tailY(1), 4, 2.6)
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
// mode everything is drawn in the current fill, for the shadow.
function drawOwlShape(span, silhouette)
{
    const paint = color =>
    {
        if (!silhouette)
        {
            fill(...color)
        }
    }
    const W = 50 * span + 10

    for (const side of [-1, 1])
    {
        const y = v => side * v

        // Five primaries fan out from the wingtip like fingers.
        for (let f = 0; f < 5; f++)
        {
            push()
            translate(-1 - f * 1.6, y(W * 0.84))
            rotate(side * (Math.PI / 2 + 0.55 - f * 0.3))
            paint(OWL_COLORS.flight)
            ellipse(10, 0, 24, 6.5)
            if (!silhouette)
            {
                stroke(...OWL_COLORS.bar, 160)
                strokeWeight(1.1)
                line(8, -2.8, 8, 2.8)
                line(15, -2.4, 15, 2.4)
                noStroke()
            }
            pop()
        }

        // The arm of the wing: swept leading edge, rounded trailing edge.
        paint(OWL_COLORS.flight)
        beginShape()
        vertex(6, y(5))
        bezierVertex(13, y(W * 0.25), 13, y(W * 0.48), 9, y(W * 0.62))
        bezierVertex(6, y(W * 0.76), 4, y(W * 0.86), 1, y(W * 0.9))
        vertex(-7, y(W * 0.87))
        bezierVertex(-14, y(W * 0.72), -16, y(W * 0.4), -12, y(6))
        endShape(CLOSE)

        if (!silhouette)
        {
            // Pale bars across the secondaries.
            noFill()
            stroke(...OWL_COLORS.bar, 130)
            strokeWeight(1.3)
            for (let k = 0; k < 3; k++)
            {
                const x = -4.5 - k * 3.2
                bezier(x, y(7), x - 1.5, y(W * 0.3), x - 1.5, y(W * 0.55), x + 1 + k, y(W * 0.8 - k * 4))
            }
            noStroke()

            // Coverts: the lighter, spotted front half of the wing.
            paint(OWL_COLORS.covert)
            beginShape()
            vertex(6, y(5))
            bezierVertex(13, y(W * 0.25), 13, y(W * 0.48), 9, y(W * 0.62))
            bezierVertex(6, y(W * 0.7), 1, y(W * 0.68), -1, y(W * 0.56))
            bezierVertex(-2.5, y(W * 0.36), -2.5, y(W * 0.2), -1, y(5))
            endShape(CLOSE)
            paint(OWL_COLORS.spot)
            for (let k = 0; k < 6; k++)
            {
                circle(2 + (k % 3) * 2.6, y(W * (0.16 + k * 0.075)), 2)
            }
        }
    }

    // A short fanned tail, the body, and the head with two ear tufts.
    paint(OWL_COLORS.flight)
    for (const a of [-0.35, 0, 0.35])
    {
        push()
        translate(-17, 0)
        rotate(Math.PI + a)
        ellipse(8, 0, 18, 8)
        pop()
    }
    paint(OWL_COLORS.body)
    ellipse(-3, 0, 36, 21)
    paint(OWL_COLORS.tuft)
    triangle(10, -5, 21, -10.5, 16, -2)
    triangle(10, 5, 21, 10.5, 16, 2)
    paint(OWL_COLORS.head)
    circle(12, 0, 19)
    if (!silhouette)
    {
        paint(OWL_COLORS.spot)
        for (let k = 0; k < 5; k++)
        {
            ellipse(-14 + k * 4.5, k % 2 ? 2.2 : -2.2, 3.4, 1.8)
        }
        paint(OWL_COLORS.covert)
        ellipse(13.5, 0, 7, 10)
        paint(OWL_COLORS.spot)
        circle(11, -3, 1.6)
        circle(11, 3, 1.6)
        circle(15, 0, 1.6)
    }
}

function drawOwlShadow(owl)
{
    const lift = owl.height
    push()
    translate(owl.x + 30 * lift, owl.y + 38 * lift)
    rotate(owl.heading)
    scale(0.9 + 0.2 * (1 - lift))
    noStroke()
    fill(28, 18, 10, 55 + 60 * (1 - lift))
    withBlur(1.5 + lift * 2.5, () => drawOwlShape(owlSpan(owl), true))
    pop()
}

function drawOwl(owl)
{
    push()
    translate(owl.x, owl.y)
    rotate(owl.heading)
    scale(1 + 0.3 * owl.height)
    noStroke()
    drawOwlShape(owlSpan(owl), false)
    pop()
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
        for (const e of this.list)
        {
            const t = e.age / e.life
            push()
            translate(e.x, e.y)
            if (e.kind === 'feather')
            {
                rotate(e.angle)
                noStroke()
                fill(196, 176, 150, 255 * (1 - t))
                ellipse(0, 0, 6, 2.2)
            }
            else if (e.kind === 'ring')
            {
                noFill()
                stroke(...e.color, 220 * (1 - t))
                strokeWeight(2 * (1 - t) + 0.5)
                circle(0, 0, 8 + t * 40)
            }
            else if (e.kind === 'spark')
            {
                noStroke()
                fill(255, 226, 140, 255 * (1 - t))
                const r = 3 + t * 5
                rotate(t * 2)
                for (let k = 0; k < 4; k++)
                {
                    rotate(Math.PI / 2)
                    triangle(0, -r * 2.2, -r * 0.35, 0, r * 0.35, 0)
                }
            }
            pop()
        }
    },

    clear()
    {
        this.list = []
    },
}
