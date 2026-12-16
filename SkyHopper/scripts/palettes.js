// One palette per time of day. The 2019 version switched between a day and a
// night background based on the clock; this keeps that idea, with four moods.
//
// The scene is painted back to front, and every layer gets closer to the
// horizon colour the further away it is (atmospheric perspective), so a palette
// is mostly a sky gradient plus a few silhouette tones.
const PALETTES = {
    dawn: {
        sky: ['#5f6fc4', '#e9a2b9', '#ffd3a3'],
        sun: '#fff0d4', sunGlow: '#ffc58f', sunHeight: 0.56, moon: false,
        clouds: '#ffe9ee', cloudShade: '#d99bb3',
        mountains: ['#dca7bf', '#b98aac', '#8f6e98'],
        hills: '#6b5f88', hillsNear: '#4b4468',
        rock: '#5b5579', rockLight: '#ffc99a', rockDark: '#3b3656',
        grass: '#8fc78a', grassDark: '#5f9a6b',
        ink: '#3b3656', stars: false,
    },
    day: {
        sky: ['#3f8fdc', '#86c3ef', '#f3eedb'],
        sun: '#fffbea', sunGlow: '#fff1b8', sunHeight: 0.08, moon: false,
        clouds: '#ffffff', cloudShade: '#bcd8ef',
        mountains: ['#acc9e4', '#83a9cf', '#5f89b4'],
        hills: '#4f8a72', hillsNear: '#33664f',
        rock: '#56627f', rockLight: '#f7dfb2', rockDark: '#38415a',
        grass: '#8bd06f', grassDark: '#4f9a4f',
        ink: '#2d3a55', stars: false,
    },
    dusk: {
        sky: ['#231f5e', '#9c4a86', '#ff9466'],
        sun: '#ffd79a', sunGlow: '#ff9a5e', sunHeight: 0.6, moon: false,
        clouds: '#ffb7a1', cloudShade: '#a8517f',
        mountains: ['#a35a85', '#7a406f', '#522c5c'],
        hills: '#3a2850', hillsNear: '#261a39',
        rock: '#43355f', rockLight: '#ffa877', rockDark: '#2a2140',
        grass: '#c98a6a', grassDark: '#8c5a5a',
        ink: '#2a2140', stars: true,
    },
    night: {
        sky: ['#050918', '#111a42', '#2b3a72'],
        sun: '#eef1ff', sunGlow: '#8fa2ff', sunHeight: 0.08, moon: true,
        clouds: '#5c6aa6', cloudShade: '#2a3466',
        mountains: ['#27326a', '#1d2656', '#151c42'],
        hills: '#101734', hillsNear: '#0a0f24',
        rock: '#2b3560', rockLight: '#9fb2ff', rockDark: '#171d3c',
        grass: '#3f7a72', grassDark: '#285550',
        ink: '#171d3c', stars: true,
    },
}

function timeOfDay(hour)
{
    if (hour >= 5 && hour < 8)
    {
        return 'dawn'
    }
    if (hour >= 8 && hour < 18)
    {
        return 'day'
    }
    if (hour >= 18 && hour < 21)
    {
        return 'dusk'
    }
    return 'night'
}
