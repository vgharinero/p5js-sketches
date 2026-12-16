const PILLAR_WIDTH = 64
const MIN_GAP = 150
const MAX_GAP = 190

// A pair of floating stone columns with a gap to fly through.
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
    }

    update(speed, dt)
    {
        this.X -= speed * dt
    }

    get offscreen()
    {
        return this.X + PILLAR_WIDTH < -10
    }

    // Circle-vs-rectangle test against both columns.
    hits(glider)
    {
        const closestX = constrain(glider.X, this.X, this.X + PILLAR_WIDTH)
        const boxes = [
            { top: -1000, bottom: this.gapTop },
            { top: this.gapBottom, bottom: this.groundY },
        ]
        return boxes.some(box =>
        {
            const closestY = constrain(glider.Y, box.top, box.bottom)
            return (glider.X - closestX) ** 2 + (glider.Y - closestY) ** 2 < HITBOX_RADIUS ** 2
        })
    }

    show(palette)
    {
        noStroke()
        this.drawColumn(0, this.gapTop, palette, true)
        this.drawColumn(this.gapBottom, this.groundY, palette, false)
    }

    drawColumn(top, bottom, palette, hanging)
    {
        fill(palette.pillar)
        rect(this.X, top, PILLAR_WIDTH, bottom - top)

        // Light edge and a few cracks so the stone has some texture.
        fill(palette.pillarLight)
        rect(this.X, top, 8, bottom - top)
        stroke(palette.pillarDark)
        strokeWeight(2)
        for (let i = 0; i < 3; i++)
        {
            const Y = top + (noise(this.seed, i) * (bottom - top))
            line(this.X + 16, Y, this.X + 30, Y + 10)
        }
        noStroke()

        // Capstone at the end facing the gap.
        const capY = hanging ? bottom - 18 : top
        fill(palette.pillarDark)
        rect(this.X - 5, capY, PILLAR_WIDTH + 10, 18, 4)
    }
}
