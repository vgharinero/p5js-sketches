const MAX_BOUNCE_ANGLE = Math.PI / 3

class Ball
{
    constructor(size, speed)
    {
        this.size = size
        this.radius = size / 2
        this.baseSpeed = speed
        this.reset()
    }

    reset()
    {
        this.speed = this.baseSpeed
        this.X_speed = 0
        this.Y_speed = 0
        this.launched = false
    }

    // Before launch the ball rides on top of the paddle.
    stickTo(breaker)
    {
        this.X = breaker.centerX
        this.Y = breaker.Y - this.radius - 1
    }

    launch()
    {
        const angle = random(-0.4, 0.4)
        this.X_speed = this.speed * Math.sin(angle)
        this.Y_speed = -this.speed * Math.cos(angle)
        this.launched = true
    }

    speedUp(amount)
    {
        const factor = (this.speed + amount) / this.speed
        this.speed += amount
        this.X_speed *= factor
        this.Y_speed *= factor
    }

    // Moves the ball and bounces it off the walls. Returns false if it fell out.
    update()
    {
        this.X += this.X_speed
        this.Y += this.Y_speed

        if (this.X - this.radius < 0 || this.X + this.radius > width)
        {
            this.X = constrain(this.X, this.radius, width - this.radius)
            this.X_speed *= -1
            sfx.play({ from: 300, duration: 0.03, volume: 0.05 })
        }
        if (this.Y - this.radius < 0)
        {
            this.Y = this.radius
            this.Y_speed *= -1
            sfx.play({ from: 300, duration: 0.03, volume: 0.05 })
        }
        return this.Y - this.radius < height
    }

    // The bounce angle depends on where the ball hits the paddle,
    // which is what lets the player aim.
    breakerCollision(breaker)
    {
        if (this.Y_speed <= 0 || !this.overlaps(breaker))
        {
            return
        }
        const offset = constrain((this.X - breaker.centerX) / (breaker.width / 2), -1, 1)
        const angle = offset * MAX_BOUNCE_ANGLE
        this.X_speed = this.speed * Math.sin(angle)
        this.Y_speed = -this.speed * Math.cos(angle)
        this.Y = breaker.Y - this.radius
        sfx.play({ from: 220, to: 330, duration: 0.06 })
    }

    // Circle-vs-rectangle test against anything with X, Y, width and height.
    overlaps(box)
    {
        const closestX = constrain(this.X, box.X, box.X + box.width)
        const closestY = constrain(this.Y, box.Y, box.Y + box.height)
        return (this.X - closestX) ** 2 + (this.Y - closestY) ** 2 <= this.radius ** 2
    }

    show()
    {
        noStroke()
        fill('white')
        circle(this.X, this.Y, this.size)
    }
}
