const BULLET_SPEED = 520

class Bullet
{
    constructor(type, X, Y)
    {
        this.type = type
        this.X = X
        this.Y = Y
        this.radius = 9
        this.spin = 0
        this.destroyed = false
    }

    update(dt)
    {
        this.X += BULLET_SPEED * dt
        this.spin += dt * 12
        if (this.X > width + 20)
        {
            this.destroyed = true
        }
        // A short trail of sparks in the element's colour
        if (random() < (this.type === Type.EMBER ? 0.8 : 0.4))
        {
            effects.spark(this.X - 8, this.Y + random(-3, 3), TYPE_INFO[this.type].glow, -80, random(-25, 25), random(2, 4), 0.25)
        }
    }

    collides(enemy)
    {
        return dist(this.X, this.Y, enemy.X, enemy.Y) < this.radius + enemy.size * 0.4
    }

    show()
    {
        const info = TYPE_INFO[this.type]
        drawGlow(this.X, this.Y, 54, info.glow, 0.7)

        push()
        translate(this.X, this.Y)
        stroke(info.dark)
        strokeWeight(1.5)
        strokeJoin(ROUND)
        if (this.type === Type.LEAF)
        {
            // A spinning blade of leaf
            rotate(this.spin)
            fill(info.light)
            translate(-10, 0)
            rotate(HALF_PI)
            leafShape(20, 7)
            stroke(info.dark)
            line(0, 0, 0, -18)
        }
        else if (this.type === Type.TIDE)
        {
            // A droplet, pointing back along its path
            fill(info.light)
            beginShape()
            vertex(-17, 0)
            bezierVertex(-8, -3, -4, -7, 2, -7)
            bezierVertex(7, -7, 9, -3, 9, 0)
            bezierVertex(9, 3, 7, 7, 2, 7)
            bezierVertex(-4, 7, -8, 3, -17, 0)
            endShape(CLOSE)
            noStroke()
            fill(255, 220)
            circle(3, -2, 5)
        }
        else
        {
            // A fireball with a white-hot core
            noStroke()
            fill(info.color)
            beginShape()
            for (let i = 0; i < 10; i++)
            {
                const a = (i / 10) * TWO_PI
                const r = (i % 2 ? 7 : 10) + (a > HALF_PI && a < PI * 1.5 ? 4 : 0)
                vertex(Math.cos(a) * r, Math.sin(a) * r * 0.8)
            }
            endShape(CLOSE)
            fill(info.light)
            circle(1, 0, 11)
            fill(255, 250, 230)
            circle(2, 0, 5)
        }
        pop()
    }
}
