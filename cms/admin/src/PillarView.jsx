import React from 'react';
import { PILLAR_LABELS } from '@shared/content-schema.mjs';
import { Text, Area } from './fields.jsx';
import { idFrom } from './util.js';

const COPY_OF = { community: ['p3', 'd3'], arts: ['p0', 'd0'], leadership: ['p1', 'd1'], bigbets: ['p2', 'd2'], support: ['ccvName', 'ccvLine'] };

export default function PillarView({ pillar, copy, programs, onCopy, onPrograms, open }) {
  const ids = Object.keys(programs).filter((id) => programs[id].pillar === pillar);
  const [nameKey, descKey] = COPY_OF[pillar];
  const reorder = (id, dir) => {
    const all = Object.keys(programs), mine = all.filter((x) => programs[x].pillar === pillar);
    const at = mine.indexOf(id), swap = mine[at + dir];
    if (!swap) return;
    const order = all.slice(); const a = order.indexOf(id), b = order.indexOf(swap); [order[a], order[b]] = [order[b], order[a]];
    onPrograms(Object.fromEntries(order.map((k) => [k, programs[k]])));
  };
  const add = () => {
    const title = window.prompt('What is the new program called?');
    if (!title || !title.trim()) return;
    let id = idFrom(title), n = 2;
    while (programs[id]) id = `${idFrom(title).slice(0, 36)}${n++}`;
    onPrograms({ ...programs, [id]: { pillar, title: title.trim() } });
    open(id);
  };
  return (
    <div className="editor">
      <header className="editor__head"><h2>{PILLAR_LABELS[pillar]}</h2></header>
      <section className="card">
        <h3>How the pillar appears</h3>
        <Text label="Name on the cards" value={copy[nameKey]} onChange={(v) => onCopy({ ...copy, [nameKey]: v })} path={`copy.${nameKey}`} />
        <Area label="Description on the cards and at the top of its page" rows={5} value={copy[descKey]} onChange={(v) => onCopy({ ...copy, [descKey]: v })} path={`copy.${descKey}`} />
      </section>
      <section className="card">
        <h3>Programs</h3>
        <p className="hint">They appear on the pillar's page in this order. A program without a page behind it is listed as "coming soon".</p>
        {ids.length === 0 && <p>No programs yet.</p>}
        <ul className="programs">
          {ids.map((id, i) => (
            <li key={id}>
              <button type="button" className="programs__open" onClick={() => open(id)}><strong>{programs[id].title || id}</strong><span>{programs[id].en ? 'Has its own page' : 'Listed only (no page yet)'}</span></button>
              <span className="list__tools">
                <button type="button" className="icon-btn" aria-label={`Move ${programs[id].title} up`} disabled={i === 0} onClick={() => reorder(id, -1)}>↑</button>
                <button type="button" className="icon-btn" aria-label={`Move ${programs[id].title} down`} disabled={i === ids.length - 1} onClick={() => reorder(id, 1)}>↓</button>
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className="btn" onClick={add}>Add a program</button>
      </section>
    </div>
  );
}
