import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Shell, Mast } from '../components/Shell';
import { useFilterSheet } from '../lib/useFilterSheet';
import coursesData from '../data/weather-courses.json';
import { buildHourlyRows, eligibleActiveAlerts, filterCourses, forecastFlags, summarizeHourly } from '../lib/weatherCore.js';
import type { HourRow, WeatherCourse } from '../lib/weatherCore.js';
import { canvasToBlob, renderWeatherCard } from '../lib/weatherCard';
import { DayChart } from '../components/DayChart';
import { toChartHours } from '../lib/dayChart';
import { sunTimes } from '../lib/sun.js';

type Preferences = { location:string; useDevice:boolean; radius:number; date:string; start:number; end:number; allDay:boolean; sort:'distance'|'temperature'|'wind'|'gust'; min18:boolean };
type CourseForecast = { periods:unknown[]; gusts:unknown[]; precipitation?:Array<{validTime:string;value:number|null}>; precipitationUnit?:string; gustUnit?:string; alerts:unknown[]; alertsAvailable:boolean; lastUpdatedAt?:string|null; stale?:boolean; staleMessage?:string; partialError?:string; error?:string };
type WeatherResponse = { courses:Array<WeatherCourse & {distanceMiles:number}>; forecasts:Record<string,CourseForecast>; lastSuccessfulUpdate:string|null; responseAt:string; retrievedAt?:string|null };
type GeocodeResult = { coordinates:[number,number]; label:string; source:string; stale?:boolean; staleMessage?:string };
type CourseView = { course:WeatherCourse & {distanceMiles:number}; raw?:CourseForecast; rows:HourRow[]; summary:ReturnType<typeof summarizeHourly>; coverage:number; alerts:ReturnType<typeof eligibleActiveAlerts>; alertsAvailable:boolean; flags:ReturnType<typeof forecastFlags>; error?:string; partialError?:string; stale?:boolean; lastUpdatedAt?:string|null };

const COURSES = coursesData as unknown as WeatherCourse[];
const ALL_COURSES_MILES=500;
const SEARCH_ALIASES:Record<string,string>={'coyote-point':'lake casitas casitas'};
const PREF_KEY = 'lrWeatherPreferencesV1';
const LAST_KEY = 'lrWeatherLastGoodForecastV1';
const TIME_ZONE = 'America/Los_Angeles';
const HOUR_OPTIONS = Array.from({length:25},(_,i)=>i);

function dateInPacific(date = new Date()) {
  const p = new Intl.DateTimeFormat('en-US',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const values = Object.fromEntries(p.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function deviceLocation():Promise<[number,number]|null> {
  return new Promise(resolve=>{
    if(!('geolocation' in navigator)){resolve(null);return;}
    navigator.geolocation.getCurrentPosition(p=>resolve([Math.round(p.coords.latitude*100)/100,Math.round(p.coords.longitude*100)/100]),()=>resolve(null),{enableHighAccuracy:false,timeout:8000,maximumAge:600000});
  });
}
function plusDays(date:string,days:number) { const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d+days)).toISOString().slice(0,10); }
function isCalendarDate(value:unknown): value is string { if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const parsed=new Date(`${value}T00:00:00.000Z`);return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value; }
function defaultPreferences():Preferences {
  const today=dateInPacific();
  const initial:Preferences={location:'92648',useDevice:true,radius:ALL_COURSES_MILES,date:today,start:8,end:16,allDay:true,sort:'distance',min18:true};
  try {
    const saved=JSON.parse(localStorage.getItem(PREF_KEY)||'null') as Partial<Preferences>|null;
    if(saved) Object.assign(initial,{location:/^\d{5}$/.test(saved.location||'')?saved.location:initial.location,useDevice:typeof saved.useDevice==='boolean'?saved.useDevice:true,radius:ALL_COURSES_MILES,start:Number.isInteger(saved.start)&&saved.start!>=0&&saved.start!<=22?saved.start:8,end:Number.isInteger(saved.end)&&saved.end!>0&&saved.end!<=24?saved.end:16,sort:['distance','temperature','wind','gust'].includes(saved.sort||'')?saved.sort:'distance',min18:saved.min18!==false});
  } catch { /* browser storage may be unavailable */ }
  const query=new URLSearchParams(window.location.search);
  const zip=query.get('zip'); if(zip&&/^\d{5}$/.test(zip)){initial.location=zip;initial.useDevice=false;}
  const sharedDate=query.get('date'); if(isCalendarDate(sharedDate)) initial.date=sharedDate;
  const startParam=query.get('start'); if(startParam!==null){const start=Number(startParam);if(Number.isInteger(start)&&start>=0&&start<=22)initial.start=start;}
  const endParam=query.get('end'); if(endParam!==null){const end=Number(endParam);if(Number.isInteger(end)&&end>initial.start&&end<=24)initial.end=end;}
  initial.allDay=true;
  return initial;
}
function labelHour(hour:number) { if(hour===24)return '12:00 AM'; const h=hour%12||12; return `${h}:00 ${hour<12?'AM':'PM'}`; }
function compactRange(min:number|null,max:number|null,unit:string) { return min===null||max===null?'—':`${Math.round(min)}–${Math.round(max)}${unit}`; }
function formatUpdated(value?:string|null) { return value?new Intl.DateTimeFormat('en-US',{timeZone:TIME_ZONE,hour:'numeric',minute:'2-digit'}).format(new Date(value)):'Unavailable'; }
function formatForecastIssued(value?:string|null) { return value?new Intl.DateTimeFormat('en-US',{timeZone:TIME_ZONE,month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value)):null; }
function weatherWindow(p:Preferences) { return p.allDay?{startHour:0,endHour:24}:{startHour:p.start,endHour:p.end}; }
function syncWeatherUrl(p:Preferences) { const url=new URL(window.location.href);url.pathname='/weather';url.search=new URLSearchParams({...(p.useDevice?{}:{zip:p.location}),date:p.date}).toString();window.history.replaceState({},'',url); }
function extractHourRows(raw:CourseForecast|undefined,course:WeatherCourse,p:Preferences) {
  if(!raw||raw.error)return {rows:[] as HourRow[],coverage:0,adjusted:false};
  try { const result=buildHourlyRows(raw.periods,raw.gusts,{date:p.date,...weatherWindow(p),timeZone:course.timezone||TIME_ZONE,gustUnit:raw.gustUnit,precipitationSeries:raw.precipitation,precipitationUnit:raw.precipitationUnit}); return {rows:result.rows,coverage:result.coverage,adjusted:result.adjustedForClockChange}; }
  catch { return {rows:[] as HourRow[],coverage:0,adjusted:false}; }
}
type OutlookDay = { date:string; label:string; weekday:string; minF:number|null; maxF:number|null; windMax:number|null; gustMax:number|null; rainMax:number|null; flags:Array<{kind:string;label:string;source:string}>; hasData:boolean };
function dayParts(date:string) {
  const d=new Date(`${date}T12:00:00Z`);
  return {weekday:new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short'}).format(d),label:new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'}).format(d)};
}
function buildOutlook(raw:CourseForecast|undefined,course:WeatherCourse,today:string):OutlookDay[] {
  const days:OutlookDay[]=[];
  for(let i=0;i<7;i++){
    const date=plusDays(today,i);const parts=dayParts(date);
    const empty:OutlookDay={date,label:parts.label,weekday:i===0?'Today':parts.weekday,minF:null,maxF:null,windMax:null,gustMax:null,rainMax:null,flags:[],hasData:false};
    if(!raw||raw.error){days.push(empty);continue;}
    try{
      const built=buildHourlyRows(raw.periods,raw.gusts,{date,startHour:0,endHour:24,timeZone:course.timezone||TIME_ZONE,gustUnit:raw.gustUnit,precipitationSeries:raw.precipitation,precipitationUnit:raw.precipitationUnit});
      if(!built.rows.length){days.push(empty);continue;}
      const sum=summarizeHourly(built.rows);
      const alerts=eligibleActiveAlerts(raw.alerts||[],built.window);
      const rains=built.rows.map(r=>r.precipitationProbability).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v));
      days.push({date,label:parts.label,weekday:i===0?'Today':parts.weekday,minF:sum.temperatureMinF,maxF:sum.temperatureMaxF,windMax:sum.windMaxMph,gustMax:sum.peakGustMph,rainMax:rains.length?Math.max(...rains):null,flags:forecastFlags(built.rows,alerts,Boolean(raw.alertsAvailable)).filter(f=>f.kind!=='alerts-unavailable'),hasData:true});
    }catch{days.push(empty);}
  }
  return days;
}
function sortedCourses(views:CourseView[],sort:Preferences['sort']) {
  const copy=[...views];
  const value=(v:CourseView)=>sort==='temperature'?v.summary.temperatureMinF:sort==='wind'?v.summary.windMaxMph:sort==='gust'?v.summary.peakGustMph:v.course.distanceMiles;
  return copy.sort((a,b)=>{const av=value(a),bv=value(b);if(av===null||!Number.isFinite(av))return bv===null||!Number.isFinite(bv)?a.course.distanceMiles-b.course.distanceMiles:1;if(bv===null||!Number.isFinite(bv))return -1;return av-bv;});
}

export function WeatherPage() {
  const [preferences,setPreferences]=useState<Preferences>(defaultPreferences);
  const [draft,setDraft]=useState<Preferences>(defaultPreferences);
  const [center,setCenter]=useState<[number,number]|null>(null);
  const [centerLabel,setCenterLabel]=useState('');
  const [result,setResult]=useState<WeatherResponse|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [locationNotice,setLocationNotice]=useState('');
  const [expanded,setExpanded]=useState<string|null>(()=>{try{return new URLSearchParams(window.location.search).get('course');}catch{return null;}});
  const [cardState,setCardState]=useState<{id:string;date:string}|null>(null);
  const cardDialogRef=useRef<HTMLDivElement>(null);
  const cardLastFocus=useRef<Element|null>(null);
  const [cardUrl,setCardUrl]=useState<string|null>(null);
  const [cardBlob,setCardBlob]=useState<Blob|null>(null);
  const [shareMessage,setShareMessage]=useState('');
  const [refreshKey,setRefreshKey]=useState(0);
  const {filtersOpen,filtersDialog,openFilters,closeFilters}=useFilterSheet();
  const [search,setSearch]=useState('');
  useEffect(()=>{
    if(!cardState)return;
    cardLastFocus.current=document.activeElement;
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeCard();return;}
      if(event.key!=='Tab'||!cardDialogRef.current)return;
      const fields=Array.from(cardDialogRef.current.querySelectorAll<HTMLElement>('button,a,[tabindex]:not([tabindex="-1"])')).filter(node=>!node.hasAttribute('disabled'));
      if(!fields.length)return;
      const first=fields[0],last=fields[fields.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',onKey);
    window.setTimeout(()=>cardDialogRef.current?.querySelector<HTMLElement>('button:not([disabled]),a')?.focus(),0);
    return()=>{document.removeEventListener('keydown',onKey);if(cardLastFocus.current instanceof HTMLElement)cardLastFocus.current.focus();cardLastFocus.current=null;};
  },[cardState]);

  useEffect(()=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(preferences));}catch{/* optional */}},[preferences]);
  useEffect(()=>{
    let cancelled=false;
    async function load() {
      setLoading(true);setError('');setLocationNotice('');
      try {
        let geo:GeocodeResult|null=null;
        let deviceFailed=false;
        if(preferences.useDevice){
          const here=await deviceLocation();
          if(here)geo={coordinates:here,label:'Current location',source:'device'};else deviceFailed=true;
        }
        if(!geo){
          const zip=preferences.location.trim();
          const response=await fetch(`/api/geocode?query=${encodeURIComponent(zip)}`,{headers:{Accept:'application/json'}});
          const body=await response.json();
          if(!response.ok)throw new Error(body.error||`Location lookup failed (${response.status}).`);
          geo=body as GeocodeResult;
        }
        if(deviceFailed)setLocationNotice(`Location unavailable. Distances from ZIP ${preferences.location}.`);
        setCenterLabel(geo.source==='device'?'Current location':`ZIP ${preferences.location}`);
        if(cancelled)return;
        setCenter(geo.coordinates);
        if(geo.stale)setLocationNotice('Location data may be old.');
        const key=`${geo.coordinates.join(',')}:${preferences.radius}`;
        let saved:WeatherResponse|null=null;
        try { const cache=JSON.parse(localStorage.getItem(LAST_KEY)||'null'); if(cache?.key===key&&Date.now()-Date.parse(cache.savedAt)<24*3600000)saved=cache.response as WeatherResponse; } catch { /* optional */ }
        const nearby=filterCourses(COURSES,geo.coordinates,preferences.radius,1);
        const weather:WeatherResponse={courses:nearby,forecasts:{},lastSuccessfulUpdate:null,responseAt:new Date().toISOString(),retrievedAt:null};
        setResult(weather);
        const batches=Array.from({length:Math.ceil(nearby.length/2)},(_,i)=>nearby.slice(i*2,i*2+2));
        let hadBatchFailure=false;
        for(let i=0;i<batches.length;i+=3){
          const results=await Promise.all(batches.slice(i,i+3).map(async batch=>{
            const ids=batch.map(course=>course.id).join(',');
            const url=`/api/weather?lat=${encodeURIComponent(geo.coordinates[0])}&lon=${encodeURIComponent(geo.coordinates[1])}&radius=${preferences.radius}&ids=${encodeURIComponent(ids)}`;
            const response=await fetch(url,{headers:{Accept:'application/json'},cache:'no-store'});
            const body=await response.json();
            if(!response.ok)throw new Error(body.error||`Forecast lookup failed (${response.status}).`);
            return {...body as WeatherResponse,retrievedAt:new Date().toISOString()};
          }).map(promise=>promise.catch(error=>({error}))));
          if(cancelled)return;
          for(let j=0;j<results.length;j++){
            const item=results[j] as WeatherResponse|{error:unknown};
            if('error' in item){
              hadBatchFailure=true;
              for(const course of batches[i+j])weather.forecasts[course.id]={periods:[],gusts:[],precipitation:[],alerts:[],alertsAvailable:false,error:item.error instanceof Error?item.error.message:'Forecast is unavailable.'};
              continue;
            }
            Object.assign(weather.forecasts,item.forecasts||{});
            if(item.retrievedAt&&(!weather.retrievedAt||Date.parse(item.retrievedAt)>Date.parse(weather.retrievedAt)))weather.retrievedAt=item.retrievedAt;
            if(item.lastSuccessfulUpdate&&(!weather.lastSuccessfulUpdate||Date.parse(item.lastSuccessfulUpdate)<Date.parse(weather.lastSuccessfulUpdate)))weather.lastSuccessfulUpdate=item.lastSuccessfulUpdate;
          }
          setResult({...weather});
        }
        if(cancelled)return;
        try{localStorage.setItem(LAST_KEY,JSON.stringify({key,zip:preferences.location,radius:preferences.radius,savedAt:new Date().toISOString(),response:weather}));}catch{/* optional cache */}
        setError('');
        if(geo.stale||hadBatchFailure||Object.values(weather.forecasts).some(x=>x.stale))setLocationNotice(hadBatchFailure?'Some forecasts unavailable.':'Showing cached data.');
      } catch(e) {
        if(cancelled)return;
        let saved:WeatherResponse|null=null;
        try { const cache=JSON.parse(localStorage.getItem(LAST_KEY)||'null'); if(cache?.zip===preferences.location&&cache?.radius===preferences.radius&&Date.now()-Date.parse(cache?.savedAt)<24*3600000)saved=cache.response as WeatherResponse; } catch { /* optional */ }
        if(saved){setResult(saved);setError('Forecast unavailable. Showing saved data.');}
        else {setResult(null);setError('Forecast unavailable.');}
      } finally {if(!cancelled)setLoading(false);}
    }
    void load();
    return ()=>{cancelled=true;};
  },[preferences.location,preferences.useDevice,refreshKey]);

  const views=useMemo(()=>{
    if(!center)return [] as CourseView[];
    const nearby=filterCourses(COURSES,center,preferences.radius,1);
    return nearby.map(course=>{
      const raw=result?.forecasts?.[course.id];
      const extracted=extractHourRows(raw,course,preferences);
      const summary=summarizeHourly(extracted.rows);
      let alerts:ReturnType<typeof eligibleActiveAlerts>=[];
      try{const {window}=buildHourlyRows(raw?.periods||[],raw?.gusts||[],{date:preferences.date,...weatherWindow(preferences),timeZone:course.timezone||TIME_ZONE,gustUnit:raw?.gustUnit});alerts=eligibleActiveAlerts(raw?.alerts||[],window);}catch{/* no comparable window */}
      const alertsAvailable=Boolean(raw?.alertsAvailable);
      return {course,raw,rows:extracted.rows,summary,coverage:extracted.coverage,alerts,alertsAvailable,flags:forecastFlags(extracted.rows,alerts,alertsAvailable),error:raw?.error,partialError:raw?.partialError,stale:raw?.stale,lastUpdatedAt:raw?.lastUpdatedAt};
    });
  },[center,preferences,result]);
  const sortedAll=useMemo(()=>sortedCourses(views,preferences.sort),[views,preferences.sort]);
  const searchTerms=search.toLowerCase().split(/\s+/).filter(Boolean);
  const courseText=(c:WeatherCourse)=>`${c.name} ${c.city} ${c.state} ${c.county||''} ${c.postalCode||''} ${SEARCH_ALIASES[c.id]||''}`.toLowerCase();
  const holeFiltered=preferences.min18?sortedAll.filter(v=>v.course.holes>=18):sortedAll;
  const sorted=searchTerms.length?holeFiltered.filter(v=>searchTerms.every(t=>courseText(v.course).includes(t))):holeFiltered;
  const activeFilterCount=[preferences.date!==dateInPacific(),preferences.sort!=='distance',!preferences.min18].filter(Boolean).length;

  function updateDraft<K extends keyof Preferences>(key:K,value:Preferences[K]) {
    setDraft(prev=>{
      if(key==='start'&&typeof value==='number'&&value>=prev.end)return {...prev,start:value,end:Math.min(24,value+1)};
      return {...prev,[key]:value};
    });
  }
  function submit(e:FormEvent) {
    e.preventDefault();
    if(!/^\d{5}$/.test(draft.location.trim())){setError('Enter a 5-digit US ZIP code.');return;}
    if(!draft.allDay&&draft.end<=draft.start){setError('End time must be later than start time.');return;}
    setPreferences({...draft,location:draft.location.trim()});setExpanded(null);closeFilters();
    syncWeatherUrl({...draft,location:draft.location.trim()});
  }
  function useMyLocation() {
    const next={...preferences,useDevice:true};
    setPreferences(next);setDraft(prev=>({...prev,useDevice:true}));syncWeatherUrl(next);setExpanded(null);closeFilters();setRefreshKey(k=>k+1);
  }
  async function share() {
    const url=new URL(window.location.href);url.pathname='/weather';url.search=new URLSearchParams({...(preferences.useDevice?{}:{zip:preferences.location}),date:preferences.date}).toString();
    try {if(navigator.share){await navigator.share({title:'Disc Golf Weather · Local Roots',url:url.toString()});return;}}catch(e){if(e instanceof Error&&e.name==='AbortError')return;}
    try {
      await navigator.clipboard.writeText(url.toString());
      setShareMessage('Link copied.');
    } catch {
      const field=document.createElement('textarea');
      field.value=url.toString();field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';
      document.body.appendChild(field);field.select();
      const copied=document.execCommand('copy');field.remove();
      setShareMessage(copied?'Link copied.':'Link ready in address bar.');
    }
    setTimeout(()=>setShareMessage(''),2400);
  }
  function courseLink(course:WeatherCourse,date:string) {
    const url=new URL(window.location.href);url.pathname='/weather';
    url.search=new URLSearchParams({...(preferences.useDevice?{}:{zip:preferences.location}),date,course:course.id}).toString();
    return url.toString();
  }
  function selectDay(date:string) {
    const next={...preferences,date,allDay:true};
    setPreferences(next);setDraft(prev=>({...prev,date,allDay:true}));syncWeatherUrl(next);
  }
  function openCard(view:CourseView) { setCardState({id:view.course.id,date:preferences.date}); }
  function dayData(view:CourseView,date:string) {
    const timeZone=view.course.timezone||TIME_ZONE;
    const rows=extractHourRows(view.raw,view.course,{...preferences,date,allDay:true}).rows;
    const [lat,lon]=view.course.coordinates;
    return {rows,timeZone,hours:toChartHours(rows,timeZone),sun:sunTimes(date,lat,lon,timeZone)};
  }
  useEffect(()=>{
    if(!cardState)return;
    const view=views.find(v=>v.course.id===cardState.id);
    if(!view)return;
    let cancelled=false;
    (async()=>{
      try{
        const {rows,timeZone,hours,sun}=dayData(view,cardState.date);
        const dayFmt=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
        const dayLabel=dayFmt.format(new Date(`${cardState.date}T12:00:00Z`));
        let alerts:ReturnType<typeof eligibleActiveAlerts>=[];
        try{const {window}=buildHourlyRows(view.raw?.periods||[],view.raw?.gusts||[],{date:cardState.date,startHour:0,endHour:24,timeZone,gustUnit:view.raw?.gustUnit});alerts=eligibleActiveAlerts(view.raw?.alerts||[],window);}catch{/* none */}
        const flags=forecastFlags(rows,alerts,Boolean(view.alertsAvailable)).filter(f=>f.kind!=='alerts-unavailable').map(f=>f.source==='official'?'NWS alert':f.label);
        const conds=[...new Set(rows.map(row=>row.conditions).filter((x):x is string=>Boolean(x)))].slice(0,2).join(' · ');
        const checked=view.stale?`Cached · NWS ${formatForecastIssued(view.lastUpdatedAt)||''}`:`Checked ${formatForecastIssued(result?.retrievedAt||new Date().toISOString())}`;
        const canvas=await renderWeatherCard({
          course:view.course.name,
          place:`${view.course.city}, ${view.course.state}${view.course.postalCode?` ${view.course.postalCode}`:''}`,
          period:dayLabel,
          conditions:conds,
          hours,sun,
          flags,checked,host:'localrootsdg.com/weather'
        });
        const blob=await canvasToBlob(canvas);
        if(cancelled||!blob)return;
        const url=URL.createObjectURL(blob);
        setCardBlob(blob);
        setCardUrl(prev=>{if(prev)URL.revokeObjectURL(prev);return url;});
      }catch{if(!cancelled)setShareMessage('Card unavailable.');}
    })();
    return ()=>{cancelled=true;};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[cardState,views,result]);
  function closeCard() { setCardUrl(prev=>{if(prev)URL.revokeObjectURL(prev);return null;});setCardBlob(null);setCardState(null); }
  async function sendCard() {
    const view=cardState?views.find(v=>v.course.id===cardState.id):undefined;
    if(!view||!cardBlob)return;
    const link=courseLink(view.course,cardState!.date);
    const nav=navigator as Navigator&{canShare?:(data:unknown)=>boolean};
    try{
      const file=new File([cardBlob],`${view.course.id}-weather.png`,{type:'image/png'});
      if(nav.share&&nav.canShare&&nav.canShare({files:[file]})){await nav.share({files:[file],title:view.course.name,text:link});return;}
    }catch(e){if(e instanceof Error&&e.name==='AbortError')return;}
    try{await navigator.clipboard.writeText(link);setShareMessage('Link copied. Use Save image for the card.');}catch{setShareMessage('Use Save image for the card.');}
    setTimeout(()=>setShareMessage(''),3200);
  }
  const selectDateMin=dateInPacific();const selectDateMax=plusDays(selectDateMin,6);

  return <Shell mast={<Mast title="Weather" meta={loading&&!result?'':`${sorted.length} courses`} aside={<button className="button ghost weather-share" type="button" onClick={()=>void share()} aria-label="Share this Weather search">Share</button>} />}><main className="events-page weather-page">
    <section className="events-layout content">
      <dialog ref={filtersDialog} id="weather-filters" className="filters-dialog" open aria-labelledby="filters-title" onCancel={()=>closeFilters()} onClose={()=>closeFilters()} onClick={event=>{if(event.target===event.currentTarget)closeFilters();}}>
        <div className="filters" role="group" aria-label="Weather filters">
          <div className="filters-sheet-heading"><h2 id="filters-title">Filters &amp; sort</h2><button type="button" className="filters-close" data-filter-close onClick={closeFilters} aria-label="Close filters and sort">Close</button></div>
          <form className="weather-controls" onSubmit={submit}>
            <label className="weather-field-zip">Near ZIP<input inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{5}" maxLength={5} value={draft.location} onChange={e=>{updateDraft('location',e.target.value.replace(/\D/g,'').slice(0,5));updateDraft('useDevice',false);}} aria-label="ZIP code for course search" /></label>
            <button type="button" className="button ghost weather-use-location" onClick={useMyLocation}>Use my location</button>
            <label className="weather-field-date">Date<input type="date" min={selectDateMin} max={selectDateMax} value={draft.date} onChange={e=>updateDraft('date',e.target.value)} /></label>
            <label className="weather-field-sort">Sort<select aria-label="Sort courses" value={preferences.sort} onChange={e=>setPreferences(prev=>({...prev,sort:e.target.value as Preferences['sort']}))}><option value="distance">Distance</option><option value="temperature">Temp</option><option value="wind">Wind</option><option value="gust">Gust</option></select></label><label className="weather-field-holes"><input type="checkbox" checked={preferences.min18} onChange={e=>setPreferences(prev=>({...prev,min18:e.target.checked}))}/> 18+ holes only</label>
            <button className="button primary weather-search" type="submit" disabled={loading}>Update</button>
          </form>
        </div>
      </dialog>
      <div className="event-list weather-list" aria-busy={loading}>
        <div className="list-header"><h2>Courses</h2><span aria-live="polite" aria-atomic="true">{loading&&!result?'…':`${sorted.length} shown`}</span><span className="list-actions"><button type="button" className="filters-trigger" aria-haspopup="dialog" aria-controls="weather-filters" aria-expanded={filtersOpen} aria-label={activeFilterCount?'Filters & sort, active filters':'Filters & sort'} onClick={openFilters}><span>Filters &amp; sort</span>{activeFilterCount?<span className="filter-count" aria-hidden="true">{activeFilterCount}</span>:null}</button></span></div>
        <label className="page-search"><span className="sr-only">Search courses</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search course, city, county" aria-label="Search courses" /></label>
        <div className="weather-status" aria-live="polite">
          {loading?<span className="weather-status-dot">Loading…</span>:null}
          {error?<span className="weather-error">{error}</span>:null}
          {locationNotice?<span className="weather-stale">{locationNotice}</span>:null}
          {shareMessage?<span>{shareMessage}</span>:null}
          {result?.retrievedAt?<span className="weather-updated weather-page-updated" aria-label="Forecast checked">Checked {formatUpdated(result.retrievedAt)} · {centerLabel}</span>:null}
        </div>
    <div className="weather-legend" aria-label="Forecast column headings"><span>Course</span><span>Temp</span><span>Wind · Gust</span><span>Conditions</span></div>
    <div className="weather-course-list">
      {!loading&&!error&&sorted.length===0?<div className="empty-state"><strong>{searchTerms.length?'No matching courses.':'No courses found.'}</strong></div>:null}
      {sorted.map(view=>{
        const open=expanded===view.course.id;
        const temps=compactRange(view.summary.temperatureMinF,view.summary.temperatureMaxF,'°F');
        const winds=compactRange(view.summary.windMinMph,view.summary.windMaxMph,' mph');
        const currentConditions=[...new Set(view.rows.map(row=>row.conditions).filter((x):x is string=>Boolean(x)))].slice(0,2).join(' · ');
        const rowFlags=view.flags.filter(flag=>flag.kind!=='alerts-unavailable');
        const referenceTime=Date.now();
        const hourly=open?extractHourRows(view.raw,view.course,preferences):null;
        const chart=open?dayData(view,preferences.date):null;
        const periodLabel=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'short',day:'numeric'}).format(new Date(`${preferences.date}T12:00:00Z`));
        const [courseLat,courseLon]=view.course.coordinates;
        return <article className={`weather-course ${open?'is-expanded':''}`} key={view.course.id}>
          <button className="weather-course-toggle" type="button" aria-expanded={open} aria-controls={`weather-details-${view.course.id}`} onClick={()=>setExpanded(open?null:view.course.id)}>
            <span className="weather-course-name"><strong>{view.course.name}</strong><small>{view.course.city}, {view.course.state}{view.course.postalCode?` · ZIP ${view.course.postalCode}`:''} · {view.course.distanceMiles.toFixed(1)} mi</small></span>
            <span className="weather-metric" data-label="Temp"><strong>{view.error||!view.rows.length?'—':temps}</strong></span>
            <span className="weather-metric weather-wind-metric" data-label="Wind"><strong>{view.error||!view.rows.length?'—':winds}</strong><small>{view.summary.peakGustMph===null?'Gust —':`Gust ${Math.round(view.summary.peakGustMph)} mph`}</small></span>
            <span className="weather-condition-cell" data-label="Conditions">
              {view.error||!view.rows.length?<span>{view.error?'Forecast unavailable':'No forecast for these hours'}</span>:rowFlags.length?rowFlags.slice(0,2).map((flag,i)=><em className={`weather-flag flag-${flag.kind}`} key={`${flag.kind}-${i}`}>{flag.source==='official'?'NWS alert':flag.label}</em>):<span>{currentConditions||'Conditions unavailable'}</span>}
              {rowFlags.length>2?<small>+{rowFlags.length-2} more</small>:null}
            </span>
            <span className="weather-expand-indicator" aria-hidden="true">{open?'−':'+'}</span>
          </button>
          {open?<section className="weather-details" id={`weather-details-${view.course.id}`} aria-label={`Hourly forecast for ${view.course.name}`}>
            {view.error?<p className="weather-error">Forecast unavailable.</p>:null}
            {view.partialError?<p className="weather-stale">Some data unavailable.</p>:null}
            {view.stale?<p className="weather-stale">Cached forecast · Issued {formatForecastIssued(view.lastUpdatedAt)||'time unavailable'}</p>:null}
            {!view.error&&hourly?.rows.length===0?<p className="weather-muted">No forecast for these hours.</p>:null}
            {hourly&&hourly.coverage>0&&hourly.coverage<0.999?<p className="weather-stale">Forecast covers {Math.round(hourly.coverage*100)}% of these hours.</p>:null}
            <div className="weather-outlook" role="group" aria-label={`7-day outlook for ${view.course.name}`}>
              {buildOutlook(view.raw,view.course,dateInPacific(new Date(referenceTime))).map(day=>{
                const active=day.date===preferences.date;
                return <button type="button" key={day.date} className={`weather-outlook-day${active?' is-active':''}${day.hasData?'':' is-empty'}`} aria-pressed={active} disabled={!day.hasData} onClick={()=>selectDay(day.date)} aria-label={`${day.weekday} ${day.label}`}>
                  <span className="weather-outlook-date"><strong>{day.weekday}</strong><small>{day.label}</small></span>
                  <span className="weather-outlook-temp">{day.hasData&&day.maxF!==null?`${Math.round(day.maxF)}°`:'—'}<small>{day.hasData&&day.minF!==null?`${Math.round(day.minF)}°`:''}</small></span>
                  <span className="weather-outlook-line">{day.hasData&&day.windMax!==null?`${Math.round(day.windMax)} mph`:'—'}{day.gustMax!==null?<small>Gust {Math.round(day.gustMax)}</small>:null}</span>
                  <span className="weather-outlook-line">{day.rainMax!==null?`${Math.round(day.rainMax)}%`:'—'}<small>Rain</small></span>
                  {day.flags.length?<span className="weather-outlook-flags">{day.flags.slice(0,3).map((f,i)=><em className={`weather-flag flag-${f.kind}`} key={`${f.kind}-${i}`}>{f.source==='official'?'NWS alert':f.kind==='rain'?'Rain':f.kind==='wind'?'Wind':f.kind==='storm'?'Storm':f.kind==='heat'?'Heat':f.label}</em>)}</span>:null}
                </button>;
              })}
            </div>
            <p className="weather-hourly-period">{periodLabel}</p>
            <div className="weather-location-actions">
              <span>{view.course.postalCode?`ZIP ${view.course.postalCode}`:`${courseLat.toFixed(5)}, ${courseLon.toFixed(5)}`}</span>
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${courseLat.toFixed(6)},${courseLon.toFixed(6)}`} target="_blank" rel="noopener noreferrer" aria-label={`Directions to ${view.course.name}`}>Directions</a>
              <button type="button" onClick={()=>openCard(view)} aria-label={`Share forecast card for ${view.course.name}`}>Share card</button>
            </div>
            {!view.stale&&view.lastUpdatedAt?<p className="weather-updated">Forecast issued {formatForecastIssued(view.lastUpdatedAt)}</p>:null}
            {!view.alertsAvailable?<p className="weather-stale">Alert status unavailable.</p>:null}
            {chart&&chart.hours.length?<DayChart hours={chart.hours} sun={chart.sun} label={`${periodLabel} forecast for ${view.course.name}`} />:null}
          </section>:null}
        </article>;
      })}
    </div>
      </div>
    </section>
    {cardState?<div ref={cardDialogRef} className="weather-card-modal" role="dialog" aria-modal="true" aria-labelledby="weather-card-title"><div className="weather-card-sheet"><h2 id="weather-card-title" className="sr-only">Forecast card</h2>
      {cardUrl?<img src={cardUrl} alt="Forecast card preview" />:<p className="weather-muted">Preparing card…</p>}
      <div className="weather-card-actions"><button type="button" className="is-primary" disabled={!cardBlob} onClick={()=>void sendCard()}>Share</button>{cardUrl?<a href={cardUrl} download="local-roots-weather.png">Save image</a>:null}<button type="button" onClick={closeCard}>Close</button></div>
    </div></div>:null}
  </main></Shell>;
}

