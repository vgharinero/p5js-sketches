// Three elements in a rock-paper-scissors loop: Ember burns Leaf, Leaf drinks Tide, Tide douses Ember.
const Type = Object.freeze({ LEAF: 0, TIDE: 1, EMBER: 2 })

// color: main body · light: highlights · dark: outlines · glow: light effects
// shadow: body colour of the corrupted enemies of that element
const TYPE_INFO = [
    { name: 'Leaf', color: '#5ccf6a', light: '#c4f7a8', dark: '#1d5c33', glow: '#6dff8a', shadow: '#1f3b2c' },
    { name: 'Tide', color: '#3fa4ff', light: '#b3e1ff', dark: '#173f86', glow: '#4fb6ff', shadow: '#1a2650' },
    { name: 'Ember', color: '#ff7a2e', light: '#ffd57e', dark: '#8e2a0b', glow: '#ff8a3d', shadow: '#2e1a1c' },
]

// STRONG_AGAINST[a] is the type that a deals double damage to.
const STRONG_AGAINST = [Type.TIDE, Type.EMBER, Type.LEAF]

// Damage multiplier for an attack of one type against another:
// 2 when strong, 0 when the defender resists it, 1 otherwise.
function effectiveness(attacker, defender)
{
    if (STRONG_AGAINST[attacker] === defender)
    {
        return 2
    }
    if (STRONG_AGAINST[defender] === attacker)
    {
        return 0
    }
    return 1
}
