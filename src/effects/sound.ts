let context: AudioContext | undefined
const notes = { open: [330, 495, 660], close: [495, 330], kindle: [440, 660, 880] } as const
export async function chime(cue: keyof typeof notes) {
  try {
    context ??= new AudioContext()
    await context.resume()
    const ctx = context
    notes[cue].forEach((frequency, i) => {
      const time = ctx.currentTime + 0.042 * i
      const voice = ctx.createOscillator(), volume = ctx.createGain()
      voice.type = 'sine'
      voice.frequency.setValueAtTime(frequency, time)
      volume.gain.setValueAtTime(0.0001, time)
      volume.gain.exponentialRampToValueAtTime(0.038, time + 0.015)
      volume.gain.exponentialRampToValueAtTime(0.0001, time + 0.27)
      voice.connect(volume).connect(ctx.destination)
      voice.onended = () => { voice.disconnect(); volume.disconnect() }
      voice.start(time)
      voice.stop(time + 0.28)
    })
  } catch { /* Audio may be unavailable on a machine without an output device. */ }
}
