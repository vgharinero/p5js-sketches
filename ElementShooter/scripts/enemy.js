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
        push()
        translate(this.X, this.Y)
        noStroke()

        // Spiky aura
        fill(info.dark)
        beginShape()
        const spikes = 9
        for (let i = 0; i < spikes * 2; i++)
        {
            const angle = (i / (spikes * 2)) * TWO_PI + this.phase * 0.3
            const radius = (i % 2 === 0 ? 0.62 : 0.42) * s
            vertex(Math.cos(angle) * radius, Math.sin(angle) * radius)
        }
        endShape(CLOSE)

        fill(this.flash > 0 ? 255 : info.color)
        circle(0, 0, s * 0.75)

        // Angry eyes looking left, towards the player
        fill(255)
        ellipse(-s * 0.16, -s * 0.05, s * 0.2, s * 0.16)
        ellipse(s * 0.08, -s * 0.05, s * 0.2, s * 0.16)
        fill(20)
        circle(-s * 0.2, -s * 0.03, s * 0.09)
        circle(s * 0.04, -s * 0.03, s * 0.09)
        stroke(20)
        strokeWeight(2)
        line(-s * 0.27, -s * 0.17, -s * 0.06, -s * 0.1)
        line(s * 0.18, -s * 0.17, -s * 0.02, -s * 0.1)

        // Health pips
        noStroke()
        for (let i = 0; i < this.maxHP; i++)
        {
            fill(i < this.hp ? 255 : 80)
            rect(-s * 0.4 + i * (s * 0.8 / this.maxHP), s * 0.5, s * 0.8 / this.maxHP - 2, 4)
        }
        pop()
    }
}
