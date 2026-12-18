// Enemies are one moth species at three life stages. Later stages are tougher,
// hit harder and are worth more. `size` is the diameter used for collisions.
const ENEMY_TIERS = [
    { name: 'Caterpillar', size: 50, hp: 2, attack: 6, points: 10, speed: 140, bob: 10, fps: 10 },
    { name: 'Chrysalis', size: 56, hp: 4, attack: 10, points: 25, speed: 110, bob: 6, fps: 8 },
    { name: 'Moth', size: 76, hp: 6, attack: 16, points: 50, speed: 85, bob: 22, fps: 12 },
]

class Enemy
{
    constructor(type, tier, X, Y)
    {
        Object.assign(this, ENEMY_TIERS[tier])
        this.type = type
        this.tier = tier
        this.sheet = 'enemy_' + TYPE_INFO[type].key + '_' + (tier + 1)
        this.X = X
        this.baseY = Y
        this.Y = Y
        this.maxHP = this.hp
        this.phase = random(TWO_PI)
        this.animOffset = random(10)
        this.flash = 0
        this.dead = false
    }

    update(dt)
    {
        this.X -= this.speed * dt
        this.phase += dt * 3
        this.Y = this.baseY + Math.sin(this.phase) * this.bob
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
            this.flash = 0.12
        }
        if (this.hp <= 0)
        {
            this.dead = true
        }
        return multiplier
    }

    show()
    {
        const frame = loopFrame(this.sheet, this.fps, this.animOffset)
        drawSprite(this.sheet, frame, this.X, this.Y)
        if (this.flash > 0)
        {
            // Drawing the frame again additively makes it flash bright.
            drawSprite(this.sheet, frame, this.X, this.Y, { additive: true, alpha: this.flash / 0.12 })
        }

        // Health bar once it has taken damage
        if (this.hp < this.maxHP)
        {
            const sheet = sprites[this.sheet]
            const w = 36
            const Y = this.Y + sheet.h / 2 + 4
            noStroke()
            fill(16, 12, 32)
            rect(Math.round(this.X - w / 2 - 2), Math.round(Y - 2), w + 4, 7)
            fill(TYPE_INFO[this.type].light)
            rect(Math.round(this.X - w / 2), Math.round(Y), Math.round(w * Math.max(0, this.hp) / this.maxHP), 3)
        }
    }
}
