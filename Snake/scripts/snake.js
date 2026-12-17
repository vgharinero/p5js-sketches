// Named Direction.* so they don't clash with p5's own LEFT / RIGHT constants.
const Direction = Object.freeze({ UP: 0, DOWN: 1, LEFT: 2, RIGHT: 3 })

const DIRECTION_VECTORS = [
    { X: 0, Y: -1 },
    { X: 0, Y: 1 },
    { X: -1, Y: 0 },
    { X: 1, Y: 0 },
]

function opposite(direction)
{
    return direction ^ 1
}

class Snake
{
    constructor(cols, rows)
    {
        this.cols = cols
        this.rows = rows
        this.reset()
    }

    reset()
    {
        this.direction = Direction.DOWN
        this.queuedTurns = []
        this.length = 4
        this.dead = false

        // Body cells in grid coordinates, tail first and head last.
        const startX = this.cols / 2 - 1
        const startY = this.rows / 2 - 1
        this.body = []
        for (let i = this.length - 1; i >= 0; i--)
        {
            this.body.push({ X: startX, Y: startY - i })
        }
    }

    get head()
    {
        return this.body[this.body.length - 1]
    }

    // Turns are queued so two quick key presses within one tick both count,
    // and a turn can never reverse the snake into itself.
    turn(direction)
    {
        const current = this.queuedTurns.length ? this.queuedTurns[this.queuedTurns.length - 1] : this.direction
        if (direction === current || direction === opposite(current) || this.queuedTurns.length >= 2)
        {
            return
        }
        this.queuedTurns.push(direction)
    }

    update()
    {
        if (this.queuedTurns.length)
        {
            this.direction = this.queuedTurns.shift()
        }

        const step = DIRECTION_VECTORS[this.direction]
        const next = {
            X: (this.head.X + step.X + this.cols) % this.cols,
            Y: (this.head.Y + step.Y + this.rows) % this.rows,
        }

        // The tail moves out of the way this tick unless the snake is growing.
        const growing = this.body.length < this.length
        const obstacles = growing ? this.body : this.body.slice(1)
        if (obstacles.some(cell => cell.X === next.X && cell.Y === next.Y))
        {
            this.dead = true
            return
        }

        this.body.push(next)
        while (this.body.length > this.length)
        {
            this.body.shift()
        }
    }

    occupies(point)
    {
        return this.body.some(cell => cell.X === point.X && cell.Y === point.Y)
    }

    eat()
    {
        this.length++
    }

    show(cellSize)
    {
        strokeWeight(3)
        stroke(15)
        fill(this.dead ? 'gray' : 'white')
        this.body.forEach(cell => rect(cell.X * cellSize, cell.Y * cellSize, cellSize, cellSize))

        const X = this.head.X * cellSize
        const Y = this.head.Y * cellSize
        noStroke()
        fill('black')
        switch (this.direction)
        {
            case Direction.UP:
                rect(X + 8, Y + 10, 6, 6)
                rect(X + 26, Y + 10, 6, 6)
                break
            case Direction.DOWN:
                rect(X + 8, Y + 24, 6, 6)
                rect(X + 26, Y + 24, 6, 6)
                break
            case Direction.LEFT:
                rect(X + 10, Y + 8, 6, 6)
                rect(X + 10, Y + 26, 6, 6)
                break
            case Direction.RIGHT:
                rect(X + 24, Y + 8, 6, 6)
                rect(X + 24, Y + 26, 6, 6)
                break
        }
    }
}
