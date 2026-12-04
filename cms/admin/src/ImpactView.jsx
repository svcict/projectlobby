import React from 'react';
import { Text, Area, PhotoPicker, ListEditor, Check } from './fields.jsx';

// The "65 years of impact" scenes shown right after a visitor's first tap on the kiosk.
const clean = (obj, key, val) => { const n = { ...obj }; if (val === '' || val == null) delete n[key]; else n[key] = val; return n; };

export default function ImpactView({ impact, onChange }) {
  const up = (patch) => onChange({ ...impact, ...patch });
  const upScene = (i, next) => up({ scenes: impact.scenes.map((s, j) => (j === i ? next : s)) });
  return (
    <div className="editor">
      <header className="editor__head"><h2>65 years of impact</h2></header>
      <p className="hint">The short scenes visitors see right after they first tap the kiosk. Each scene counts one figure up beside real photos, then moves on by itself after about 7 seconds (a tap goes to the next one, Skip to Our pillars). Keep it to 3 or 4 scenes.</p>
      <section className="card">
        <h3>Heading</h3>
        <Text label="Small heading above each figure" value={impact.title} onChange={(v) => up({ title: v })} path="impact.title" hint="For example 65 years of service" />
      </section>
      <section className="card">
        <h3>Scenes</h3>
        <ListEditor itemLabel="Scene" items={impact.scenes} onChange={(v) => up({ scenes: v })} blank={() => ({ value: '', label: '', photo: '', caption: '' })} addLabel="Add a scene" path="impact.scenes" min={1}
          render={(sc, i, p) => (
            <>
              <div className="grid">
                <Text label="Figure" value={sc.value} onChange={(v) => upScene(i, { ...sc, value: v })} path={`${p}.value`} hint="For example 4.38M or 412,920. It counts up to this." />
                <Text label="What it measures" value={sc.label} onChange={(v) => upScene(i, { ...sc, label: v })} path={`${p}.label`} />
              </div>
              {sc.photos
                ? <fieldset><legend>Photos (up to 4, shown as a mosaic)</legend>
                    <ListEditor itemLabel="Photo" items={sc.photos} onChange={(v) => upScene(i, clean({ ...sc, photos: v }, 'photos', v.length ? v : ''))} blank="" addLabel={sc.photos.length >= 4 ? 'Four photos is the most' : 'Add a photo'} min={1} path={`${p}.photos`}
                      render={(ph, k) => <PhotoPicker label="Photo" value={ph} onChange={(v) => upScene(i, { ...sc, photos: sc.photos.map((x, m) => (m === k ? (v || '') : x)) })} path={`${p}.photos[${k}]`} />} />
                    <button type="button" className="btn btn--ghost" onClick={() => { const { photos, ...rest } = sc; upScene(i, { ...rest, photo: photos[0] || '' }); }}>Use one big photo instead</button>
                  </fieldset>
                : <>
                    <PhotoPicker label="Photo" value={sc.photo} onChange={(v) => upScene(i, { ...sc, photo: v || '' })} path={`${p}.photo`} hint="Fills the left of the screen. A wide, bright photo of people works best." />
                    <button type="button" className="btn btn--ghost" onClick={() => upScene(i, { ...sc, photos: sc.photo ? [sc.photo] : [''] , photo: undefined })}>Use a mosaic of up to 4 photos instead</button>
                  </>}
              {!sc.photos && <Text label="Caption on the photo (optional)" value={sc.caption} onChange={(v) => upScene(i, clean(sc, 'caption', v))} path={`${p}.caption`} hint="Say who or where it is, and only what you are sure of." />}
              <Check label="Add someone's words (a real quote)" checked={!!sc.quote} onChange={(on) => upScene(i, on ? { ...sc, quote: { text: '', by: '' } } : clean(sc, 'quote', ''))} />
              {sc.quote && (<>
                <Area label="What they said" rows={4} value={sc.quote.text} onChange={(v) => upScene(i, { ...sc, quote: { ...sc.quote, text: v } })} path={`${p}.quote.text`} hint="Use their exact words, with their permission." />
                <Text label="Who said it" value={sc.quote.by} onChange={(v) => upScene(i, { ...sc, quote: clean(sc.quote, 'by', v) })} path={`${p}.quote.by`} />
              </>)}
            </>
          )} />
      </section>
      <section className="card">
        <h3>Closing scene</h3>
        <p className="hint">The last scene shows the 65 years logo. These words are read aloud by screen readers and shown under the logo.</p>
        <div className="grid">
          <Text label="Years (for screen readers)" value={impact.finale.value} onChange={(v) => up({ finale: { ...impact.finale, value: v } })} path="impact.finale.value" hint="For example 65" />
          <Text label="Words under the logo" value={impact.finale.label} onChange={(v) => up({ finale: { ...impact.finale, label: v } })} path="impact.finale.label" hint="For example years of service" />
        </div>
      </section>
    </div>
  );
}
