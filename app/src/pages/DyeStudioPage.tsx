import { useEffect } from 'react';
import { Shell } from '../components/Shell';
import { DuSwitch } from '../components/DuSwitch';
import { loadStudio } from './studioLoader';

export function DyeStudioPage() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tool') === 'stencil') { window.location.replace('/dyed-and-unattached/stencil'); return; }
    loadStudio('dye');
    const root = document.getElementById('studio');
    if (!root) return;
    const lastFocus = new WeakMap<HTMLElement, Element | null>();
    const syncSheets = () => {
      root.querySelectorAll<HTMLElement>('.sheet').forEach(sheet => {
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        if (!sheet.getAttribute('aria-label')) sheet.setAttribute('aria-label', 'Dye Studio dialog');
        const open = sheet.classList.contains('open');
        if (open && !lastFocus.has(sheet)) {
          lastFocus.set(sheet, document.activeElement);
          window.setTimeout(() => sheet.querySelector<HTMLElement>('button:not([disabled]),input:not([disabled]),a')?.focus(), 0);
        } else if (!open && lastFocus.has(sheet)) {
          const previous = lastFocus.get(sheet);
          lastFocus.delete(sheet);
          if (previous instanceof HTMLElement) previous.focus();
        }
      });
    };
    const onKey = (event: KeyboardEvent) => {
      const open = root.querySelector<HTMLElement>('.sheet.open');
      if (!open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        open.querySelector<HTMLElement>('#svx,#clrx,#fx,#px,#mx')?.click();
        return;
      }
      if (event.key !== 'Tab') return;
      const fields = Array.from(open.querySelectorAll<HTMLElement>('button,a,input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(node => !node.hasAttribute('disabled') && node.offsetParent !== null);
      if (!fields.length) return;
      const first = fields[0], last = fields[fields.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const observer = new MutationObserver(syncSheets);
    observer.observe(root, { attributes: true, subtree: true, attributeFilter: ['class'] });
    document.addEventListener('keydown', onKey);
    syncSheets();
    return () => { observer.disconnect(); document.removeEventListener('keydown', onKey); };
  }, []);
  return <Shell><main id="studio" className="ds-page"><div className="ds dye">
    <div className="bar"><DuSwitch active="dye"/><button id="undo" className="dis">Undo</button><button id="redo" className="dis">Redo</button><button id="copy" hidden>Copy recipe</button><button id="png" className="pri">Save</button></div>
    <div className="app">
      <section className="stage"><div className="vw"><div className="sq"><canvas id="cv"></canvas><canvas id="ov"></canvas></div></div></section>
      <section className="panel"><div className="body" id="body"></div></section>
    </div>
    <div className="sheet" id="save"><div className="card" style={{alignItems:'center'}}><img id="svimg" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" style={{width:'100%',maxWidth:420,borderRadius:12}}/><div className="row" style={{width:'100%',marginTop:12}}><a id="svdl" download="disc.png" className="g" style={{textDecoration:'none'}}><button className="pri" style={{width:'100%'}} tabIndex={-1}>Download</button></a><button id="svx" className="g">Close</button></div></div></div>
    <div className="sheet" id="clr"><div className="card" role="alertdialog" aria-modal="true" aria-labelledby="clrt"><h3 id="clrt" style={{margin:'4px 4px 14px',font:'800 18px/1.2 var(--ui)'}}>Clear all layers?</h3><div className="row"><button id="clrx" className="g">Cancel</button><button id="clrok" className="pri g">Clear all</button></div></div></div>
    <input type="file" id="pfile" accept="image/*" hidden />
    <div className="sheet" id="frame"><div className="card fr"><div className="frm"><canvas id="fv" width="640" height="640"></canvas><canvas id="fp" width="400" height="400"></canvas></div><div id="gth" className="st gth"></div><div id="er" className="st er"><div id="erw" className="erw"><canvas id="erc" width="64" height="64"></canvas></div><div className="row"><input id="erz" type="range" min="100" max="500" defaultValue="100"/><button id="ers" className="on">Small</button><button id="erl">Large</button><button id="eru" className="dis">Undo</button><button id="erd" className="pri">Done</button></div></div><div className="sl"><span className="nm">Zoom</span><input id="fz" type="range" min="100" max="400" defaultValue="100"/><span className="pc" id="fzv">100%</span></div><div className="sl st"><span className="nm">Detail</span><input id="fd" type="range" min="0" max="100" defaultValue="70"/></div><div className="sl st"><span className="nm">Balance</span><input id="fb" type="range" min="0" max="100" defaultValue="70"/></div><div className="sl st gn"><span className="nm">Detail</span><input id="gt" type="range" min="0" max="4" step="1" defaultValue="0"/></div><div className="sl st gn"><span className="nm">Size</span><input id="gz" type="range" min="40" max="100" defaultValue="100"/></div><div className="sl gn"><span className="nm">Rotate</span><input id="grt" type="range" min="-180" max="180" defaultValue="0"/></div><div className="row" style={{marginTop:8}}><button id="gfit" className="st">Fit</button><button id="gmi" className="st">Mirror</button><button id="ger" className="st">Erase</button><button id="gun" className="st dis">Undo</button><button id="grd" className="st dis">Redo</button><button id="gsv" className="st">Save image</button></div><div className="row" style={{marginTop:8}}><button id="gd1" className="st sm dis">Lighter</button><button id="gd2" className="st sm dis">Bolder</button><button id="gd3" className="st sm dis">Closer</button><span id="fleft" className="st"></span></div><div className="row" style={{marginTop:8}}><button id="fcut" className="st on">Cutout</button><button id="finv" className="st">Invert</button><button id="fx" className="g">Cancel</button><button id="fok" className="pri g dis">Add</button></div></div></div>
    <div className="sheet" id="sheet"><div className="card"><div className="top"><input id="pq" type="search" placeholder="Search" autoComplete="off"/><button id="px">Close</button></div><div className="ch" id="pch"></div><div className="dg2" id="pgr"></div></div></div>
    <div className="sheet" id="match"><div className="card"><div className="top" style={{justifyContent:'flex-end'}}><button id="mx">Close</button></div><div id="mbody" style={{overflowY:'auto'}}></div></div></div>
  </div></main></Shell>;
}
