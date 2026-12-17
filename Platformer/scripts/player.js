// Physics constants are in pixels and seconds, so movement does not depend on the frame rate.
const RUN_SPEED = 260
const ACCELERATION = 2200
const GRAVITY = 2000
const JUMP_SPEED = 720
const JUMP_CUT = 0.45 // releasing jump early cuts the upward speed (variable jump height)
const MAX_FALL_SPEED = 900
const COYOTE_TIME = 0.08 // seconds you can still jump after running off a ledge
const JUMP_BUFFER = 0.1 // seconds a jump press is remembered before landing

class Player
{
    constructor(start)
    {
        this.width = 24
        this.height = 34
        this.reset(start)
    }

    reset(start)
    {
        this.X = start.X
        this.Y = start.Y + TILE - this.height
        this.velX = 0
        this.velY = 0
        this.onGround = false
        this.facing = 1
        this.coyote = 0
        this.jumpBuffer = 0
    }

    pressJump()
    {
        this.jumpBuffer = JUMP_BUFFER
    }

    releaseJump()
    {
        if (this.velY < 0)
        {
            this.velY *= JUMP_CUT
        }
    }

    update(dt, level, direction)
    {
        // Horizontal: accelerate towards the target speed.
        const target = direction * RUN_SPEED
        const change = ACCELERATION * dt
        this.velX = this.velX < target ? Math.min(this.velX + change, target) : Math.max(this.velX - change, target)
        if (direction !== 0)
        {
            this.facing = direction
        }

        // Jumping, with coyote time and input buffering so it feels responsive.
        this.coyote = this.onGround ? COYOTE_TIME : this.coyote - dt
        this.jumpBuffer -= dt
        if (this.jumpBuffer > 0 && this.coyote > 0)
        {
            this.velY = -JUMP_SPEED
            this.jumpBuffer = 0
            this.coyote = 0
            sfx.play({ type: 'square', from: 300, to: 600, duration: 0.1, volume: 0.08 })
        }

        this.velY = Math.min(this.velY + GRAVITY * dt, MAX_FALL_SPEED)

        // Move one axis at a time and push out of any tile we end up inside.
        this.X += this.velX * dt
        this.resolve(level, 'x')
        this.Y += this.velY * dt
        this.onGround = false
        this.resolve(level, 'y')
    }

    resolve(level, axis)
    {
        const left = Math.floor(this.X / TILE)
        const right = Math.floor((this.X + this.width - 0.01) / TILE)
        const top = Math.floor(this.Y / TILE)
        const bottom = Math.floor((this.Y + this.height - 0.01) / TILE)

        for (let ty = top; ty <= bottom; ty++)
        {
            for (let tx = left; tx <= right; tx++)
            {
                if (!isSolid(level, tx, ty))
                {
                    continue
                }
                if (axis === 'x')
                {
                    this.X = this.velX > 0 ? tx * TILE - this.width : (tx + 1) * TILE
                    this.velX = 0
                }
                else
                {
                    if (this.velY > 0)
                    {
                        this.Y = ty * TILE - this.height
                        this.onGround = true
                    }
                    else
                    {
                        this.Y = (ty + 1) * TILE
                    }
                    this.velY = 0
                }
                return
            }
        }
    }

    overlaps(box)
    {
        return this.X < box.X + box.width && this.X + this.width > box.X &&
            this.Y < box.Y + box.height && this.Y + this.height > box.Y
    }

    show()
    {
        push()
        translate(this.X + this.width / 2, this.Y + this.height)
        scale(this.facing, 1)

        // Stretch a little while in the air, bob while running.
        const stretch = this.onGround ? 1 - Math.abs(this.velX) / RUN_SPEED * 0.05 * Math.abs(Math.sin(millis() / 60)) : 1.06
        scale(1 / stretch, stretch)

        noStroke()
        fill('#ff5d73')
        rect(-this.width / 2, -this.height, this.width, this.height, 6)
        fill(255)
        rect(2, -this.height + 8, 8, 9, 2)
        fill(20)
        rect(6, -this.height + 10, 4, 5, 1)
        pop()
    }
}
