// Loads the sprite sheets listed in sprite-data.js and draws their frames.
// Each sheet is one row of frames, stored at twice its on-screen size.
const sprites = {}

function loadSprites()
{
    Object.entries(SPRITE_SHEETS).forEach(([name, sheet]) =>
    {
        sprites[name] = { ...sheet, img: loadImage('sprites/' + name + '.webp') }
    })
}

// Frame index of a looping animation running at `fps`, offset by `phase` seconds.
function loopFrame(name, fps, phase = 0)
{
    return Math.floor((millis() / 1000 + phase) * fps) % sprites[name].frames
}

// Draws one frame centred on (X, Y).
// options: scale, flip (mirror horizontally), alpha (0-1), additive (brighten what is below)
function drawSprite(name, frame, X, Y, options = {})
{
    const sheet = sprites[name]
    const scale_ = options.scale || 1
    const w = sheet.w * scale_
    const h = sheet.h * scale_
    const sw = sheet.img.width / sheet.frames
    const sh = sheet.img.height
    const index = Math.max(0, Math.min(sheet.frames - 1, frame))

    push()
    translate(X, Y)
    if (options.flip)
    {
        scale(-1, 1)
    }
    if (options.additive)
    {
        blendMode(ADD)
    }
    if (options.alpha !== undefined)
    {
        drawingContext.globalAlpha = options.alpha
    }
    image(sheet.img, -w / 2, -h / 2, w, h, index * sw, 0, sw, sh)
    pop()
}

// One-shot animations (impacts, level-ups) that play once and disappear.
const animations = {
    list: [],

    // follow: an object with X and Y that the animation sticks to, such as the player
    play(name, X, Y, options = {})
    {
        this.list.push({ name, X, Y, time: 0, fps: options.fps || 20, scale: options.scale || 1, follow: options.follow })
    },

    update(dt)
    {
        this.list.forEach(a => a.time += dt)
        this.list = this.list.filter(a => a.time * a.fps < sprites[a.name].frames)
    },

    show()
    {
        this.list.forEach(a =>
        {
            const X = a.follow ? a.follow.X : a.X
            const Y = a.follow ? a.follow.Y + a.Y : a.Y
            drawSprite(a.name, Math.floor(a.time * a.fps), X, Y, { scale: a.scale })
        })
    },

    clear()
    {
        this.list = []
    },
}
