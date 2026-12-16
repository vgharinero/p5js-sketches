const DIGIT_COUNT = 6
const DIGIT_GAP = 40
const MARGIN = 50

const OFF = [30, 8, 8]
const ON = [255, 40, 40]

// Which segments light up for each character (see the order in segment.js).
// 1 = on, 0 = off.
const PATTERNS = {
    '0': [1, 1, 1, 1, 1, 0, 1],
    '1': [0, 1, 0, 1, 0, 0, 0],
    '2': [0, 1, 1, 0, 1, 1, 1],
    '3': [0, 1, 0, 1, 1, 1, 1],
    '4': [1, 1, 0, 1, 0, 1, 0],
    '5': [1, 0, 0, 1, 1, 1, 1],
    '6': [1, 0, 1, 1, 1, 1, 1],
    '7': [0, 1, 0, 1, 1, 0, 0],
    '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 0, 1, 1, 1, 1],
    'A': [1, 1, 1, 1, 1, 1, 0],
    'B': [1, 0, 1, 1, 0, 1, 1],
    'C': [1, 0, 1, 0, 1, 0, 1],
    'D': [0, 1, 1, 1, 0, 1, 1],
    'E': [1, 0, 1, 0, 1, 1, 1],
    'F': [1, 0, 1, 0, 1, 1, 0],
    '-': [0, 0, 0, 0, 0, 1, 0],
    ' ': [0, 0, 0, 0, 0, 0, 0],
}

const digits = []
let input
let clockButton
let clockMode = false

function setup()
{
    const displayWidth = DIGIT_COUNT * DIGIT_WIDTH + (DIGIT_COUNT - 1) * DIGIT_GAP
    createCanvas(displayWidth + MARGIN * 2, DIGIT_HEIGHT + MARGIN * 2).parent('stage')

    for (let i = 0; i < DIGIT_COUNT; i++)
    {
        digits.push(new Digit(MARGIN + i * (DIGIT_WIDTH + DIGIT_GAP), MARGIN))
    }

    input = select('#value')
    input.value('2019')
    input.input(() => setClockMode(false))

    clockButton = select('#clock')
    clockButton.mousePressed(() => setClockMode(!clockMode))
}

function setClockMode(enabled)
{
    clockMode = enabled
    clockButton.elt.classList.toggle('active', enabled)
}

// Right-aligns the text in the display, like a calculator.
function currentText()
{
    if (clockMode)
    {
        return [hour(), minute(), second()].map(n => nf(n, 2)).join('')
    }
    const text = input.value().toUpperCase().slice(-DIGIT_COUNT)
    return text.padStart(DIGIT_COUNT, ' ')
}

function draw()
{
    background(0)

    const text = currentText()
    digits.forEach((digit, i) =>
    {
        const pattern = PATTERNS[text[i]] || PATTERNS[' ']
        digit.show(pattern, ON, OFF)
    })

    if (clockMode)
    {
        drawColon(1)
        drawColon(3)
    }
}

// The blinking dots between hours, minutes and seconds.
function drawColon(afterDigit)
{
    if (millis() % 1000 > 500)
    {
        return
    }
    const X = MARGIN + (afterDigit + 1) * (DIGIT_WIDTH + DIGIT_GAP) - DIGIT_GAP / 2
    noStroke()
    fill(ON)
    circle(X, MARGIN + DIGIT_HEIGHT * 0.33, 12)
    circle(X, MARGIN + DIGIT_HEIGHT * 0.67, 12)
}
