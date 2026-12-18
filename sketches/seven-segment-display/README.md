# 7-Segment Display

**[▶ Try it](https://vgharinero.github.io/p5js-sketches/sketches/seven-segment-display/)**

![Six seven-segment digits](preview.png)

An LED-style display drawn from p5 triangles and rectangles.

Type up to six characters (digits `0`–`9`, hex letters `A`–`F`, `-` or a space) into the box, or press **Clock mode** to show the current time with blinking colons.

## How it works

Each `Segment` ([`scripts/segment.js`](scripts/segment.js)) is a rectangle with a triangle on each end. A `Digit` lays out seven of them, and a table in [`scripts/main.js`](scripts/main.js) lists which segments light up for each character.
