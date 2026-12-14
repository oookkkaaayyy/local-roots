import { useEffect, useRef, useState, type ReactNode } from 'react';

/* Admin header: one Menu button at the top right opens the section links. */
function AdminMenu({links}:{links:[string,string,string,'page'|undefined][]}){
  const [open,setOpen]=useState(false);
  const buttonRef=useRef<HTMLButtonElement>(null);
  const panelRef=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(!open)return;
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);buttonRef.current?.focus();return;}if(event.key!=='Tab'||!panelRef.current)return;const fields=Array.from(panelRef.current.querySelectorAll<HTMLElement>('a,button,[tabindex]:not([tabindex="-1"])')).filter((node)=>!node.hasAttribute('disabled'));if(!fields.length)return;const first=fields[0],last=fields[fields.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
    const outside=(event:MouseEvent)=>{if(panelRef.current&&!panelRef.current.contains(event.target as Node)&&buttonRef.current&&!buttonRef.current.contains(event.target as Node))setOpen(false);};
    document.addEventListener('keydown',close);document.addEventListener('mousedown',outside);
    panelRef.current?.querySelector<HTMLElement>('a')?.focus();
    return()=>{document.removeEventListener('keydown',close);document.removeEventListener('mousedown',outside);};
  },[open]);
  return <div className="admin-menu">
    <button ref={buttonRef} type="button" className="admin-menu-btn" aria-expanded={open} aria-controls="admin-menu-panel" onClick={()=>setOpen((o)=>!o)}>Menu</button>
    {open?<nav ref={panelRef} id="admin-menu-panel" className="admin-menu-panel" aria-label="Admin sections" data-lg-ignore="intentional popover over page content" onClick={(e)=>{if((e.target as HTMLElement).closest('a'))setOpen(false)}}>
      {links.map(([cls,href,label,cur])=><a key={href} className={cls} href={href} aria-current={cur}>{label}</a>)}
    </nav>:null}
  </div>;
}

export type MastProps = { title: ReactNode; meta?: ReactNode; aside?: ReactNode; titleClass?: string };

export function Mast({title,meta,aside,titleClass}:MastProps){
  return <div className="lr-wrap lr-top" role="region" aria-label="Page header">
    <h1 className={titleClass}>{title}</h1>{meta?<p className="lr-top-meta" aria-live="polite">{meta}</p>:null}
    {aside?<div className="lr-top-aside">{aside}</div>:null}
  </div>;
}

export function Shell({children,admin=false,mast}:{children:ReactNode;admin?:boolean;mast?:ReactNode}) {
  const [navOpen,setNavOpen]=useState(false);
  const navButtonRef=useRef<HTMLButtonElement>(null);
  const navWrapRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!navOpen)return;
    const close=()=>{setNavOpen(false);navButtonRef.current?.focus();};
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.key!=='Tab'||!navWrapRef.current)return;
      const fields=Array.from(navWrapRef.current.querySelectorAll<HTMLElement>('a,button,[tabindex]:not([tabindex="-1"])')).filter((node)=>!node.hasAttribute('disabled')&&node.offsetParent!==null);
      if(!fields.length)return;
      const first=fields[0],last=fields[fields.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    const outside=(event:MouseEvent)=>{if(navWrapRef.current&&!navWrapRef.current.contains(event.target as Node))close();};
    document.addEventListener('keydown',key);document.addEventListener('mousedown',outside);
    navWrapRef.current?.querySelector<HTMLElement>('a')?.focus();
    return()=>{document.removeEventListener('keydown',key);document.removeEventListener('mousedown',outside);};
  },[navOpen]);
  const raw=window.location.pathname.replace(/\/+$/,'')||'/';
  const path=raw==='/hbnf'?'/hb-night-flyers':raw==='/du'?'/dyed-and-unattached':raw;
  const current=(href:string)=>path===href||path.startsWith(`${href}/`)?'page' as const:undefined;
  const eventsCurrent=path==='/'||path==='/events'||path.startsWith('/events/')?'page' as const:undefined;
  const tool=path.startsWith('/dyed-and-unattached/stencil')||path.startsWith('/dyed-and-unattached/dye-studio');
  const section=path.startsWith('/weather')?'weather':path.startsWith('/hb-night-flyers')?'hbnf':path.startsWith('/dyed-and-unattached')||path.startsWith('/admin/dyed-and-unattached')?'du':'events';

  if(admin)return <div className="site-shell admin-shell" data-section={section}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="site-header">
      <a className="brand" href="/" aria-label="Local Roots home"><img className="brand-logo-mark" src="/brand/local-roots-lr.svg" alt="" aria-hidden="true" /><strong>Local Roots</strong></a>
      <AdminMenu links={[
        ['nav-events','/events','Events',eventsCurrent],
        ['nav-weather','/weather','Weather',current('/weather')],
        ['nav-du','/dyed-and-unattached','Dyed & Unattached',current('/dyed-and-unattached')],
        ['nav-dashboard','/admin','Dashboard',path==='/admin'?'page':undefined],
        ['nav-admin','/admin/events?tab=submissions','Events admin',path==='/admin/events'?'page':undefined],
        ['nav-du-admin','/admin/dyed-and-unattached','D&U queue',current('/admin/dyed-and-unattached')],
        ['nav-readiness','/admin/readiness','Launch status',current('/admin/readiness')],
      ]} />
    </header>
    <div id="main-content" tabIndex={-1}>{children}</div>
  </div>;

  const nav=(cls:string,href:string,cur:'page'|undefined,long:string,short:string)=><a className={cls} href={href} aria-current={cur} aria-label={long}><span className="nav-long" aria-hidden="true">{long}</span><span className="nav-short" aria-hidden="true">{short}</span></a>;
  return <div className={`site-shell public-brand-shell lr${tool?' lr-tool':''}${path.startsWith('/hb-night-flyers')?' lr-embed':''}`} data-section={section}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="lr-head"><div className="lr-wrap lr-head-in">
      <a className="lr-brand" href="/" aria-label="Local Roots home"><img src="/brand/local-roots-lr.svg" alt="" aria-hidden="true" width="34" height="37" /><span>Local Roots</span></a>
      <button ref={navButtonRef} type="button" className="lr-nav-toggle" aria-expanded={navOpen} aria-haspopup="true" aria-controls="primary-navigation" onClick={()=>setNavOpen((open)=>!open)}><span className="sr-only">{navOpen?'Close':'Open'} navigation</span><span aria-hidden="true">☰</span></button>
      <div ref={navWrapRef} className="lr-nav-wrap" data-nav-open={navOpen?'true':undefined} onClick={(event)=>{if((event.target as HTMLElement).closest('a')){setNavOpen(false);navButtonRef.current?.focus();}}}><nav id="primary-navigation" className="lr-nav" aria-label="Primary">
        {nav('nav-events','/events',eventsCurrent,'Events','Events')}
        {nav('nav-weather','/weather',current('/weather'),'Weather','Weather')}
        {nav('nav-hbnf','/hb-night-flyers',current('/hb-night-flyers'),'HB Night Flyers','HBNF')}
        {nav('nav-du','/dyed-and-unattached',current('/dyed-and-unattached'),'Dyed & Unattached','D&U')}
      </nav></div>
    </div></header>
    {mast}
    <div id="main-content" tabIndex={-1}>{children}</div>
    {path==='/dyed-and-unattached'?<footer className="lr-foot"><div className="lr-wrap"><nav className="footer-nav" aria-label="Footer"><a href="https://localrootsdg.com/admin/dyed-and-unattached">Admin</a></nav></div></footer>:null}
  </div>;
}
