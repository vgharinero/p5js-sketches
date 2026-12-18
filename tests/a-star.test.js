const test = require('node:test')
const assert = require('node:assert/strict')

const { Search, findPath, MinHeap, WALL } = require('../sketches/a-star/scripts/pathfinding.js')
const { generateMaze } = require('../sketches/a-star/scripts/maze.js')

// Small seeded random generator so the "random" tests are reproducible.
function mulberry32(seed)
{
    return function ()
    {
        seed |= 0
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function emptyGrid(cols, rows)
{
    return Array.from({ length: rows }, () => new Array(cols).fill(0))
}

// Reference answer: breadth-first search gives the true shortest distance on an unweighted grid.
function bfsDistance(grid, start, goal)
{
    const seen = new Set([start.y * grid[0].length + start.x])
    let frontier = [start]
    for (let distance = 0; frontier.length; distance++)
    {
        const next = []
        for (const node of frontier)
        {
            if (node.x === goal.x && node.y === goal.y)
            {
                return distance
            }
            for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]])
            {
                const x = node.x + dx
                const y = node.y + dy
                const key = y * grid[0].length + x
                if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] !== WALL && !seen.has(key))
                {
                    seen.add(key)
                    next.push({ x, y })
                }
            }
        }
        frontier = next
    }
    return null
}

function assertValidPath(grid, path, start, goal)
{
    assert.deepEqual(path[0], start)
    assert.deepEqual(path[path.length - 1], goal)
    path.forEach((node, i) =>
    {
        assert.notEqual(grid[node.y][node.x], WALL, 'path goes through a wall at ' + JSON.stringify(node))
        if (i > 0)
        {
            const previous = path[i - 1]
            assert.equal(Math.abs(node.x - previous.x) + Math.abs(node.y - previous.y), 1, 'path is not contiguous')
        }
    })
}

// The hand-drawn map from the original 2019 version of this sketch.
const ORIGINAL_MAP = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
    [0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
]

test('MinHeap pops items in priority order', () =>
{
    const random = mulberry32(1)
    const heap = new MinHeap((a, b) => a - b)
    const values = Array.from({ length: 200 }, () => Math.floor(random() * 1000))
    values.forEach(v => heap.push(v))
    const popped = []
    while (heap.size)
    {
        popped.push(heap.pop())
    }
    assert.deepEqual(popped, [...values].sort((a, b) => a - b))
})

test('finds a straight path on an empty grid', () =>
{
    const path = findPath(emptyGrid(10, 1), { x: 0, y: 0 }, { x: 9, y: 0 })
    assert.equal(path.length, 10)
})

test('start equal to goal is a one-node path', () =>
{
    assert.deepEqual(findPath(emptyGrid(3, 3), { x: 1, y: 1 }, { x: 1, y: 1 }), [{ x: 1, y: 1 }])
})

test('can use the first row and first column (bug in the 2019 version)', () =>
{
    // The only way around the wall is through column 0.
    const grid = [
        [0, 0, 0],
        [0, 1, 1],
        [0, 0, 0],
    ]
    const path = findPath(grid, { x: 2, y: 0 }, { x: 2, y: 2 })
    assertValidPath(grid, path, { x: 2, y: 0 }, { x: 2, y: 2 })
    assert.equal(path.length - 1, 6)
})

test('finds the shortest path on the original 2019 map', () =>
{
    const start = { x: 0, y: 0 }
    const goal = { x: 21, y: 16 }
    const path = findPath(ORIGINAL_MAP, start, goal)
    assertValidPath(ORIGINAL_MAP, path, start, goal)
    assert.equal(path.length - 1, bfsDistance(ORIGINAL_MAP, start, goal))
})

test('reports no path when the goal is walled off', () =>
{
    const grid = [
        [0, 1, 0],
        [0, 1, 0],
        [0, 1, 0],
    ]
    const search = new Search(grid, { x: 0, y: 0 }, { x: 2, y: 2 }).run()
    assert.equal(search.status, 'no-path')
    assert.equal(search.path, null)
})

test('reports no path when start or goal is a wall', () =>
{
    const grid = [[1, 0, 0]]
    assert.equal(new Search(grid, { x: 0, y: 0 }, { x: 2, y: 0 }).run().status, 'no-path')
    assert.equal(new Search(grid, { x: 2, y: 0 }, { x: 0, y: 0 }).run().status, 'no-path')
})

test('A* and Dijkstra match BFS on random grids; greedy is never shorter', () =>
{
    const random = mulberry32(42)
    for (let trial = 0; trial < 300; trial++)
    {
        const cols = 5 + Math.floor(random() * 20)
        const rows = 5 + Math.floor(random() * 20)
        const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (random() < 0.3 ? WALL : 0)))
        const start = { x: 0, y: 0 }
        const goal = { x: cols - 1, y: rows - 1 }
        grid[start.y][start.x] = 0
        grid[goal.y][goal.x] = 0

        const expected = bfsDistance(grid, start, goal)
        for (const algorithm of ['astar', 'dijkstra', 'greedy'])
        {
            const path = findPath(grid, start, goal, algorithm)
            if (expected === null)
            {
                assert.equal(path, null, algorithm + ' found a path that does not exist')
                continue
            }
            assertValidPath(grid, path, start, goal)
            if (algorithm === 'greedy')
            {
                assert.ok(path.length - 1 >= expected)
            }
            else
            {
                assert.equal(path.length - 1, expected, algorithm + ' path is not the shortest (trial ' + trial + ')')
            }
        }
    }
})

test('A* expands fewer nodes than Dijkstra on an open grid', () =>
{
    const grid = emptyGrid(30, 30)
    const astar = new Search(grid, { x: 0, y: 0 }, { x: 29, y: 29 }, 'astar').run()
    const dijkstra = new Search(grid, { x: 0, y: 0 }, { x: 29, y: 29 }, 'dijkstra').run()
    assert.ok(astar.closed.size < dijkstra.closed.size)
})

test('step() advances one node at a time', () =>
{
    const search = new Search(emptyGrid(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 })
    const statuses = []
    while (search.status === 'searching')
    {
        statuses.push(search.step())
    }
    assert.deepEqual(statuses, ['searching', 'searching', 'searching', 'searching', 'found'])
})

test('unknown algorithm throws', () =>
{
    assert.throws(() => new Search(emptyGrid(2, 2), { x: 0, y: 0 }, { x: 1, y: 1 }, 'bogus'))
})

test('mazes have solid borders and every open cell is reachable', () =>
{
    for (const seed of [1, 2, 3])
    {
        const grid = generateMaze(41, 25, { random: mulberry32(seed) })
        assert.equal(grid.length, 25)
        assert.equal(grid[0].length, 41)
        for (let x = 0; x < 41; x++)
        {
            assert.equal(grid[0][x], WALL)
            assert.equal(grid[24][x], WALL)
        }
        for (let y = 0; y < 25; y++)
        {
            assert.equal(grid[y][0], WALL)
            assert.equal(grid[y][40], WALL)
        }
        for (let y = 1; y < 25; y += 2)
        {
            for (let x = 1; x < 41; x += 2)
            {
                assert.notEqual(bfsDistance(grid, { x: 1, y: 1 }, { x, y }), null, 'cell ' + x + ',' + y + ' is unreachable')
            }
        }
    }
})

test('mazes are reproducible with a seeded random function', () =>
{
    const a = generateMaze(21, 21, { random: mulberry32(7), braid: 0.2 })
    const b = generateMaze(21, 21, { random: mulberry32(7), braid: 0.2 })
    assert.deepEqual(a, b)
})

test('braiding opens extra walls', () =>
{
    const count = grid => grid.flat().filter(cell => cell === 0).length
    const perfect = generateMaze(41, 25, { random: mulberry32(9) })
    const braided = generateMaze(41, 25, { random: mulberry32(9), braid: 0.5 })
    assert.ok(count(braided) > count(perfect))
})
