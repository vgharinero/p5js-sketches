// Maze generation with a randomized depth-first search ("recursive backtracker").
// Returns a grid where grid[y][x] is 1 for a wall and 0 for an open cell.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Maze = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    // cols and rows should be odd: open cells sit on odd coordinates, walls between them.
    // braid (0..1) is the chance of knocking out each remaining inner wall between two
    // corridors. A perfect maze (braid 0) has exactly one route between any two cells;
    // a braided one has loops, so different algorithms find different paths.
    function generateMaze(cols, rows, { random = Math.random, braid = 0 } = {})
    {
        const grid = Array.from({ length: rows }, () => new Array(cols).fill(1))
        const steps = [
            { x: 0, y: -2 },
            { x: 2, y: 0 },
            { x: 0, y: 2 },
            { x: -2, y: 0 },
        ]

        const stack = [{ x: 1, y: 1 }]
        grid[1][1] = 0
        while (stack.length)
        {
            const cell = stack[stack.length - 1]
            const options = steps
                .map(step => ({ x: cell.x + step.x, y: cell.y + step.y, between: { x: cell.x + step.x / 2, y: cell.y + step.y / 2 } }))
                .filter(next => next.x > 0 && next.x < cols - 1 && next.y > 0 && next.y < rows - 1 && grid[next.y][next.x] === 1)

            if (options.length === 0)
            {
                stack.pop()
                continue
            }
            const next = options[Math.floor(random() * options.length)]
            grid[next.between.y][next.between.x] = 0
            grid[next.y][next.x] = 0
            stack.push({ x: next.x, y: next.y })
        }

        if (braid > 0)
        {
            for (let y = 1; y < rows - 1; y++)
            {
                for (let x = 1; x < cols - 1; x++)
                {
                    const separatesRow = grid[y][x - 1] === 0 && grid[y][x + 1] === 0
                    const separatesColumn = grid[y - 1][x] === 0 && grid[y + 1][x] === 0
                    if (grid[y][x] === 1 && (separatesRow !== separatesColumn) && random() < braid)
                    {
                        grid[y][x] = 0
                    }
                }
            }
        }

        return grid
    }

    return { generateMaze }
})
