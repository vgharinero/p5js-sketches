// Angles are measured clockwise from the positive x axis in canvas space.
// The initial settings illustrate a near miss. Each hint is an actual shot.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Charts = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    function planet(x, y, r, g, kind)
    {
        return { x, y, r, g, kind }
    }

    return [
        {
            name: 'First Light',
            origin: { x: 110, y: 395 },
            planets: [planet(465, 340, 104, 510, 'amber'), planet(765, 155, 52, 345, 'ice')],
            stars: [{ x: 269, y: 279 }, { x: 556, y: 218 }, { x: 838, y: 301 }],
            initial: [-43, 0], hint: [-40, 0],
        },
        {
            name: 'Bank Shot',
            origin: { x: 100, y: 310 },
            planets: [planet(415, 240, 88, 470, 'ice'), planet(725, 397, 95, 510, 'amber')],
            stars: [{ x: 279, y: 352 }, { x: 563, y: 365 }, { x: 480, y: 136 }],
            initial: [11, 1], hint: [15, 1],
        },
        {
            name: 'Crosswind',
            origin: { x: 105, y: 183 },
            planets: [planet(330, 380, 75, 500, 'violet'), planet(655, 245, 114, 520, 'ice')],
            stars: [{ x: 242, y: 209 }, { x: 455, y: 260 }, { x: 425, y: 474 }],
            initial: [10, 1], hint: [10, 2],
        },
        {
            name: 'Low Pass',
            origin: { x: 107, y: 452 },
            planets: [planet(304, 212, 70, 450, 'amber'), planet(514, 420, 87, 560, 'ice'), planet(771, 221, 70, 430, 'violet')],
            stars: [{ x: 292, y: 512 }, { x: 683, y: 402 }, { x: 813, y: 485 }],
            initial: [18, 1], hint: [22, 0],
        },
        {
            name: 'The Switchback',
            origin: { x: 95, y: 280 },
            planets: [planet(380, 325, 104, 620, 'violet'), planet(746, 154, 68, 490, 'amber'), planet(724, 477, 54, 440, 'ice')],
            stars: [{ x: 227, y: 393 }, { x: 533, y: 466 }, { x: 464, y: 147 }],
            initial: [42, 1], hint: [46, 0],
        },
        {
            name: 'Needle’s Eye',
            origin: { x: 110, y: 402 },
            planets: [planet(300, 234, 74, 600, 'ice'), planet(531, 380, 91, 640, 'amber'), planet(753, 162, 66, 450, 'violet')],
            stars: [{ x: 318, y: 352 }, { x: 605, y: 248 }, { x: 807, y: 476 }],
            initial: [-10, 2], hint: [-6.75, 0],
        },
    ]
})
