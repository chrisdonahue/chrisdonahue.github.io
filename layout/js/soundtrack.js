// The sound of the research pictures. A picture can have a track exactly as long as its story (see spotlights/README.md),
// and it is heard only while someone watches that picture. This file knows about sound, not about pictures.
const FADE = .07;                                 // seconds; in and out, sound gets most of the way in twice this
const tracks = {};                                // address -> the decoded sound
let audio, allowed, nap, wanted = null;

// Browsers allow sound only after a click, tap or key press on the page. Until then the pictures are silent.
// Someone who clicks while watching hears it from there.
function unlock() {
  if (allowed || navigator.userActivation?.isActive === false) return;
  try { audio ??= new AudioContext(); } catch { return; }              // no audio here
  audio.resume().then(() => { allowed = true; rest(); }, () => {});    // a phone in a call says no
  if (wanted) start(wanted);
}
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, unlock, true);

// Watching: the track's address, and a function that says how many seconds into the story the picture is.
export function hear(address, clock) {
  hush();
  if (address) start(wanted = { address, clock });
}

// Looking away.
export function hush() {
  wanted?.stop?.();
  wanted = null;
  rest();
}

function rest() {                                 // audio left running costs battery
  clearTimeout(nap);
  nap = setTimeout(() => wanted || audio?.suspend(), 1500);
}

async function start(watching) {
  if (!audio) return;
  const { address, clock } = watching;
  tracks[address] ??= fetch(address).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(data => audio.decodeAudioData(data));
  let track;
  try { [track] = await Promise.all([tracks[address], audio.resume()]); } catch { delete tracks[address]; return; }
  // The device can take a second to wake. Until then audio claims to run but its clock stands still, and a sound that joins is late for good.
  for (let before = Infinity; watching === wanted && audio.currentTime - before < .02;) {
    before = audio.currentTime;
    await new Promise(r => setTimeout(r, 40));
  }
  if (watching !== wanted || watching.stop) return;                    // they moved on meanwhile
  const at = Math.max(0, clock() + (audio.outputLatency || 0));         // what they hear should match what they see
  if (at >= track.duration) return;
  const source = new AudioBufferSourceNode(audio, { buffer: track }), volume = new GainNode(audio, { gain: 0 });
  source.connect(volume).connect(audio.destination);
  source.start(0, at);
  volume.gain.setTargetAtTime(1, audio.currentTime, FADE);
  watching.stop = () => {
    volume.gain.cancelScheduledValues(audio.currentTime);
    volume.gain.setTargetAtTime(0, audio.currentTime, FADE);
    source.stop(audio.currentTime + FADE * 8);
  };
}
