// On-canvas panels: the evolution chart, the mouse inspector, news of the
// desert, the intro card and the brush cursor.

const TITLE_FONT = 'Fraunces'
const BODY_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const LAVA_LINE = [255, 138, 92]
const SAND_LINE = [244, 212, 128]
const INK = [244, 236, 222]
const MUTED_INK = [196, 184, 166]

function bodyFont(size, weight = 400)
{
    drawingContext.font = `${weight} ${size}px ${BODY_FONT}`
}

function titleFont(size, weight = 600)
{
    drawingContext.font = `${weight} ${size}px ${TITLE_FONT}, Georgia, serif`
}

// Canvas text through the 2D context, so the CSS font stacks above apply.
function say(text, x, y, color = INK, align = 'left', alpha = 255)
{
    drawingContext.fillStyle = rgb(color, alpha)
    drawingContext.textAlign = align
    drawingContext.textBaseline = 'alphabetic'
    drawingContext.fillText(text, x, y)
    forgetStyles()
}

function card(x, y, w, h, alpha = 0.78)
{
    push()
    noStroke()
    fill(`rgba(24, 19, 15, ${alpha})`)
    rect(x, y, w, h, 10)
    stroke(255, 240, 220, 26)
    noFill()
    rect(x + 0.5, y + 0.5, w - 1, h - 1, 10)
    pop()
}

function percent(value)
{
    return value === null ? '–' : Math.round(value * 100) + '%'
}

// ---------- Chart ----------

function drawChart(world)
{
    const x = 14
    const w = 316
    const h = 150
    const y = height - h - 14
    card(x, y, w, h)

    const latest = world.history[world.history.length - 1]
    titleFont(15)
    say('Dark fur', x + 14, y + 24)
    bodyFont(11.5)
    const legend = [['on lava', LAVA_LINE, latest.darkOnLava], ['on sand', SAND_LINE, latest.darkOnSand]]
    let lx = x + w - 14
    for (let i = legend.length - 1; i >= 0; i--)
    {
        const [label, color, value] = legend[i]
        const text = `${label} ${percent(value)}`
        const tw = drawingContext.measureText(text).width
        say(text, lx, y + 23, MUTED_INK, 'right')
        noStroke()
        fill(...color)
        circle(lx - tw - 8, y + 19, 7)
        lx -= tw + 24
    }

    // Plot: share of dark-furred mice among those on lava and on sand, over time.
    const px = x + 48
    const py = y + 36
    const pw = w - 62
    const ph = 64
    stroke(255, 240, 220, 28)
    strokeWeight(1)
    for (const level of [0, 0.5, 1])
    {
        line(px, py + ph * (1 - level), px + pw, py + ph * (1 - level))
    }
    bodyFont(10)
    say('100%', px - 6, py + 4, MUTED_INK, 'right')
    say('0%', px - 6, py + ph + 3, MUTED_INK, 'right')

    const history = world.history
    if (history.length > 1)
    {
        const t0 = history[0].time
        const span = Math.max(30, history[history.length - 1].time - t0)
        for (const [key, color] of [['darkOnSand', SAND_LINE], ['darkOnLava', LAVA_LINE]])
        {
            noFill()
            stroke(...color)
            strokeWeight(2)
            strokeJoin(ROUND)
            beginShape()
            for (const entry of history)
            {
                if (entry[key] !== null)
                {
                    vertex(px + pw * (entry.time - t0) / span, py + ph * (1 - entry[key]))
                }
            }
            endShape()
        }
    }

    // Genotype shares as one stacked bar.
    const by = py + ph + 14
    const total = Math.max(1, latest.total)
    const parts = [['DD', Genetics.COLORS.darkFur], ['Dd', mix(Genetics.COLORS.darkFur, Genetics.COLORS.lightFur, 0.3)], ['dd', Genetics.COLORS.lightFur]]
    let bx = px
    noStroke()
    for (const [label, color] of parts)
    {
        const bw = pw * latest.counts[label] / total
        fill(...color)
        rect(bx, by, bw, 7)
        bx += bw
    }
    stroke(255, 240, 220, 50)
    noFill()
    rect(px, by, pw, 7, 2)
    bodyFont(10)
    say('Genes', px - 6, by + 7, MUTED_INK, 'right')

    bodyFont(11.5)
    const counts = latest.counts
    say(`Gen ${latest.generation}  ·  ${latest.total} mice  ·  DD ${counts.DD}  Dd ${counts.Dd}  dd ${counts.dd}`, px, by + 24, MUTED_INK)
}

// ---------- Inspector ----------

function describeDeath(mouse)
{
    if (mouse.cause === 'owl')
    {
        return 'Caught by an owl'
    }
    if (mouse.cause === 'starved')
    {
        return 'Starved'
    }
    return 'Died of old age'
}

function drawInspector(world, mouse, time)
{
    const w = 248
    const h = 168
    const x = width - w - 14
    const y = 14
    card(x, y, w, h, 0.84)

    // Portrait: the mouse at four times its size, on a swatch of its own ground.
    const lava = world.lavaAt(mouse.x, mouse.y)
    const ground = mix(Genetics.COLORS.sand, Genetics.COLORS.lava, lava)
    noStroke()
    fill(...ground)
    rect(x + 12, y + 12, 76, 76, 8)
    const context = drawingContext
    context.save()
    context.beginPath()
    context.rect(x + 12, y + 12, 76, 76)
    context.clip()
    // Facing up and to the left, centred on its body rather than its nose.
    const heading = -2.3
    const zoom = 2.2
    const portrait = {
        ...mouse,
        x: x + 50 + Math.cos(heading) * 6 * zoom,
        y: y + 50 + Math.sin(heading) * 6 * zoom,
        heading,
        speed: 0,
        age: Math.max(mouse.age, Simulation.MATURE_AGE),
    }
    drawMouse(portrait, time, { scale: zoom, still: !mouse.alive })
    context.restore()

    titleFont(17)
    say(`Mouse #${mouse.id}`, x + 100, y + 30)
    bodyFont(12)
    say(`${mouse.sex === 'female' ? 'Female' : 'Male'}  ·  Gen ${mouse.generation}`, x + 100, y + 49, MUTED_INK)
    say(mouse.alive ? `${Math.floor(mouse.age)} s old` : describeDeath(mouse), x + 100, y + 66, mouse.alive ? MUTED_INK : LAVA_LINE)

    // Genotype as two allele chips.
    let cx = x + 100
    for (const allele of Genetics.genotype(mouse.genome))
    {
        const dark = allele === Genetics.DARK
        noStroke()
        fill(...(dark ? Genetics.COLORS.darkFur : Genetics.COLORS.lightFur))
        rect(cx, y + 74, 22, 18, 4)
        bodyFont(12, 700)
        say(allele, cx + 11, y + 88, dark ? INK : [40, 30, 22], 'center')
        cx += 26
    }
    bodyFont(12)
    say(mouse.dark ? 'dark fur' : 'light fur', cx + 4, y + 88, MUTED_INK)

    const visibility = world.visibility(mouse)
    const level = visibility < 0.2 ? 'hidden' : visibility < 0.55 ? 'noticeable' : 'easy to spot'
    say(`On ${lava > 0.5 ? 'lava' : 'sand'}: ${level} from above`, x + 12, y + 112, INK)
    const meter = x + 12
    noStroke()
    fill(255, 240, 220, 30)
    rect(meter, y + 120, w - 24, 5, 3)
    fill(...(visibility < 0.2 ? [140, 200, 120] : visibility < 0.55 ? SAND_LINE : LAVA_LINE))
    rect(meter, y + 120, (w - 24) * Math.max(0.03, visibility), 5, 3)

    const parents = mouse.motherId ? `#${mouse.motherId} × #${mouse.fatherId}` : 'first settlers'
    say(`Parents ${parents}  ·  ${mouse.children} pups`, x + 12, y + 146, MUTED_INK)
}

// ---------- News ----------

const news = {
    items: [],
    last: -Infinity,

    // Adds a line unless one arrived very recently (keeps 20× speed readable).
    add(text, color = INK, now = millis())
    {
        if (now - this.last < 1600)
        {
            return
        }
        this.last = now
        this.items.unshift({ text, color, born: now })
        this.items.length = Math.min(this.items.length, 3)
    },

    draw(now = millis())
    {
        bodyFont(12.5)
        let y = 30
        for (const item of this.items)
        {
            const age = (now - item.born) / 1000
            const alpha = 255 * Math.min(1, Math.max(0, 5 - age))
            if (alpha <= 0)
            {
                continue
            }
            const tw = drawingContext.measureText(item.text).width
            push()
            noStroke()
            fill(24, 19, 15, alpha * 0.72)
            rect(14, y - 17, tw + 22, 24, 12)
            pop()
            say(item.text, 25, y, item.color, 'left', alpha)
            y += 30
        }
        this.items = this.items.filter(item => now - item.born < 5000)
    },

    clear()
    {
        this.items = []
    },
}

// ---------- Intro ----------

function drawIntro(time)
{
    push()
    noStroke()
    fill(18, 13, 9, 150)
    rect(0, 0, width, height)
    pop()

    const w = 560
    const h = 286
    const x = (width - w) / 2
    const y = (height - h) / 2
    card(x, y, w, h, 0.9)

    titleFont(40)
    say('Pocket Mice', x + 36, y + 66)
    bodyFont(13)
    say('NATURAL SELECTION, PAINTED BY HAND', x + 38, y + 90, LAVA_LINE)

    bodyFont(15)
    const lines = [
        'Rock pocket mice live on pale desert sand and on black lava.',
        'One gene sets their fur colour: the dark allele D is dominant.',
        'Owls hunt the mice they can see against the ground.',
        'Paint lava or sand, then speed up time and watch them adapt.',
    ]
    lines.forEach((text, i) => say(text, x + 38, y + 128 + i * 25, i === 3 ? INK : MUTED_INK))

    const blink = 0.55 + 0.45 * Math.sin(time * 3)
    bodyFont(14, 700)
    say('Click or tap to begin', x + 38, y + h - 30, SAND_LINE, 'left', 255 * blink)
}

// ---------- Brush ----------

function drawBrush(x, y, radius, target)
{
    push()
    noFill()
    stroke(target === 1 ? 'rgba(30, 24, 22, 0.8)' : 'rgba(255, 238, 200, 0.85)')
    strokeWeight(1.5)
    drawingContext.setLineDash([5, 5])
    circle(x, y, radius * 2)
    drawingContext.setLineDash([])
    pop()
}
