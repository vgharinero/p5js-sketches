// Fur-colour genetics and camouflage for the pocket mice.
//
// Each mouse carries two copies of one gene. The D allele (dark fur) is
// dominant over d (light fur), so DD and Dd mice are dark and only dd mice are
// light. Pups inherit one random allele from each parent, and each copy can
// mutate to the other allele when it is passed on.
//
// How visible a mouse is to an owl comes from the real colours drawn on screen:
// the brightness difference between its fur and the ground under it.
(function (root, factory)
{
    if (typeof module === 'object' && module.exports)
    {
        module.exports = factory()
    }
    else
    {
        root.Genetics = factory()
    }
})(typeof self !== 'undefined' ? self : this, function ()
{
    const DARK = 'D'
    const LIGHT = 'd'

    // Colours as [r, g, b]. The art and the camouflage maths both use these.
    const COLORS = {
        sand: [222, 197, 152],
        lava: [47, 41, 41],
        lightFur: [214, 186, 140],
        darkFur: [60, 50, 46],
    }

    // Relative luminance (0 = black, 1 = white) of an [r, g, b] colour.
    function luma([r, g, b])
    {
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    }

    const SAND_LUMA = luma(COLORS.sand)
    const LAVA_LUMA = luma(COLORS.lava)
    const MAX_CONTRAST = Math.abs(luma(COLORS.lightFur) - LAVA_LUMA)

    function isDark(genome)
    {
        return genome[0] === DARK || genome[1] === DARK
    }

    // 'DD', 'Dd' or 'dd', with the dominant allele first.
    function genotype(genome)
    {
        return genome.slice().sort().join('')
    }

    function flip(allele)
    {
        return allele === DARK ? LIGHT : DARK
    }

    // One allele from each parent, each of which may mutate on the way.
    // Returns the pup's genome and how many of its alleles mutated.
    function inherit(mother, father, mutationRate, random = Math.random)
    {
        let mutations = 0
        const pass = parent =>
        {
            let allele = parent[random() < 0.5 ? 0 : 1]
            if (random() < mutationRate)
            {
                allele = flip(allele)
                mutations++
            }
            return allele
        }
        return { genome: [pass(mother), pass(father)], mutations }
    }

    // Brightness of the ground, given how much lava (0 to 1) is under a point.
    function groundLuma(lava)
    {
        return SAND_LUMA + (LAVA_LUMA - SAND_LUMA) * lava
    }

    // 0 (perfectly hidden) to 1 (as visible as a mouse can be).
    function contrast(furLuma, ground)
    {
        return Math.min(1, Math.abs(furLuma - ground) / MAX_CONTRAST)
    }

    // Chance per second that an owl overhead spots a mouse. Movement gives
    // a mouse away, so freezing is the best defence after camouflage.
    function detectionRate(visibility, moving)
    {
        return 2.4 * Math.pow(visibility, 1.6) * (moving ? 1.5 : 0.55)
    }

    // Share of D alleles in a list of genomes (0 to 1), or 0 for no genomes.
    function darkAlleleFrequency(genomes)
    {
        if (!genomes.length)
        {
            return 0
        }
        let dark = 0
        for (const genome of genomes)
        {
            dark += (genome[0] === DARK) + (genome[1] === DARK)
        }
        return dark / (genomes.length * 2)
    }

    return {
        DARK,
        LIGHT,
        COLORS,
        SAND_LUMA,
        LAVA_LUMA,
        luma,
        isDark,
        genotype,
        inherit,
        groundLuma,
        contrast,
        detectionRate,
        darkAlleleFrequency,
    }
})
