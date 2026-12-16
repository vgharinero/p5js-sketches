const PLAYER_SPEED = 300

// One of the three elemental forms the player can switch between.
// Each form has its own level and health, like a small team.
class Form
{
    constructor(type, maxHP)
    {
        this.type = type
        this.name = TYPE_INFO[type].name
        this.level = 1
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
        return 30 + this.level * 20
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

// Draws one of the elemental creatures. Shared by the player and the HUD.
function drawCreature(type, X, Y, size, facing = 1, blink = false)
{
    const info = TYPE_INFO[type]
    push()
    translate(X, Y)
    scale(facing, 1)
    noStroke()

    // Element-specific crest behind the body.
    fill(info.dark)
    if (type === Type.LEAF)
    {
        push()
        rotate(-0.5)
        ellipse(0, -size * 0.62, size * 0.32, size * 0.6)
        pop()
        push()
        rotate(0.4)
        ellipse(size * 0.08, -size * 0.6, size * 0.26, size * 0.48)
        pop()
    }
    else if (type === Type.TIDE)
    {
        triangle(-size * 0.25, -size * 0.3, size * 0.25, -size * 0.3, -size * 0.05, -size * 0.85)
    }
    else
    {
        for (let i = -1; i <= 1; i++)
        {
            const flicker = Math.sin(millis() / 90 + i * 2) * size * 0.06
            triangle(i * size * 0.22 - size * 0.14, -size * 0.3, i * size * 0.22 + size * 0.14, -size * 0.3, i * size * 0.22, -size * 0.8 + flicker)
        }
    }

    // Body
    fill(info.color)
    ellipse(0, 0, size, size * 0.9)
    fill(info.light)
    ellipse(-size * 0.05, size * 0.15, size * 0.55, size * 0.45)

    // Face
    fill(255)
    ellipse(size * 0.18, -size * 0.08, size * 0.26, blink ? size * 0.04 : size * 0.3)
    fill(20)
    if (!blink)
    {
        ellipse(size * 0.22, -size * 0.06, size * 0.12, size * 0.16)
    }
    pop()
}
