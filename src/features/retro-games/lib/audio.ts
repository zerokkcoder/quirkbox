export type RetroSound = "start" | "resume" | "pause" | "move" | "rotate" | "drop" | "eat" | "clear" | "over" | "win";

export function createRetroAudio() {
  let audio: AudioContext | null = null;

  function tone(frequency: number, offset: number, duration: number, wave: OscillatorType = "square", volume = 0.035) {
    if (!audio) audio = new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime + offset;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  return {
    play(kind: RetroSound) {
      if (kind === "start") { tone(330, 0, 0.07); tone(494, 0.07, 0.09, "square", 0.04); }
      else if (kind === "resume") tone(440, 0, 0.07, "triangle", 0.03);
      else if (kind === "pause") tone(220, 0, 0.09, "triangle", 0.03);
      else if (kind === "move") tone(180, 0, 0.025, "square", 0.012);
      else if (kind === "rotate") tone(520, 0, 0.045, "square", 0.02);
      else if (kind === "drop") tone(150, 0, 0.07, "triangle", 0.026);
      else if (kind === "eat") { tone(880, 0, 0.055); tone(1175, 0.045, 0.08, "square", 0.03); }
      else if (kind === "clear") { tone(660, 0, 0.07, "square", 0.03); tone(990, 0.06, 0.1, "square", 0.03); }
      else if (kind === "over") { tone(330, 0, 0.11, "sawtooth", 0.028); tone(247, 0.1, 0.13, "sawtooth", 0.026); tone(165, 0.22, 0.2, "sawtooth", 0.024); }
      else { tone(523, 0, 0.08, "triangle", 0.03); tone(659, 0.08, 0.08, "triangle", 0.03); tone(784, 0.16, 0.1, "triangle", 0.035); tone(1047, 0.25, 0.18, "triangle", 0.04); }
    },
    close() { void audio?.close(); audio = null; }
  };
}
