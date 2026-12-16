// Enemy tiers: bigger ones are tougher, hit harder and are worth more.
const ENEMY_TIERS = [
    { name: 'Wisp', size: 34, hp: 2, attack: 6, points: 10, speed: 140 },
    { name: 'Shade', size: 46, hp: 4, attack: 10, points: 25, speed: 110 },
    { name: 'Wraith', size: 60, hp: 6, attack: 16, points: 50, speed: 85 },
]

class Enemy
{
    constructor(type, tier, X, Y)
    {
        Object.assign(this, ENEMY_TIERS[tier])
        this.type = type
        this.tier = tier
        this.X = X
        this.baseY = Y
        this.Y = Y
        this.maxHP = this.hp
        this.phase = random(TWO_PI)
        this.flash = 0
        this.dead = false
    }

    update(dt)
    {
        this.X -= this.speed * dt
        this.phase += dt * 3
        this.Y = this.baseY + Math.sin(this.phase) * 18
        this.flash = Math.max(0, this.flash - dt)
    }

    get escaped()
    {
        return this.X < -this.size
    }

    // Applies a hit and returns the damage dealt.
    hit(type)
    {
        const multiplier = effectiveness(type, this.type)
        this.hp -= multiplier
        if (multiplier > 0)
        {
            this.flash = 0.1
        }
        if (this.hp <= 0)
        {
            this.dead = true
        }
        return multiplier
    }

    show()
    {
        const info = TYPE_INFO[this.type]
        const s = this.size
        const t = this.phase

        drawGlow(this.X, this.Y, s * 2.4, info.glow, 0.22)

        push()
        translate(this.X, this.Y)
        if (this.flash > 0)
        {
            drawingContext.filter = 'brightness(2.2)'
        }
        if (this.type === Type.LEAF)
        {
            this.drawBramble(info, s, t)
        }
        else if (this.type === Type.TIDE)
        {
            this.drawJelly(info, s, t)
        }
        else
        {
            this.drawCinder(info, s, t)
        }
        drawingContext.filter = 'none'
        this.drawEyes(info, s)
        this.drawHealth(info, s)
        pop()
    }

    // A ball of thorny vines.
    drawBramble(info, s, t)
    {
        stroke(info.dark)
        strokeWeight(Math.max(1.5, s * 0.05))
        strokeJoin(ROUND)
        const spikes = 7 + this.tier * 2
        fill(info.color)
        for (let i = 0; i < spikes; i++)
        {
            const a = (i / spikes) * TWO_PI + t * 0.15
            push()
            rotate(a)
            triangle(s * 0.3, -s * 0.09, s * 0.3, s * 0.09, s * 0.6, 0)
            pop()
        }
        shadedFill(0, 0, s * 0.42, info.color, info.shadow, '#0d1a12')
        circle(0, 0, s * 0.8)
        noFill()
        stroke(withAlpha(info.color, 150))
        strokeWeight(Math.max(1, s * 0.035))
        arc(0, 0, s * 0.56, s * 0.5, PI * 0.9, PI * 1.6)
        arc(0, 0, s * 0.62, s * 0.58, PI * 0.1, PI * 0.6)
        noStroke()
    }

    // A jellyfish with a translucent bell and wavy tentacles.
    drawJelly(info, s, t)
    {
        noFill()
        strokeCap(ROUND)
        const legs = 4 + this.tier
        for (let i = 0; i < legs; i++)
        {
            const X = map(i, 0, legs - 1, -s * 0.28, s * 0.28)
            stroke(withAlpha(info.color, 170))
            strokeWeight(Math.max(1.5, s * 0.05))
            beginShape()
            for (let k = 0; k <= 6; k++)
            {
                const Y = s * 0.05 + k * s * 0.09
                vertex(X + Math.sin(t * 2 + k * 0.9 + i) * s * 0.06 + k * s * 0.02, Y)
            }
            endShape()
        }
        stroke(info.dark)
        strokeWeight(Math.max(1.5, s * 0.045))
        shadedFill(0, -s * 0.1, s * 0.45, info.light, info.color, info.shadow)
        drawingContext.globalAlpha = 0.92
        const squish = 1 + Math.sin(t * 2) * 0.06
        arc(0, s * 0.06, s * 0.86 * squish, s * 0.9 / squish, PI, TWO_PI, CHORD)
        drawingContext.globalAlpha = 1
        noStroke()
        fill(255, 255, 255, 90)
        ellipse(-s * 0.16, -s * 0.22, s * 0.18, s * 0.1)
        fill(withAlpha(info.light, 120))
        for (let i = 0; i < 3; i++)
        {
            circle(-s * 0.22 + i * s * 0.22, s * 0.02, s * 0.06)
        }
    }

    // A smouldering flame with a dark, sooty heart.
    drawCinder(info, s, t)
    {
        stroke(info.dark)
        strokeWeight(Math.max(1.5, s * 0.045))
        strokeJoin(ROUND)
        const tongues = 3 + this.tier
        for (let i = 0; i < tongues; i++)
        {
            const flicker = 1 + Math.sin(t * 4 + i * 1.7) * 0.15
            push()
            translate(map(i, 0, tongues - 1, -s * 0.22, s * 0.22), -s * 0.05)
            rotate(map(i, 0, tongues - 1, -0.5, 0.5) + 0.25)
            fill(info.color)
            flameShape(s * 0.62 * flicker, s * 0.15)
            noStroke()
            fill(info.light)
            flameShape(s * 0.3 * flicker, s * 0.06)
            pop()
            stroke(info.dark)
        }
        shadedFill(0, s * 0.06, s * 0.4, '#5a3030', info.shadow, '#120a0c')
        ellipse(0, s * 0.08, s * 0.74, s * 0.66)
        noStroke()
        fill(withAlpha(info.color, 170))
        ellipse(0, s * 0.3, s * 0.42, s * 0.1)
    }

    // Angry eyes looking left, towards the player.
    drawEyes(info, s)
    {
        const Y = this.type === Type.TIDE ? -s * 0.08 : s * 0.02
        const eyes = [-s * 0.15, s * 0.1]
        noStroke()
        eyes.forEach(X =>
        {
            fill(255, 236, 170)
            ellipse(X, Y, s * 0.2, s * 0.17)
            fill(30, 10, 20)
            circle(X - s * 0.04, Y + s * 0.015, s * 0.09)
        })
        stroke(30, 10, 20)
        strokeWeight(Math.max(1.5, s * 0.05))
        strokeCap(ROUND)
        line(-s * 0.26, Y - s * 0.13, -s * 0.06, Y - s * 0.07)
        line(s * 0.2, Y - s * 0.13, s * 0.01, Y - s * 0.07)
        noStroke()
    }

    drawHealth(info, s)
    {
        if (this.hp >= this.maxHP)
        {
            return
        }
        const w = s * 0.8
        const Y = s * 0.66
        fill(8, 6, 24, 180)
        rect(-w / 2 - 2, Y - 2, w + 4, 7, 4)
        fill(info.light)
        rect(-w / 2, Y, w * Math.max(0, this.hp) / this.maxHP, 3, 2)
    }
}
