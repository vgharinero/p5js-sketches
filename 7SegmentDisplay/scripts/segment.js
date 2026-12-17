const SEGMENT_THICKNESS = 20
const SEGMENT_HORIZONTAL_LENGTH = 60
const SEGMENT_VERTICAL_LENGTH = 90
const TRIANGLE_LENGTH = 10.2
const HOR_PADDING = 4
const VERT_PADDING = 2

const DIGIT_WIDTH = SEGMENT_HORIZONTAL_LENGTH + SEGMENT_THICKNESS * 2 + HOR_PADDING * 2
const DIGIT_HEIGHT = SEGMENT_VERTICAL_LENGTH * 2 + TRIANGLE_LENGTH * 2 + (SEGMENT_THICKNESS + VERT_PADDING) * 2

// A single bar with pointed ends. (X, Y) is the top-left of its rectangular middle.
class Segment
{
    constructor(horizontal, X, Y)
    {
        this.horizontal = horizontal
        this.X = X
        this.Y = Y
    }

    show(color_)
    {
        noStroke()
        fill(color_)

        let w, h, t
        if (this.horizontal)
        {
            w = SEGMENT_HORIZONTAL_LENGTH
            h = SEGMENT_THICKNESS
            t = [
                this.X, this.Y,
                this.X, this.Y + h,
                this.X - TRIANGLE_LENGTH, this.Y + h / 2,
                this.X + w, this.Y,
                this.X + w, this.Y + h,
                this.X + w + TRIANGLE_LENGTH, this.Y + h / 2,
            ]
        }
        else
        {
            w = SEGMENT_THICKNESS
            h = SEGMENT_VERTICAL_LENGTH
            t = [
                this.X, this.Y,
                this.X + w, this.Y,
                this.X + w / 2, this.Y - TRIANGLE_LENGTH,
                this.X, this.Y + h,
                this.X + w, this.Y + h,
                this.X + w / 2, this.Y + h + TRIANGLE_LENGTH,
            ]
        }

        triangle(t[0], t[1], t[2], t[3], t[4], t[5])
        triangle(t[6], t[7], t[8], t[9], t[10], t[11])
        rect(this.X, this.Y, w, h)
    }
}

// Seven segments, in this order:
// 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right, 4 top, 5 middle, 6 bottom.
class Digit
{
    constructor(X, Y)
    {
        // (X, Y) is the top-left corner of the digit's bounding box.
        const left = X
        const right = X + SEGMENT_HORIZONTAL_LENGTH + SEGMENT_THICKNESS + HOR_PADDING * 2
        const top = Y + SEGMENT_THICKNESS + VERT_PADDING + TRIANGLE_LENGTH
        const lower = top + SEGMENT_VERTICAL_LENGTH + TRIANGLE_LENGTH * 2
        const middleX = X + SEGMENT_THICKNESS + HOR_PADDING

        this.segments = [
            new Segment(false, left, top),
            new Segment(false, right, top),
            new Segment(false, left, lower),
            new Segment(false, right, lower),
            new Segment(true, middleX, top - SEGMENT_THICKNESS - VERT_PADDING),
            new Segment(true, middleX, top + SEGMENT_VERTICAL_LENGTH),
            new Segment(true, middleX, top + SEGMENT_VERTICAL_LENGTH * 2 + SEGMENT_THICKNESS + VERT_PADDING),
        ]
    }

    // pattern: array of 7 booleans, one per segment.
    show(pattern, onColor, offColor)
    {
        this.segments.forEach((segment, i) => segment.show(pattern[i] ? onColor : offColor))
    }
}
