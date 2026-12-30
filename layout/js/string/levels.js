// What the string grows into as someone plays with it. It starts over with every visit.
// strings:   each has an offset (px below the rule) and the nodes that divide it, as fractions of its length. Each part sounds by itself.
// swings:    per second, for the whole length to be seen. (The real thing is a blur.) A shorter part swings faster, by as much as it sounds higher.
// intervals: where a node likes to stop. 3/2 means the short side sounds a fifth above the long one.
// plucks:    how many it takes to reach the next level, without a long pause. Pulling it by hand counts double.
export default [
  { strings: [{ offset: 0, nodes: [] }], swings: 6, plucks: 12 },
  { strings: [{ offset: 0, nodes: [3 / 5] }], swings: 3.6, intervals: [1, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 2, 3] },
];
