// The paddle.
class Breaker
{
    constructor(width_, height_, X, Y)
    {
        this.width = width_
        this.height = height_
        this.X = X
        this.Y = Y
        this.speed = 10
        this.lastMouseX = null
    }

    get centerX()
    {
        return this.X + this.width / 2
    }

    update()
    {
        if (keyIsDown(LEFT_ARROW))
        {
            this.X -= this.speed
        }
        else if (keyIsDown(RIGHT_ARROW))
        {
            this.X += this.speed
        }
        else if (this.lastMouseX !== null && mouseX !== this.lastMouseX)
        {
            // Follow the mouse only while it is moving, so the keyboard still works.
            this.X = mouseX - this.width / 2
        }
        this.lastMouseX = mouseX

        this.X = constrain(this.X, 0, width - this.width)
    }

    show()
    {
        noStroke()
        fill('white')
        rect(this.X, this.Y, this.width, this.height, 6)
    }
}
