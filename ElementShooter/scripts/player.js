const PLAYER_SPEED = 300

// Frames in each hero sheet: 4 idle, 4 attack (the 7th shows the shot leaving),
// 2 hurt, then 1-2 getting back up.
const HERO_IDLE = [0, 1, 2, 3]
const HERO_SHOOT = [6, 7, 5]
const HERO_HURT = [8, 9]
const HERO_DOWN = 9
const HERO_SHOOT_FPS = 15

// One of the three elemental creatures the player can switch between.
// Each has its own level and health, like a small team.
class Form
{
    constructor(type, maxHP)
    {
        this.type = type
        this.name = TYPE_INFO[type].creature
        // Starting at level 5 as in the 2019 version; levelling pace is the same as starting at 1.
        this.level = 5
        this.experience = 0
        this.maxHP = maxHP
        this.hp = maxHP
    }

    get fainted()
    {
        return this.hp <= 0
    }

    get nextLevelAt()
    {
        return 30 + (this.level - 4) * 20
    }

    // Returns true when the form levels up.
    gainExperience(amount)
    {
        this.experience += amount
        if (this.experience < this.nextLevelAt)
        {
            return false
        }
        this.experience -= this.nextLevelAt
        this.level++
        this.maxHP += 10
        this.hp = Math.min(this.maxHP, this.hp + 25)
        return true
    }
}

function heroSheet(type)
{
    return 'hero_' + TYPE_INFO[type].key
}

// Picks the hero's frame from what it is doing.
// state: { shootTime (seconds since the last shot, or Infinity), hurt (seconds of hurt left), fainted }
function heroFrame(type, state = {})
{
    if (state.fainted)
    {
        return HERO_DOWN
    }
    if (state.hurt > 0)
    {
        return HERO_HURT[Math.floor((0.4 - state.hurt) * 10) % HERO_HURT.length]
    }
    if (state.shootTime !== undefined && state.shootTime < HERO_SHOOT.length / HERO_SHOOT_FPS)
    {
        return HERO_SHOOT[Math.floor(state.shootTime * HERO_SHOOT_FPS)]
    }
    // Each creature breathes at a slightly different pace.
    return HERO_IDLE[Math.floor(millis() / 1000 * (5 + type)) % HERO_IDLE.length]
}

function drawHero(type, X, Y, state = {}, options = {})
{
    drawSprite(heroSheet(type), heroFrame(type, state), X, Y, options)
}
