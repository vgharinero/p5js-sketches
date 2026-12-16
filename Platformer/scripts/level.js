// The level as a text map, one character per tile:
//   #  ground        =  floating platform
//   o  coin          ^  spikes
//   P  player start  F  goal flag
// Kept in a .js file rather than JSON so the sketch also works when opened
// straight from disk (fetch() is blocked on file:// URLs).
const LEVEL = [
    '                                                                                ',
    '                                                                                ',
    '                                                                                ',
    '                                                                                ',
    '                   oo                   ooo                         oo          ',
    '                  ====                 =====                       ====         ',
    '                                                                                ',
    '     oo                                                         oo              ',
    '    ====       ====       oo        =====     o      o     oo  ====             ',
    '           o          o                       ==                        o       ',
    ' P                                                                           F  ',
    '##########   ########   ##^^##   ############    ####^^####  ##########   ######',
    '##########   ########   ######   ############    ##########  ##########   ######',
    '##########   ########   ######   ############    ##########  ##########   ######',
]

const TILE = 40

// Parses the text map into solid tiles and the entities placed on it.
function parseLevel(rows)
{
    const level = {
        rows: rows.length,
        cols: Math.max(...rows.map(row => row.length)),
        solid: [],
        spikes: [],
        coins: [],
        start: { X: 0, Y: 0 },
        flag: null,
    }

    rows.forEach((row, y) =>
    {
        level.solid.push([])
        for (let x = 0; x < level.cols; x++)
        {
            const char = row[x] || ' '
            level.solid[y].push(char === '#' || char === '=' ? char : null)
            if (char === '^')
            {
                level.spikes.push({ X: x * TILE, Y: y * TILE })
            }
            else if (char === 'o')
            {
                level.coins.push({ X: x * TILE + TILE / 2, Y: y * TILE + TILE / 2, taken: false })
            }
            else if (char === 'P')
            {
                level.start = { X: x * TILE + 8, Y: y * TILE }
            }
            else if (char === 'F')
            {
                level.flag = { X: x * TILE, Y: y * TILE }
            }
        }
    })

    level.width = level.cols * TILE
    level.height = level.rows * TILE
    return level
}

function isSolid(level, tileX, tileY)
{
    if (tileX < 0 || tileX >= level.cols)
    {
        return true // invisible walls at the level edges
    }
    if (tileY < 0 || tileY >= level.rows)
    {
        return false // open sky above, a pit below
    }
    return level.solid[tileY][tileX] !== null
}
