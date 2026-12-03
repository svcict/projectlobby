import React from 'react';
import { COPY_KEYS } from '@shared/content-schema.mjs';
import { Text, Area } from './fields.jsx';

// Plain-language names for the interface text. Anything not listed still shows, under "Other text".
const GROUPS = [
  { title: 'Home screen', keys: { homeTitle: ['Headline', 'area'], homeLine: ['Line under the headline', 'area'] } },
  { title: 'Our pillars screen', keys: { allTitle: ['Title', 'text'], pillarsIntro: ['Introduction', 'area'] } },
  { title: 'Pillar names and descriptions', keys: { p3: ['Community Development: name', 'text'], d3: ['Community Development: description', 'area'], p0: ['Arts and Culture: name', 'text'], d0: ['Arts and Culture: description', 'area'], p1: ['Leadership Development: name', 'text'], d1: ['Leadership Development: description', 'area'], p2: ['Education: name', 'text'], d2: ['Education: description', 'area'] } },
  { title: 'Supporting platform', keys: { pSupport: ['Heading on its page', 'text'], supportedBy: ['Small label ("Supported by")', 'text'], ccvName: ['Name', 'text'], ccvLine: ['One-line description', 'area'] } },
  { title: 'Card labels', keys: { tagPillar: ['Label for a strategic pillar', 'text'], tagBet: ['Label for a big bet', 'text'] } },
  { title: 'Buttons and prompts', keys: { touch: ['Start button', 'text'], touchHint: ['Hint under the start button', 'text'], learnMore: ['"Learn more" button', 'text'], allPrograms: ['Button back to all pillars', 'text'], startOver: ['"Start over" button', 'text'], home: ['Home button', 'text'], tap: ['Prompt on a program card', 'text'], hint: ['Swipe hint', 'text'], mobileCta: ['Phone start button', 'text'] } },
  { title: 'Partner with us', keys: { partOf: ['Section heading', 'text'], partner: ['Button', 'text'], take: ['"Take this with you" title', 'text'], takeBody: ['"Take this with you" text', 'area'], fromLobby: ['Message on the phone after scanning the QR code', 'text'] } },
  { title: 'Still there? and goodbye', keys: { still: ['Title', 'text'], stillBody: ['Text before the countdown', 'text'], keep: ['"Keep exploring" button', 'text'], thanks: ['Thank-you message', 'text'], visit: ['Reminder for visitors', 'text'] } },
  { title: 'Headings on pillar pages', keys: { projects: ['Programs heading', 'text'], more: ['More pillars heading', 'text'], featured: ['"Featured" label', 'text'], title: ['Default page title', 'text'] } }
];

export default function CopyView({ copy, onChange }) {
  const shown = new Set(GROUPS.flatMap((g) => Object.keys(g.keys)));
  const other = COPY_KEYS.filter((k) => !shown.has(k));
  const field = (k, [label, kind]) => {
    const Comp = kind === 'area' ? Area : Text;
    return <Comp key={k} label={label} value={copy[k]} onChange={(v) => onChange({ ...copy, [k]: v })} path={`copy.${k}`} rows={kind === 'area' ? (String(copy[k] || '').length > 200 ? 6 : 3) : undefined} />;
  };
  return (
    <div className="editor">
      <header className="editor__head"><h2>Home screen and text</h2></header>
      <p className="hint">The words on the kiosk and the phone page that are not part of a program. Programs are edited under their pillar.</p>
      {GROUPS.map((g) => <section className="card" key={g.title}><h3>{g.title}</h3>{Object.entries(g.keys).map(([k, spec]) => field(k, spec))}</section>)}
      {other.length > 0 && <section className="card"><h3>Other text</h3>{other.map((k) => field(k, [k, 'text']))}</section>}
    </div>
  );
}
