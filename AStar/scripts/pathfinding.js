// Grid pathfinding: A*, Dijkstra and greedy best-first search.
//
// The search runs one node at a time through Search.step(), so the sketch can
// animate it, and the same code runs to completion in the unit tests.
// Grids are arrays of rows: grid[y][x] is WALL (1) or open (0).
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Pathfinding = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    const WALL = 1

    // How each algorithm ranks open nodes: priority = g * weight.g + h * weight.h
    //  - A*:       cost so far + estimated cost to go (shortest path, few nodes visited)
    //  - Dijkstra: cost so far only (shortest path, visits everything nearby)
    //  - Greedy:   estimate only (fast, but the path is not always the shortest)
    const ALGORITHMS = {
        astar: { name: 'A*', weight: { g: 1, h: 1 } },
        dijkstra: { name: 'Dijkstra', weight: { g: 1, h: 0 } },
        greedy: { name: 'Greedy best-first', weight: { g: 0, h: 1 } },
    }

    const DIRECTIONS = [
        { x: 0, y: -1 },
        { x: 1, y: 0 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
    ]

    // Binary min-heap. Much faster than re-sorting an array on every step.
    class MinHeap
    {
        constructor(compare)
        {
            this.items = []
            this.compare = compare
        }

        get size()
        {
            return this.items.length
        }

        push(item)
        {
            const items = this.items
            items.push(item)
            let i = items.length - 1
            while (i > 0)
            {
                const parent = (i - 1) >> 1
                if (this.compare(items[i], items[parent]) >= 0)
                {
                    break
                }
                ;[items[i], items[parent]] = [items[parent], items[i]]
                i = parent
            }
        }

        pop()
        {
            const items = this.items
            const top = items[0]
            const last = items.pop()
            if (items.length > 0)
            {
                items[0] = last
                let i = 0
                for (;;)
                {
                    const left = i * 2 + 1
                    const right = left + 1
                    let smallest = i
                    if (left < items.length && this.compare(items[left], items[smallest]) < 0)
                    {
                        smallest = left
                    }
                    if (right < items.length && this.compare(items[right], items[smallest]) < 0)
                    {
                        smallest = right
                    }
                    if (smallest === i)
                    {
                        break
                    }
                    ;[items[i], items[smallest]] = [items[smallest], items[i]]
                    i = smallest
                }
            }
            return top
        }
    }

    function manhattan(a, b)
    {
        return Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
    }

    function isOpen(grid, x, y)
    {
        return y >= 0 && y < grid.length && x >= 0 && x < grid[y].length && grid[y][x] !== WALL
    }

    class Search
    {
        constructor(grid, start, goal, algorithm = 'astar')
        {
            if (!ALGORITHMS[algorithm])
            {
                throw new Error('Unknown algorithm: ' + algorithm)
            }
            this.grid = grid
            this.cols = grid[0].length
            this.start = start
            this.goal = goal
            this.weight = ALGORITHMS[algorithm].weight

            this.status = 'searching' // 'searching' | 'found' | 'no-path'
            this.path = null
            this.current = null

            this.gScore = new Map()
            this.cameFrom = new Map()
            this.closed = new Set()
            this.open = new Set()

            // Ties on priority go to the node closer to the goal, then to the oldest one,
            // which keeps the search direct and the results deterministic.
            this.counter = 0
            this.heap = new MinHeap((a, b) => a.priority - b.priority || a.h - b.h || a.order - b.order)

            if (!isOpen(grid, start.x, start.y) || !isOpen(grid, goal.x, goal.y))
            {
                this.status = 'no-path'
                return
            }
            this.gScore.set(this.key(start), 0)
            this.enqueue(start, 0)
        }

        key(node)
        {
            return node.y * this.cols + node.x
        }

        enqueue(node, g)
        {
            const h = manhattan(node, this.goal)
            this.heap.push({
                x: node.x,
                y: node.y,
                g,
                h,
                priority: g * this.weight.g + h * this.weight.h,
                order: this.counter++,
            })
            this.open.add(this.key(node))
        }

        // Expands one node. Returns the status after the step.
        step()
        {
            if (this.status !== 'searching')
            {
                return this.status
            }

            // Skip stale heap entries for nodes that were already expanded
            // (a node is pushed again whenever a cheaper route to it is found).
            let current
            do
            {
                if (this.heap.size === 0)
                {
                    this.status = 'no-path'
                    this.current = null
                    return this.status
                }
                current = this.heap.pop()
            }
            while (this.closed.has(this.key(current)))

            const currentKey = this.key(current)
            this.current = current
            this.open.delete(currentKey)
            this.closed.add(currentKey)

            if (current.x === this.goal.x && current.y === this.goal.y)
            {
                this.status = 'found'
                this.path = this.reconstructPath(current)
                return this.status
            }

            const g = this.gScore.get(currentKey)
            for (const direction of DIRECTIONS)
            {
                const next = { x: current.x + direction.x, y: current.y + direction.y }
                if (!isOpen(this.grid, next.x, next.y))
                {
                    continue
                }
                const nextKey = this.key(next)
                if (this.closed.has(nextKey))
                {
                    continue
                }
                const tentative = g + 1
                if (tentative < (this.gScore.has(nextKey) ? this.gScore.get(nextKey) : Infinity))
                {
                    this.gScore.set(nextKey, tentative)
                    this.cameFrom.set(nextKey, current)
                    this.enqueue(next, tentative)
                }
            }
            return this.status
        }

        // Runs the search to the end.
        run()
        {
            while (this.step() === 'searching')
            {
                // keep expanding
            }
            return this
        }

        reconstructPath(node)
        {
            const path = [{ x: node.x, y: node.y }]
            let key = this.key(node)
            while (this.cameFrom.has(key))
            {
                const previous = this.cameFrom.get(key)
                path.push({ x: previous.x, y: previous.y })
                key = this.key(previous)
            }
            return path.reverse()
        }
    }

    // Convenience: the path from start to goal (both included), or null.
    function findPath(grid, start, goal, algorithm = 'astar')
    {
        return new Search(grid, start, goal, algorithm).run().path
    }

    return { WALL, ALGORITHMS, MinHeap, Search, findPath, manhattan }
})
