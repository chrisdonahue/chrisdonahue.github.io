// The page's side of the sound engine: opens the audio once the browser allows it and passes messages to worklet.js.
// It knows strings by number, and nothing of how they look, where they are or what level this is.
let audio, port, allowed, nap;

// Browsers allow sound only after a click, tap or key press, and warn in the console if asked sooner.
// (A touch counts when it ends, and a touch that turns into a scroll never does.)
export function unlock() {
  if (allowed || navigator.userActivation?.isActive === false) return;
  port ??= open().catch(() => null);              // no audio here? The string still moves.
  audio?.resume().then(() => allowed = true, () => {});          // a phone in a call says no
  wake();
}

async function open() {
  audio = new AudioContext({ latencyHint: 'interactive' });
  await audio.audioWorklet.addModule(new URL('worklet.js', import.meta.url));
  const node = new AudioWorkletNode(audio, 'strings', { numberOfInputs: 0, outputChannelCount: [2] });
  node.connect(audio.destination);
  return node.port;
}

// Audio runs only while someone is at the string. Waking takes a moment, so wake it as they come near.
export function wake() {
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
  sleep(30000);
}
export function sleep(ms) {
  clearTimeout(nap);
  nap = setTimeout(() => audio?.suspend(), ms);
}

// tell(string, 'pluck', hz, at, force, pan), tell(string, 'tune', hz) or tell(string, 'damp')
export async function tell(...message) {
  if (!port) return;                              // nobody has clicked yet
  const asked = performance.now(), to = await port;
  if (performance.now() - asked < 300) to?.postMessage(message);        // the first tap waits for the audio to open, but not forever
}
