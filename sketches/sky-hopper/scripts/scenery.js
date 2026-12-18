// The background: sky, sun or moon, mountains, clouds and hills, each layer
// scrolling slower the further away it is (parallax). Everything is generated
// from Perlin noise and a small hash, so nothing needs to be stored per frame.

// A stable pseudo-random number in [0, 1) for an integer, used to place trees.
function hash(n)
{
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return x - Math.floor(x)
}

// Fill style helpers that take p5 colours or CSS strings.
// Always returns a new colour: color() hands back the same object when given a
// p5.Color, so setting the alpha on it would change the caller's colour too.
function withAlpha(color_, alpha)
{
    const c = color(color_)
    return color(red(c), green(c), blue(c), alpha)
}

// We sometimes paint with a canvas gradient by setting drawingContext.fillStyle
// directly. p5 remembers the last fill() colour and skips re-applying it when it
// hasn't changed, so after a gradient the next fill() could silently keep the
// gradient. Forgetting p5's cached value makes the next fill() apply again.
function forgetFill()
{
    if (window._renderer)
    {
        window._renderer._cachedFillStyle = undefined
    }
}

function linearGradient(x0, y0, x1, y1, stops)
{
    forgetFill()
    const gradient = drawingContext.createLinearGradient(x0, y0, x1, y1)
    stops.forEach(([offset, color_]) => gradient.addColorStop(offset, color(color_).toString()))
    return gradient
}

function radialGradient(x, y, radius, stops)
{
    forgetFill()
    const gradient = drawingContext.createRadialGradient(x, y, 0, x, y, radius)
    stops.forEach(([offset, color_]) => gradient.addColorStop(offset, color(color_).toString()))
    return gradient
}

class Scenery
{
    constructor(palette, groundY)
    {
        this.palette = palette
        this.groundY = groundY
        this.distance = 0

        this.stars = Array.from({ length: 70 }, () => ({
            X: random(width), Y: random(groundY * 0.65), size: random(0.8, 2.2), phase: random(TWO_PI),
        }))
        this.clouds = Array.from({ length: 5 }, (_, i) => this.newCloud(random(width), i))
    }

    newCloud(X, i = floor(random(5)))
    {
        const near = i % 2 === 0
        return {
            X,
            Y: random(60, this.groundY * 0.5),
            size: near ? random(34, 48) : random(20, 30),
            parallax: near ? 0.35 : 0.18,
        }
    }

    update(dt, speed)
    {
        this.distance += speed * dt
        this.clouds.forEach((cloud, i) =>
        {
            cloud.X -= speed * cloud.parallax * dt + 4 * dt
            if (cloud.X < -cloud.size * 2)
            {
                this.clouds[i] = this.newCloud(width + cloud.size * 2, i)
            }
        })
    }

    drawBack()
    {
        const p = this.palette
        drawingContext.fillStyle = linearGradient(0, 0, 0, this.groundY, [[0, p.sky[0]], [0.55, p.sky[1]], [1, p.sky[2]]])
        drawingContext.fillRect(0, 0, width, height)

        if (p.stars)
        {
            this.drawStars()
        }
        this.drawSun()

        // Three mountain ranges, lighter and slower the further away they are.
        this.drawRidge(p.mountains[0], this.groundY - 40, 230, 0.004, 0.05, 1)
        this.drawRidge(p.mountains[1], this.groundY - 20, 170, 0.006, 0.11, 2)
        this.drawHaze()
        this.clouds.filter(cloud => cloud.parallax < 0.3).forEach(cloud => this.drawCloud(cloud))
        this.drawRidge(p.mountains[2], this.groundY, 110, 0.008, 0.2, 3)
        this.clouds.filter(cloud => cloud.parallax >= 0.3).forEach(cloud => this.drawCloud(cloud))

        // Rolling hills with round trees, just behind the pillars.
        this.drawHills(p.hills, this.groundY - 6, 34, 0.5, 'round')
    }

    drawFront()
    {
        const p = this.palette
        // The ground the plane can crash into, with pine trees on it.
        this.drawHills(p.hillsNear, this.groundY + 6, 10, 1, 'pine')

        // Darken towards the bottom of the screen, then a band of close bushes
        // that scroll faster than the ground, for depth.
        const shade = lerpColor(color(p.hillsNear), color(0), 0.35)
        drawingContext.fillStyle = linearGradient(0, this.groundY + 10, 0, height, [[0, withAlpha(shade, 0)], [1, shade]])
        drawingContext.fillRect(0, this.groundY + 10, width, height - this.groundY)
        fill(shade)
        beginShape()
        vertex(0, height)
        for (let X = 0; X <= width + 8; X += 8)
        {
            const bump = noise((X + this.distance * 1.4) * 0.03, 7.7)
            vertex(X, height - 18 - bump * 22)
        }
        vertex(width, height)
        endShape(CLOSE)

        noFill()
        stroke(withAlpha(p.grass, 110))
        strokeWeight(2)
        beginShape()
        for (let X = 0; X <= width + 8; X += 8)
        {
            vertex(X, this.hillY(X, this.groundY + 6, 10, 1) + 1)
        }
        endShape()
        noStroke()
    }

    drawVignette()
    {
        drawingContext.fillStyle = radialGradient(width / 2, height * 0.45, height * 0.75, [
            [0.55, 'rgba(0, 0, 0, 0)'],
            [1, 'rgba(0, 0, 0, 0.28)'],
        ])
        drawingContext.fillRect(0, 0, width, height)
    }

    drawStars()
    {
        noStroke()
        const strength = this.palette.moon ? 1 : 0.45
        this.stars.forEach(star =>
        {
            const twinkle = 0.6 + 0.4 * Math.sin(millis() / 600 + star.phase)
            fill(255, 255, 255, 255 * twinkle * strength)
            circle(star.X, star.Y, star.size)
        })
    }

    drawSun()
    {
        const p = this.palette
        const X = width * 0.72
        const Y = this.groundY * p.sunHeight + 40

        drawingContext.fillStyle = radialGradient(X, Y, 170, [[0, withAlpha(p.sunGlow, 150)], [0.35, withAlpha(p.sunGlow, 50)], [1, withAlpha(p.sunGlow, 0)]])
        drawingContext.fillRect(0, 0, width, height)

        noStroke()
        fill(p.sun)
        circle(X, Y, p.moon ? 46 : 54)
        if (p.moon)
        {
            fill(withAlpha(p.sunGlow, 70))
            circle(X - 9, Y - 6, 11)
            circle(X + 8, Y + 9, 7)
            circle(X + 10, Y - 10, 5)
        }
    }

    ridgeY(X, base, amplitude, scale, parallax, seed)
    {
        const n = noise((X + this.distance * parallax) * scale, seed * 37.3)
        return base - n * amplitude
    }

    drawRidge(color_, base, amplitude, scale, parallax, seed)
    {
        noStroke()
        fill(color_)
        beginShape()
        vertex(0, height)
        for (let X = 0; X <= width + 6; X += 6)
        {
            vertex(X, this.ridgeY(X, base, amplitude, scale, parallax, seed))
        }
        vertex(width, height)
        endShape(CLOSE)
    }

    // A band of horizon-coloured mist that softens the distant mountains.
    drawHaze()
    {
        const top = this.groundY - 190
        drawingContext.fillStyle = linearGradient(0, top, 0, this.groundY, [
            [0, withAlpha(this.palette.sky[2], 0)],
            [1, withAlpha(this.palette.sky[2], 150)],
        ])
        drawingContext.fillRect(0, top, width, this.groundY - top)
    }

    drawCloud(cloud)
    {
        const p = this.palette
        const s = cloud.size
        const puffs = [[-0.75, -0.05, 0.9], [-0.2, -0.35, 1.2], [0.45, -0.2, 1.0], [0.95, 0.02, 0.7]]
        const alpha = p.moon ? 110 : 235

        // Flat bottom: clip the puffs at the cloud's base line.
        drawingContext.save()
        drawingContext.beginPath()
        drawingContext.rect(cloud.X - s * 3, cloud.Y - s * 3, s * 6, s * 3 + s * 0.28)
        drawingContext.clip()
        noStroke()
        fill(withAlpha(p.cloudShade, alpha * 0.7))
        puffs.forEach(([dx, dy, r]) => circle(cloud.X + dx * s, cloud.Y + dy * s + s * 0.16, r * s * 1.25))
        fill(withAlpha(p.clouds, alpha))
        puffs.forEach(([dx, dy, r]) => circle(cloud.X + dx * s, cloud.Y + dy * s, r * s * 1.2))
        drawingContext.restore()
    }

    hillY(X, base, amplitude, parallax)
    {
        return base - noise((X + this.distance * parallax) * 0.012, 91.7 + parallax * 13) * amplitude
    }

    drawHills(color_, base, amplitude, parallax, treeKind)
    {
        noStroke()
        fill(color_)
        beginShape()
        vertex(0, height)
        for (let X = 0; X <= width + 8; X += 8)
        {
            vertex(X, this.hillY(X, base, amplitude, parallax))
        }
        vertex(width, height)
        endShape(CLOSE)

        // Trees sit at fixed spots in the world, so they scroll with the hills.
        const spacing = treeKind === 'pine' ? 26 : 38
        const offset = this.distance * parallax
        const first = Math.floor((offset - 40) / spacing)
        const last = Math.ceil((offset + width + 40) / spacing)
        for (let k = first; k <= last; k++)
        {
            const seed = k * 3 + (treeKind === 'pine' ? 1000 : 0)
            if (hash(seed) < 0.45)
            {
                continue
            }
            const X = k * spacing + hash(seed + 1) * spacing * 0.8 - offset
            const ground = this.hillY(X, base, amplitude, parallax) + 3
            const size = 0.7 + hash(seed + 2) * 0.6
            if (treeKind === 'pine')
            {
                this.drawPine(X, ground, size)
            }
            else
            {
                this.drawRoundTree(X, ground, size)
            }
        }
    }

    drawPine(X, ground, size)
    {
        const h = 34 * size
        const w = 15 * size
        triangle(X - w, ground - h * 0.2, X + w, ground - h * 0.2, X, ground - h * 0.75)
        triangle(X - w * 0.75, ground - h * 0.5, X + w * 0.75, ground - h * 0.5, X, ground - h)
        rect(X - 1.5, ground - h * 0.25, 3, h * 0.3)
    }

    drawRoundTree(X, ground, size)
    {
        const r = 13 * size
        rect(X - 1.5, ground - r * 1.4, 3, r * 1.4)
        circle(X, ground - r * 1.6, r * 2)
        circle(X - r * 0.6, ground - r * 1.2, r * 1.3)
        circle(X + r * 0.65, ground - r * 1.25, r * 1.2)
    }
}
