import React, { useContext, useMemo } from 'react';
import { Ctx } from './fields.jsx';

// Shows a tab the way the phone page draws it: the site's own renderer (project-view.js)
// and stylesheet (mobile.css), copied into /preview/ when the CMS is built.
export default function Preview({ section }) {
  const { siteUrl } = useContext(Ctx);
  const html = useMemo(() => {
    const PV = window.ProjectView;
    if (!PV) return '<p style="font:16px sans-serif;padding:16px">The preview is not available.</p>';
    let body;
    try { body = PV.section(section, 'mobile'); } catch { body = '<p style="font:16px sans-serif;padding:16px">This tab cannot be previewed yet; finish filling in its fields.</p>'; }
    // photos are on the website, not in the CMS
    body = body.replace(/(src|srcset)="assets\//g, `$1="${siteUrl}/assets/`);
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/preview/mobile.css"><style>html,body{background:#fff;margin:0}.pad{padding:16px 20px 28px;font-family:'Schibsted Grotesk',sans-serif}</style></head><body><div class="pad"><div class="m-section">${body}</div></div></body></html>`;
  }, [section, siteUrl]);
  return (
    <div className="preview" aria-label="Preview of this tab on a phone">
      <iframe title="Preview of this tab" sandbox="allow-same-origin" srcDoc={html} />
    </div>
  );
}
