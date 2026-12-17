// Three elements in a rock-paper-scissors loop: Ember burns Leaf, Leaf drinks Tide, Tide douses Ember.
const Type = Object.freeze({ LEAF: 0, TIDE: 1, EMBER: 2 })

// key: the element's name in sprite file names · creature: the player's creature of that element
// color, light, dark: UI colours for text, bars and highlights
const TYPE_INFO = [
    { name: 'Leaf', key: 'leaf', creature: 'Thistle', color: '#5ccf6a', light: '#c4f7a8', dark: '#1d5c33' },
    { name: 'Tide', key: 'tide', creature: 'Ripple', color: '#3fa4ff', light: '#b3e1ff', dark: '#173f86' },
    { name: 'Ember', key: 'ember', creature: 'Cinder', color: '#ff7a2e', light: '#ffd57e', dark: '#8e2a0b' },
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
