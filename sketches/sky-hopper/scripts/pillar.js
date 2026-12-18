const PILLAR_WIDTH = 64
const MIN_GAP = 150
const MAX_GAP = 190

// A pair of rock spires with a gap to fly through: the upper one hangs with
// moss and vines, the lower one has a grassy top. The hitbox is the plain
// rectangle; the rough outline only bulges a few pixels around it.
class Pillar
{
    constructor(X, groundY)
    {
        this.X = X
        this.gap = random(MIN_GAP, MAX_GAP)
        this.gapTop = random(70, groundY - this.gap - 70)
        this.gapBottom = this.gapTop + this.gap
        this.groundY = groundY
        this.passed = false
        this.seed = random(1000)
        this.vines = Array.from({ length: 3 }, (_, i) => ({
            at: 0.2 + i * 0.28 + random(-0.06, 0.06),
            length: random(10, 26),
            sway: random(TWO_PI),
        }))
        this.flowers = Array.from({ length: 3 }, () => random(0.15, 0.85))
    }

    update(speed, dt)
    {
        this.X -= speed * dt
    }

    get offscreen()
    {
        return this.X + PILLAR_WIDTH < -20
    }

    // Circle-vs-rectangle test against both columns.
    hits(plane)
    {
        const closestX = constrain(plane.X, this.X, this.X + PILLAR_WIDTH)
        const boxes = [
            { top: -1000, bottom: this.gapTop },
            { top: this.gapBottom, bottom: this.groundY },
        ]
        return boxes.some(box =>
        {
            const closestY = constrain(plane.Y, box.top, box.bottom)
            return (plane.X - closestX) ** 2 + (plane.Y - closestY) ** 2 < HITBOX_RADIUS ** 2
        })
    }

    // How far the rock edge sticks out at height Y (-2..4 px), from Perlin noise.
    edge(Y, side)
    {
        return noise(this.seed + side * 50, Y * 0.045) * 6 - 2
    }

    show(palette)
    {
        this.drawUpper(palette)
        this.drawLower(palette)
    }

    rockFill(palette)
    {
        // Lit from the right, where the sun or moon is.
        drawingContext.fillStyle = linearGradient(this.X - 4, 0, this.X + PILLAR_WIDTH + 4, 0, [
            [0, palette.rockDark],
            [0.55, palette.rock],
            [0.86, palette.rock],
            [1, lerpColor(color(palette.rock), color(palette.rockLight), 0.55)],
        ])
    }

    drawUpper(palette)
    {
        const left = this.X
        const right = this.X + PILLAR_WIDTH
        const bottom = this.gapTop

        noStroke()
        this.rockFill(palette)
        beginShape()
        for (let Y = -10; Y < bottom - 8; Y += 14)
        {
            vertex(left - this.edge(Y, 0), Y)
        }
        // Craggy underside
        vertex(left - 1, bottom - 6)
        vertex(left + 10, bottom)
        vertex(left + 22, bottom - 7)
        vertex(left + 34, bottom + 1)
        vertex(left + 47, bottom - 5)
        vertex(right - 6, bottom)
        vertex(right + 1, bottom - 8)
        for (let Y = bottom - 8; Y > -10; Y -= 14)
        {
            vertex(right + this.edge(Y, 1), Y)
        }
        endShape(CLOSE)

        this.drawStrata(palette, -10, bottom - 10)

        // Moss along the underside and a few hanging vines.
        fill(palette.grassDark)
        for (let i = 0; i < 6; i++)
        {
            ellipse(left + 6 + i * 10.5, bottom - 3 + (i % 2) * 2, 13, 7)
        }
        stroke(palette.grassDark)
        strokeWeight(2)
        noFill()
        this.vines.forEach(vine =>
        {
            const X = left + vine.at * PILLAR_WIDTH
            const swing = Math.sin(millis() / 700 + vine.sway) * 3
            bezier(X, bottom - 2, X + swing, bottom + vine.length * 0.4, X - swing, bottom + vine.length * 0.7, X + swing, bottom + vine.length)
        })
        noStroke()
        fill(palette.grass)
        this.vines.forEach(vine =>
        {
            const X = left + vine.at * PILLAR_WIDTH
            const swing = Math.sin(millis() / 700 + vine.sway) * 3
            ellipse(X + swing + 2, bottom + vine.length * 0.55, 5, 3)
            ellipse(X + swing, bottom + vine.length, 5, 4)
        })
    }

    drawLower(palette)
    {
        const left = this.X
        const right = this.X + PILLAR_WIDTH
        const top = this.gapBottom

        noStroke()
        this.rockFill(palette)
        beginShape()
        vertex(left + 2, top + 4)
        for (let Y = top + 10; Y < this.groundY + 20; Y += 14)
        {
            vertex(left - this.edge(Y, 2), Y)
        }
        vertex(left, this.groundY + 20)
        vertex(right, this.groundY + 20)
        for (let Y = this.groundY + 20; Y > top + 10; Y -= 14)
        {
            vertex(right + this.edge(Y, 3), Y)
        }
        vertex(right - 2, top + 4)
        endShape(CLOSE)

        this.drawStrata(palette, top + 16, this.groundY)

        // Grassy cap with blades poking up and a few flowers.
        fill(palette.grassDark)
        rect(left - 4, top + 1, PILLAR_WIDTH + 8, 11, 6)
        fill(palette.grass)
        rect(left - 4, top - 2, PILLAR_WIDTH + 8, 9, 6)
        for (let i = 0; i < 9; i++)
        {
            const X = left - 1 + i * 8
            const h = 4 + noise(this.seed, i) * 5
            triangle(X, top + 1, X + 5, top + 1, X + 2.5, top - 2 - h)
        }
        this.flowers.forEach((at, i) =>
        {
            fill(i % 2 ? '#fff7e8' : '#ffb3c7')
            circle(left + at * PILLAR_WIDTH, top - 1, 4)
        })
    }

    // Darker horizontal cracks in the rock.
    drawStrata(palette, from, to)
    {
        stroke(withAlpha(palette.rockDark, 150))
        strokeWeight(2)
        strokeCap(ROUND)
        for (let i = 0; i < 6; i++)
        {
            const Y = from + 18 + i * 46 + noise(this.seed, i * 3.1) * 20
            if (Y > to - 8)
            {
                break
            }
            const start = this.X + 8 + noise(this.seed, i) * 14
            const length = 14 + noise(this.seed + 9, i) * 24
            line(start, Y, start + length, Y + 2)
        }
        noStroke()
    }
}
