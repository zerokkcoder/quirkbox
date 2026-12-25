/** Find a voice for a BCP-47 tag, preferring an exact match over a language match. */
export function findVoice(
  voices: SpeechSynthesisVoice[],
  langCode: string,
): SpeechSynthesisVoice | undefined {
  const target = langCode.replace("_", "-").toLowerCase();

  const local = voices.filter((voice) => voice.localService);
  return (
    local.find((voice) => voice.lang.replace("_", "-").toLowerCase() === target) ??
    local.find((voice) =>
      voice.lang.replace("_", "-").toLowerCase().split("-")[0] === target.split("-")[0],
    )
  );
}
