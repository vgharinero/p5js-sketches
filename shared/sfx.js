// Tiny synthesized sound effects (Web Audio), so the games need no audio files.
// Usage: sfx.play({ type: 'square', from: 440, to: 880, duration: 0.1 })
const sfx = (function ()
{
    let context = null
    let muted = false

    function getContext()
    {
        if (!context)
        {
            const AudioContext = window.AudioContext || window.webkitAudioContext
            if (!AudioContext)
            {
                return null
            }
            context = new AudioContext()
        }
        if (context.state === 'suspended')
        {
            context.resume()
        }
        return context
    }

    function play({ type = 'square', from = 440, to = from, duration = 0.1, volume = 0.15 } = {})
    {
        const ctx = muted ? null : getContext()
        if (!ctx)
        {
            return
        }
        const now = ctx.currentTime
        const oscillator = ctx.createOscillator()
        const gain = ctx.createGain()

        oscillator.type = type
        oscillator.frequency.setValueAtTime(from, now)
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration)

        gain.gain.setValueAtTime(volume, now)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

        oscillator.connect(gain).connect(ctx.destination)
        oscillator.start(now)
        oscillator.stop(now + duration)
    }

    function noise({ duration = 0.2, volume = 0.2 } = {})
    {
        const ctx = muted ? null : getContext()
        if (!ctx)
        {
            return
        }
        const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < data.length; i++)
        {
            data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
        }
        const source = ctx.createBufferSource()
        const gain = ctx.createGain()
        gain.gain.value = volume
        source.buffer = buffer
        source.connect(gain).connect(ctx.destination)
        source.start()
    }

    function toggleMute()
    {
        muted = !muted
        return muted
    }

    return { play, noise, toggleMute }
})()
