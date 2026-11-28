// Temporary home: utterance classification belongs to the gate (docs/modules/gate-engine.md) once it exists.
const acknowledgementWords = new Set([
  'ok', 'okay', 'alright', 'all', 'right', 'i', 'see', 'mhm', 'mm', 'hm', 'hmm', 'uh', 'huh', 'uhhuh',
  'got', 'it', 'good', 'great', 'perfect', 'fine', 'sure', 'understood', 'oh', 'ah', 'so', 'thanks', 'thank', 'you',
]);
const maxAcknowledgementWords = 4;

/** True when the student only acknowledged the patient ("ok", "I see", "got it") and asked nothing. */
export function isBackchannel(transcript: string): boolean {
  if (transcript.includes('?')) return false;
  const words = transcript
    .toLowerCase()
    .replace(/uh-huh/g, 'uhhuh')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return words.length > 0 && words.length <= maxAcknowledgementWords && words.every((word) => acknowledgementWords.has(word));
}
