class Brick
{
    constructor(width_, height_, X, Y, color_)
    {
        this.width = width_
        this.height = height_
        this.X = X
        this.Y = Y
        this.color = color_
        this.broken = false
    }

    show()
    {
        if (this.broken)
        {
            return
        }
        strokeWeight(3)
        stroke(51)
        fill('white')
        rect(this.X, this.Y, this.width, this.height)
        noStroke()
        fill(this.color)
        rect(this.X + 5, this.Y + 5, this.width - 10, this.height - 10)
    }

    // Breaks the brick and bounces the ball off the side it hit.
    // Returns true if there was a hit.
    ballCollision(ball)
    {
        if (this.broken || !ball.overlaps(this))
        {
            return false
        }

        // Compare how deep the ball is on each axis: the shallower one is the side it came from.
        const overlapX = Math.min(ball.X + ball.radius - this.X, this.X + this.width - (ball.X - ball.radius))
        const overlapY = Math.min(ball.Y + ball.radius - this.Y, this.Y + this.height - (ball.Y - ball.radius))
        if (overlapX < overlapY)
        {
            ball.X_speed *= -1
        }
        else
        {
            ball.Y_speed *= -1
        }

        this.broken = true
        return true
    }
}
