const byId = id => document.getElementById(id)
const speedNames = ['Drift', 'Cruise', 'Boost']
const completed = new Set()
let printChart
let scenery
let chartIndex
let field
let bearing
let gear
let shot
let guide
let mode
let timeInFlight
let clock = 0
let hintShown = false
let pointerId = null

function setup()
{
    pixelDensity(1)
    const canvas = createCanvas(Orbit.BOUNDS.w, Orbit.BOUNDS.h).parent('stage')
    canvas.elt.setAttribute('aria-label', 'Starwake. Aim the comet with the pointer or adjust the angle with the buttons below.')
    printChart = makeSkyArt()
    wireControls(canvas.elt)
    loadChart(0)
}

function loadChart(index)
{
    chartIndex = index
    field = Charts[index]
    scenery = printChart(field)
    byId('chart').selectedIndex = index
    hintShown = false
    aim(...field.initial)
}

function aim(angle, speedIndex)
{
    const rounded = Math.round(angle * 4) / 4
    bearing = ((rounded + 540) % 360) - 180
    gear = speedIndex
    shot = Orbit.trace(field, bearing, Orbit.SPEEDS[gear])
    guide = new Path2D()
    for (const sample of shot.samples)
    {
        guide.lineTo(sample.x, sample.y)
    }
    mode = 'aim'
    timeInFlight = 0
    updateControls()
}

function launch()
{
    if (mode === 'won')
    {
        if (completed.size === Charts.length)
        {
            completed.clear()
            Charts.forEach((chart, index) => (byId('chart').options[index].textContent = chartLabel(index)))
            loadChart(0)
            return
        }
        let next = (chartIndex + 1) % Charts.length
        while (completed.has(next))
        {
            next = (next + 1) % Charts.length
        }
        loadChart(next)
        return
    }
    if (mode === 'flight')
    {
        aim(bearing, gear)
        return
    }
    mode = 'flight'
    timeInFlight = 0
    sfx.play({ type: 'sine', from: 180, to: 660, duration: 0.38, volume: 0.07 })
    updateControls()
}

function advance(dt)
{
    const last = timeInFlight
    timeInFlight += dt
    if (mode !== 'flight')
    {
        return
    }
    shot.hits.forEach(({ t }, i) =>
    {
        if (last < t && timeInFlight >= t)
        {
            const pitch = [523.25, 659.25, 784][i]
            sfx.play({ type: 'sine', from: pitch, duration: 0.95 })
            sfx.play({ type: 'sine', from: pitch * 2, duration: 0.45, volume: 0.04 })
            updateControls()
        }
    })
    for (const contact of shot.rebounds)
    {
        if (last < contact.t && timeInFlight >= contact.t)
        {
            sfx.play({ type: 'triangle', from: 330, to: 98, duration: 0.22, volume: 0.08 })
        }
    }
    if (timeInFlight >= shot.duration)
    {
        if (shot.hits.length === field.stars.length)
        {
            mode = 'won'
            completed.add(chartIndex)
            byId('chart').options[chartIndex].textContent = chartLabel(chartIndex) + ' ✓'
        }
        else
        {
            mode = 'miss'
            timeInFlight = 0
        }
        updateControls()
    }
}

function draw()
{
    const dt = Math.min(deltaTime / 1000, 0.1)
    clock += dt
    if (mode === 'flight' || mode === 'won')
    {
        advance(dt)
    }
    drawFlight(drawingContext)
}

function chartLabel(index)
{
    return String(index + 1).padStart(2, '0') + '  ' + Charts[index].name
}

function updateControls()
{
    const flying = mode === 'flight'
    const won = mode === 'won'
    const count = shot.hits.length
    byId('bearing').value = -bearing + '°'
    const nextLabel = completed.size === Charts.length ? 'Start over' : 'Next chart'
    byId('launch').textContent = flying ? 'Recall' : won ? nextLabel : 'Launch'
    byId('hint').textContent = hintShown ? 'Set aim' : 'Hint'
    for (const button of document.querySelectorAll('.group button, #hint'))
    {
        button.disabled = flying || won
        if (button.hasAttribute('data-speed'))
        {
            const active = Number(button.dataset.speed) === gear
            button.classList.toggle('active', active)
            button.setAttribute('aria-pressed', active)
        }
    }

    let tip = count === 3 ? 'All three lined up. Launch when ready!' : count + ' of 3 in reach. Try − and + or change speed.'
    if (flying)
    {
        tip = shot.hits.filter(hit => hit.t <= timeInFlight).length + ' of 3 caught'
    }
    else if (won)
    {
        tip = completed.size === Charts.length ? 'All six skies complete!' : 'Three caught! ' + completed.size + ' of 6 charts complete.'
    }
    else if (hintShown)
    {
        tip = 'Try ' + speedNames[field.hint[1]] + ' at ' + (-field.hint[0]) + '°. Use Set aim to line it up.'
    }
    else if (mode === 'miss')
    {
        tip = count + ' of 3 caught. Aim again or try another speed.'
    }
    if (byId('tip').textContent !== tip)
    {
        byId('tip').textContent = tip
    }
}

function wireControls(canvas)
{
    Charts.forEach((chart, index) => byId('chart').add(new Option(chartLabel(index))))
    byId('chart').onchange = event => loadChart(event.target.selectedIndex)
    byId('down').onclick = () => aim(bearing + 0.25, gear)
    byId('up').onclick = () => aim(bearing - 0.25, gear)
    byId('launch').onclick = launch
    byId('hint').onclick = () =>
    {
        hintShown = !hintShown
        if (hintShown)
        {
            updateControls()
        }
        else
        {
            aim(...field.hint)
        }
    }
    byId('sound').onclick = event =>
    {
        const muted = sfx.toggleMute()
        event.target.textContent = muted ? 'Sound off' : 'Sound on'
        event.target.setAttribute('aria-pressed', !muted)
    }
    for (const button of document.querySelectorAll('[data-speed]'))
    {
        button.onclick = () => aim(bearing, Number(button.dataset.speed))
    }

    function aimAtPointer(event)
    {
        if (event.pointerId !== pointerId || mode === 'flight' || mode === 'won')
        {
            return
        }
        const bounds = canvas.getBoundingClientRect()
        const dx = (event.clientX - bounds.left) * width / bounds.width - field.origin.x
        const dy = (event.clientY - bounds.top) * height / bounds.height - field.origin.y
        if (Math.hypot(dx, dy) > 12)
        {
            aim(Math.atan2(dy, dx) * 180 / Math.PI, gear)
        }
    }

    canvas.onpointerdown = event =>
    {
        if (event.isPrimary && event.button === 0)
        {
            canvas.setPointerCapture(event.pointerId)
            pointerId = event.pointerId
            aimAtPointer(event)
        }
    }
    canvas.onpointermove = aimAtPointer
    canvas.onlostpointercapture = () => (pointerId = null)
}
