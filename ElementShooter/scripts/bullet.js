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
        if (this.type === Type.EMBER && random() < 0.5)
        {
            effects.particles.push({ X: this.X - 8, Y: this.Y + random(-3, 3), velX: -60, velY: random(-20, 20), life: 0.25, size: random(3, 6), color: '#ffb02e' })
        }
    }

    collides(enemy)
    {
        return dist(this.X, this.Y, enemy.X, enemy.Y) < this.radius + enemy.size * 0.4
    }

    show()
    {
        const info = TYPE_INFO[this.type]
        push()
        translate(this.X, this.Y)
        noStroke()
        if (this.type === Type.LEAF)
        {
            rotate(this.spin)
            fill(info.light)
            ellipse(0, 0, 20, 9)
            stroke(info.dark)
            strokeWeight(1.5)
            line(-9, 0, 9, 0)
        }
        else if (this.type === Type.TIDE)
        {
            fill(info.light)
            ellipse(0, 0, 18, 14)
            triangle(-6, -6, -6, 6, -18, 0)
            fill(255, 180)
            circle(3, -2, 5)
        }
        else
        {
            fill('#ffb02e')
            circle(0, 0, 18)
            fill('#fff2b0')
            circle(2, 0, 9)
        }
        pop()
    }
}
