const BULLET_SPEED = 520

class Bullet
{
    constructor(type, X, Y)
    {
        this.type = type
        this.sheet = 'shot_' + TYPE_INFO[type].key
        this.X = X
        this.Y = Y
        this.radius = 9
        this.time = 0
        this.destroyed = false
    }

    update(dt)
    {
        this.X += BULLET_SPEED * dt
        this.time += dt
        if (this.X > width + 40)
        {
            this.destroyed = true
        }
    }

    collides(enemy)
    {
        return dist(this.X, this.Y, enemy.X, enemy.Y) < this.radius + enemy.size * 0.4
    }

    show()
    {
        drawSprite(this.sheet, Math.floor(this.time * 18) % sprites[this.sheet].frames, this.X, this.Y)
    }
}
