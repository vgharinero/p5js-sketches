const COLS = 41
const ROWS = 25
const CELL = 24

const COLORS = {
    empty: '#14171e',
    wall: '#525b6e',
    open: '#4fa3e0',
    closed: '#24415f',
    path: '#ffd166',
    start: '#3ccf7a',
    goal: '#ff5d73',
    grid: '#0f1115',
}

let grid
let start = { x: 1, y: 1 }
let goal = { x: COLS - 2, y: ROWS - 2 }

let search = null
let running = false
// After a search finishes, edits re-run it instantly so you can see the path react.
let live = false

let dragging = null // 'start' | 'goal' | 'wall' | 'erase'
let lastCell = null
const ui = {}

function setup()
{
    createCanvas(COLS * CELL, ROWS * CELL).parent('stage')

    ui.algorithm = select('#algorithm')
    ui.run = select('#run')
    ui.step = select('#step')
    ui.speed = select('#speed')
    ui.stats = select('#stats')

    ui.algorithm.changed(() => restartSearch())
    ui.run.mousePressed(toggleRun)
    ui.step.mousePressed(stepOnce)
    select('#maze').mousePressed(newMaze)
    select('#clear').mousePressed(clearWalls)

    newMaze()
}

// ---------- Search control ----------

function newSearch()
{
    return new Pathfinding.Search(grid, start, goal, ui.algorithm.value())
}

function toggleRun()
{
    if (running)
    {
        running = false
    }
    else
    {
        if (!search || search.status !== 'searching')
        {
            search = newSearch()
        }
        live = false
        running = true
    }
    updateUi()
}

function stepOnce()
{
    running = false
    if (!search || search.status !== 'searching')
    {
        search = newSearch()
        live = false
    }
    search.step()
    updateUi()
}

// Called after any edit to the grid, start, goal or algorithm.
function restartSearch()
{
    if (live)
    {
        search = newSearch().run()
    }
    else if (running)
    {
        search = newSearch()
    }
    else
    {
        search = null
    }
    updateUi()
}

function stepsPerFrame()
{
    // Slider 1..10 maps to 1..~200 nodes per frame.
    return Math.round(Math.pow(1.8, Number(ui.speed.value()) - 1))
}

// ---------- Grid editing ----------

function newMaze()
{
    grid = Maze.generateMaze(COLS, ROWS, { braid: 0.12 })
    // Keep start and goal on open cells (mazes have open cells at odd coordinates).
    start = { x: 1, y: 1 }
    goal = { x: COLS - 2, y: ROWS - 2 }
    live = false
    search = newSearch()
    running = true
    updateUi()
}

function clearWalls()
{
    grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0))
    restartSearch()
}

function cellUnderMouse()
{
    const x = Math.floor(mouseX / CELL)
    const y = Math.floor(mouseY / CELL)
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS)
    {
        return null
    }
    return { x, y }
}

function same(a, b)
{
    return a.x === b.x && a.y === b.y
}

function mousePressed()
{
    const cell = cellUnderMouse()
    if (!cell)
    {
        return
    }
    if (same(cell, start))
    {
        dragging = 'start'
    }
    else if (same(cell, goal))
    {
        dragging = 'goal'
    }
    else
    {
        dragging = grid[cell.y][cell.x] === Pathfinding.WALL ? 'erase' : 'wall'
        paint(cell)
    }
    lastCell = cell
    // Only swallow the event on the canvas, so the toolbar keeps working.
    return false
}

function mouseDragged()
{
    const cell = cellUnderMouse()
    if (!cell || !dragging)
    {
        return
    }
    if (dragging === 'start' || dragging === 'goal')
    {
        const other = dragging === 'start' ? goal : start
        const current = dragging === 'start' ? start : goal
        if (!same(cell, current) && !same(cell, other) && grid[cell.y][cell.x] !== Pathfinding.WALL)
        {
            if (dragging === 'start')
            {
                start = cell
            }
            else
            {
                goal = cell
            }
            restartSearch()
        }
    }
    else
    {
        // Fast mouse moves skip cells, so paint every cell on the line since the last event.
        cellsBetween(lastCell || cell, cell).forEach(paint)
    }
    lastCell = cell
    return false
}

function mouseReleased()
{
    dragging = null
    lastCell = null
}

function cellsBetween(a, b)
{
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))
    const cells = []
    for (let i = 1; i <= steps; i++)
    {
        cells.push({
            x: Math.round(a.x + (b.x - a.x) * i / steps),
            y: Math.round(a.y + (b.y - a.y) * i / steps),
        })
    }
    return steps === 0 ? [b] : cells
}

function paint(cell)
{
    if (same(cell, start) || same(cell, goal))
    {
        return
    }
    const value = dragging === 'wall' ? Pathfinding.WALL : 0
    if (grid[cell.y][cell.x] !== value)
    {
        grid[cell.y][cell.x] = value
        restartSearch()
    }
}

function keyPressed()
{
    if (document.activeElement && document.activeElement.tagName === 'INPUT')
    {
        return
    }
    if (key === ' ')
    {
        toggleRun()
        return false
    }
    if (key === 'm' || key === 'M')
    {
        newMaze()
    }
}

// ---------- Drawing ----------

function draw()
{
    if (running && search)
    {
        for (let i = 0; i < stepsPerFrame() && search.step() === 'searching'; i++)
        {
            // advance the animation
        }
        if (search.status !== 'searching')
        {
            running = false
            live = true
        }
        updateUi()
    }

    drawGrid()
    drawPath()
    drawEndpoint(start, COLORS.start)
    drawEndpoint(goal, COLORS.goal)
}

function drawGrid()
{
    stroke(COLORS.grid)
    strokeWeight(1)
    for (let y = 0; y < ROWS; y++)
    {
        for (let x = 0; x < COLS; x++)
        {
            fill(cellColor(x, y))
            rect(x * CELL, y * CELL, CELL, CELL)
        }
    }

    if (search && search.current && search.status === 'searching')
    {
        noFill()
        stroke(255)
        strokeWeight(2)
        rect(search.current.x * CELL + 2, search.current.y * CELL + 2, CELL - 4, CELL - 4)
    }
}

function cellColor(x, y)
{
    if (grid[y][x] === Pathfinding.WALL)
    {
        return COLORS.wall
    }
    if (search)
    {
        const key = y * COLS + x
        if (search.closed.has(key))
        {
            return COLORS.closed
        }
        if (search.open.has(key))
        {
            return COLORS.open
        }
    }
    return COLORS.empty
}

function drawPath()
{
    if (!search || !search.path)
    {
        return
    }
    noFill()
    stroke(COLORS.path)
    strokeWeight(CELL * 0.35)
    strokeJoin(ROUND)
    beginShape()
    search.path.forEach(node => vertex(node.x * CELL + CELL / 2, node.y * CELL + CELL / 2))
    endShape()
}

function drawEndpoint(node, color_)
{
    noStroke()
    fill(color_)
    rect(node.x * CELL + 2, node.y * CELL + 2, CELL - 4, CELL - 4, 5)
}

function updateUi()
{
    ui.run.html(running ? 'Pause' : 'Run')
    ui.run.elt.classList.toggle('active', running)

    if (!search)
    {
        ui.stats.html('')
        return
    }
    let text = 'Visited ' + search.closed.size
    if (search.status === 'found')
    {
        text += ' · path ' + (search.path.length - 1) + ' steps'
    }
    else if (search.status === 'no-path')
    {
        text += ' · no path'
    }
    ui.stats.html(text)
}
