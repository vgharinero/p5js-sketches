// Three elements in a rock-paper-scissors loop: Ember burns Leaf, Leaf drinks Tide, Tide douses Ember.
const Type = Object.freeze({ LEAF: 0, TIDE: 1, EMBER: 2 })

const TYPE_INFO = [
    { name: 'Leaf', color: '#46a758', light: '#9be08f', dark: '#2a6b37' },
    { name: 'Tide', color: '#3e8ee0', light: '#9ccbf7', dark: '#24548a' },
    { name: 'Ember', color: '#f2711c', light: '#ffc187', dark: '#9b3d07' },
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
