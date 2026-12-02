// Pillar page text for a pillar ('arts' | 'leadership' | 'bigbets' | 'community'), from the copy.
// Static logic, not content: the words come from data/copy.json (edited in the CMS).
// tag: the pillar's place in the foundation's diagram, as on the carousel.
// body: the same description as the pillar's card (d0-d3).
window.pillarPage = (t, pillar) => ({
  leadership: { title: t.p1, body: t.d1, tag: t.tagPillar },
  bigbets: { title: t.p2, body: t.d2, tag: t.tagBet },
  community: { title: t.p3, body: t.d3, tag: t.tagPillar }
}[pillar] || { title: t.title, body: t.d0, tag: t.tagPillar });
