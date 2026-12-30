// What the string grows into. There is one level so far: the rule itself, plucked.
// strings: each has an offset (px below the rule) and the segments of it that sound, as fractions of its length.
//          A node, or a finger on a fret, would end one segment and begin the next.
// seconds: how long someone plays before the next level. Nothing counts them while there is only one.
export default [
  { strings: [{ offset: 0, segments: [[0, 1]] }], seconds: Infinity },
];
