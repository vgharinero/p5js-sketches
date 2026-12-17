const GOLD = '#ffd47d'
const MINT = '#87fff4'
const CREAM = '#fff3d2'
const TURN = Math.PI * 2

function ring(ctx, x, y, r, ink, weight = 1)
{
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TURN)
    ctx.strokeStyle = ink
    ctx.lineWidth = weight
    ctx.stroke()
}

function disc(ctx, x, y, r, ink)
{
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TURN)
    ctx.fillStyle = ink
    ctx.fill()
}

function drawFlight(ctx)
{
    const aiming = mode === 'aim' || mode === 'miss'
    const t = aiming ? 0 : Math.min(shot.duration, timeInFlight)
    ctx.drawImage(scenery, 0, 0)
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    // The dots are evenly spaced in time. They spread out as gravity
    // accelerates the comet, then bunch up again on the way out.
    ctx.lineWidth = mode === 'won' ? 2.5 : 1.5
    ctx.strokeStyle = mode === 'won' ? MINT : '#8ffdfd66'
    ctx.stroke(guide)
    ctx.beginPath()
    for (let seconds = t + clock % 0.062; seconds < shot.duration; seconds += 0.062)
    {
        const p = Orbit.positionAt(shot, seconds)
        ctx.moveTo(p.x + 2.3, p.y)
        ctx.arc(p.x, p.y, 2.3, 0, TURN)
    }
    ctx.fillStyle = MINT
    ctx.fill()
    for (const contact of shot.rebounds)
    {
        ring(ctx, contact.x, contact.y, 6, CREAM, 2)
        if (timeInFlight > contact.t)
        {
            burst(ctx, contact, timeInFlight - contact.t, MINT)
        }
    }
    for (const star of field.stars)
    {
        const hit = shot.hits.find(item => item.star === star)
        drawStar(ctx, star, hit)
    }
    comet(ctx, t)
    chartTitle(ctx, aiming)
    if (mode === 'won')
    {
        drawResult(ctx)
    }
    ctx.restore()
}

function drawStar(ctx, star, hit)
{
    const { x, y } = star
    const caught = hit && hit.t <= timeInFlight
    const pulse = Math.sin(clock * 3 + x)
    const ink = hit ? MINT : GOLD
    halo(ctx, x, y, 56 + pulse * 6, hit ? '#41fbe890' : '#ff9e3185')
    if (caught)
    {
        burst(ctx, star, timeInFlight - hit.t, GOLD)
    }
    ctx.save()
    ctx.translate(x, y)
    if (!hit)
    {
        ctx.setLineDash([3, 6])
    }
    ring(ctx, 0, 0, Orbit.REACH, ink + 'ab', 1.4)
    ctx.setLineDash([])
    ctx.rotate(clock * 0.35)
    for (let i = 0; i < 4; i++)
    {
        ctx.rotate(TURN / 4)
        disc(ctx, Orbit.REACH, 0, 2, ink)
    }
    ctx.restore()
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 1.18)
    ctx.fillStyle = '#ffad49'
    sparkle(ctx, 0, 0, 21 + pulse)
    ctx.fillStyle = caught ? MINT : '#fff7bf'
    sparkle(ctx, 0, 0, 16 + pulse)
    disc(ctx, 0, 0, 3, '#ffffff')
    ctx.restore()
}

function burst(ctx, site, age, ink)
{
    if (age > 0.85)
    {
        return
    }
    ctx.save()
    const u = age / 0.85
    ctx.globalAlpha = 1 - u
    ring(ctx, site.x, site.y, 12 + 65 * u, ink, 2 - u)
    ctx.fillStyle = ink
    for (let i = 0; i < 22; i++)
    {
        const a = i * 2.4
        const d = (25 + (i * 33) % 62) * Math.sqrt(u)
        sparkle(ctx, site.x + d * Math.cos(a), site.y + d * Math.sin(a), 5 - 3 * u)
    }
    ctx.restore()
}

// A tapered bundle of filaments, sampled backwards in time so the wake
// follows the same curves and bank shots as its head.
function comet(ctx, t)
{
    const p = Orbit.positionAt(shot, t)
    const a = bearing * Math.PI / 180
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    const tail = []
    for (let i = 0; i <= 32; i++)
    {
        const ago = t - i * 0.012
        tail.push(ago >= 0 ? Orbit.positionAt(shot, ago) : {
            x: field.origin.x + ago * 280 * dx,
            y: field.origin.y + ago * 280 * dy,
        })
    }
    const fade = ctx.createLinearGradient(p.x, p.y, tail[32].x, tail[32].y)
    fade.addColorStop(0, '#eeffff')
    fade.addColorStop(0.38, '#71fff8cf')
    fade.addColorStop(1, '#36d7fa00')
    ctx.strokeStyle = fade
    for (let strand = -3; strand <= 3; strand++)
    {
        ctx.beginPath()
        const k = Math.abs(strand)
        for (let i = 0; i < 33 - k * 3; i++)
        {
            const q = tail[i]
            const wave = strand * (1.8 + i / 8) + Math.sin(clock * 7 - i / 4 + strand) * i / 10
            const prev = tail[Math.max(0, i - 1)]
            const next = tail[Math.min(32, i + 1)]
            const ux = prev.x - next.x
            const uy = prev.y - next.y
            const offset = wave / Math.max(1, Math.hypot(ux, uy))
            ctx.lineTo(q.x - uy * offset, q.y + ux * offset)
        }
        ctx.lineWidth = 6 - k * 1.65
        ctx.stroke()
    }
    halo(ctx, p.x, p.y, 43, '#5ffffbca')
    disc(ctx, p.x, p.y, Orbit.COMET_RADIUS + 2, MINT)
    disc(ctx, p.x, p.y, Orbit.COMET_RADIUS, '#ffffff')
    if (t === 0)
    {
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(a)
        ring(ctx, 0, 0, 21, MINT + 'ae', 1.5)
        ctx.beginPath()
        ctx.moveTo(30, -8)
        ctx.lineTo(44, 0)
        ctx.lineTo(30, 8)
        ctx.strokeStyle = MINT
        ctx.lineWidth = 3
        ctx.stroke()
        ctx.restore()
    }
}

function chartTitle(ctx, aiming)
{
    ctx.fillStyle = CREAM
    ctx.font = 'italic bold 42px Georgia, serif'
    ctx.fillText('Starwake', 29, 55)
    ctx.fillStyle = GOLD
    sparkle(ctx, 213, 28, 9)
    ctx.font = 'bold 13px system-ui, sans-serif'
    ctx.letterSpacing = '2px'
    ctx.fillText(chartLabel(chartIndex).toUpperCase(), 32, 81)
    ctx.textAlign = 'right'
    const count = aiming ? shot.hits.length : shot.hits.filter(hit => hit.t <= timeInFlight).length
    ctx.fillStyle = MINT
    ctx.fillText(aiming ? 'IN REACH' : 'CAUGHT', 858, 44)
    ctx.fillStyle = CREAM
    ctx.font = 'bold 21px Georgia, serif'
    ctx.fillText(count + ' / 3', 930, 46)
}

function drawResult(ctx)
{
    const n = shot.rebounds.length
    const banks = n === 1 ? '1 rebound' : n + ' rebounds'
    ctx.globalAlpha = Math.min(1, (timeInFlight - shot.duration) * 3)
    ctx.textAlign = 'center'
    ctx.letterSpacing = '0px'
    ctx.fillStyle = '#0b1429ee'
    ctx.beginPath()
    ctx.roundRect(320, 16, 320, 72, 12)
    ctx.fill()
    ctx.fillStyle = GOLD
    sparkle(ctx, 349, 46, 10)
    sparkle(ctx, 611, 46, 10)
    ctx.font = 'italic bold 27px Georgia, serif'
    ctx.fillText(completed.size === Charts.length ? 'All skies complete' : 'Chart complete', 480, 49)
    ctx.font = 'bold 14px system-ui, sans-serif'
    ctx.fillStyle = CREAM
    ctx.fillText(shot.duration.toFixed(2) + ' s    ·    ' + banks, 480, 72)
}
