// Scales a fixed-size p5 canvas down (never up) so it fits inside #stage,
// keeping its aspect ratio. p5 maps mouse coordinates through the canvas'
// on-screen size, so input keeps working at any scale.
(function ()
{
    function fit()
    {
        const stage = document.getElementById('stage')
        const canvas = stage && stage.querySelector('canvas')
        if (!canvas || typeof width === 'undefined')
        {
            return
        }

        const style = getComputedStyle(stage)
        const availableWidth = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        const availableHeight = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
        const scale = Math.min(1, availableWidth / width, availableHeight / height)

        const cssWidth = Math.floor(width * scale) + 'px'
        const cssHeight = Math.floor(height * scale) + 'px'
        if (canvas.style.width !== cssWidth || canvas.style.height !== cssHeight)
        {
            canvas.style.width = cssWidth
            canvas.style.height = cssHeight
        }
    }

    window.addEventListener('resize', fit)
    window.addEventListener('load', function ()
    {
        const stage = document.getElementById('stage')
        // Re-fit whenever p5 creates or resizes the canvas.
        new MutationObserver(fit).observe(stage, { childList: true, subtree: true, attributes: true })
        fit()
    })
})()
