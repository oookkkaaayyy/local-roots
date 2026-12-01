/* Test copy of hbnf-site mc_v3/site/stats/hbseason.js (the single source, served from hbnightflyers.com/profile/hbseason.js). Refresh when the rule changes. */
/* HBSeason: the one definition of the Glow season standings. Used by hbnightflyers.com (edge-injected), localrootsdg.com/hbnf-season, and the shared stats modules.
   Rule: average strokes to par per round; qualify at rounds >= max(3, ceil(0.4 x season rounds)); unqualified are listed unranked. ES5. */
(function(root){
 'use strict';
 var SEASON='2026',BASE_AFTER='2026-06-20';
 function clean(v){return String(v==null?'':v).replace(/\s+/g,' ').replace(/^ | $/g,'')}
 function aliasCanon(g){
  var al=(g&&g.playerAliases)||{},m={};
  Object.keys(al).forEach(function(k){m[k]=al[k];m[k.toLowerCase()]=al[k]});
  return function(n){n=clean(n);if(!n)return '';return m[n]||m[n.toLowerCase()]||n}
 }
 function isTest(n){return /^test player/i.test(n)}
 function parts(p,canon){
  var a=[p.partner1,p.partner2].map(clean).filter(Boolean);
  if(!a.length&&p.name)a=String(p.name).split(/\s*[\/&]\s*/).map(clean).filter(Boolean);
  return a.map(canon).filter(function(n){return n&&!isTest(n)});
 }
 function minRounds(n){return Math.max(3,Math.ceil(n*2/5))}
 /* One entry per season date: teams with names, rel (to par), raw, rank. History wins up to BASE_AFTER or when a week has no scores; UDisc relative score preferred; any team with a hole scored counts. */
 function rounds(g,o){
  o=o||{};g=g||{};
  var canon=o.canon||aliasCanon(g),year=o.year||SEASON;
  var hist=g.trophyHistory||{},weeks=g.weeks||{},dead=g.deletedWeeks||{};
  if(dead.forEach&&typeof dead!=='string'&&dead.length!=null){var dd={};dead.forEach(function(x){dd[x]=1});dead=dd}
  var dates={},out=[];
  Object.keys(hist).forEach(function(d){dates[d]=1});Object.keys(weeks).forEach(function(d){dates[d]=1});
  Object.keys(dates).sort().forEach(function(d){
   if(d.indexOf(year)!==0||dead[d])return;
   var w=weeks[d]||null,hp=((w&&w.scorecardText)||{}).holePars||{},wt=[];
   if(w)(w.players||[]).forEach(function(p){
    if(p.removed)return;
    var sc=p.scores||[],tot=0,par=0,n=0;
    for(var j=0;j<18;j++){var v=parseInt(sc[j],10);if(isNaN(v))continue;var pr=parseInt(hp[j+1],10);if(isNaN(pr))pr=3;tot+=v;par+=pr;n++}
    if(!n)return;
    var ur=null;
    try{((((w.udiscSync||{}).latest||{}).rows)||[]).forEach(function(q){if(ur===null&&q.glowTeamId&&q.glowTeamId===p.id&&typeof q.relativeScore==='number')ur=q.relativeScore})}catch(e){}
    var names=parts(p,canon);if(!names.length)return;
    wt.push({names:names,raw:tot,rel:ur===null?tot-par:ur,thru:n});
   });
   var h=hist[d],useHist=h&&h.length&&(d<=BASE_AFTER||!wt.length),teams;
   if(useHist)teams=h.map(function(t){return{names:(t.partners||[]).map(canon).filter(function(n){return n&&!isTest(n)}),raw:Number(t.raw),rel:Number(t.rel),thru:18}});
   else teams=wt;
   teams=teams.filter(function(t){return t.names.length});
   if(!teams.length)return;
   teams.sort(function(a,b){return a.rel-b.rel||a.raw-b.raw});
   var r=0,prev=null;teams.forEach(function(t,ix){if(prev===null||t.rel!==prev.rel)r=ix+1;t.rank=r;prev=t});
   out.push({date:d,teams:teams,useHist:!!useHist,live:!useHist&&d===g.activeWeek&&!(w&&w.scoresLocked)});
  });
  return out;
 }
 /* Players ranked by average to par. Fields: name rel raw rds best wins avg min q rank. */
 function season(rs){
  var tot={};
  rs.forEach(function(r){r.teams.forEach(function(t){t.names.forEach(function(n){
   var o=tot[n]||(tot[n]={name:n,rel:0,raw:0,rds:0,best:null,wins:0});
   o.rel+=t.rel;o.raw+=t.raw;o.rds++;if(o.best===null||t.rel<o.best)o.best=t.rel;if(t.rank===1)o.wins++})})});
  var mn=minRounds(rs.length);
  var list=Object.keys(tot).map(function(n){var o=tot[n];o.avg=o.rds?o.rel/o.rds:0;o.min=mn;o.q=o.rds>=mn;return o})
   .sort(function(a,b){return (b.q-a.q)||(a.avg-b.avg)||b.rds-a.rds||a.name.localeCompare(b.name)});
  var rk=0,pv=null;
  list.forEach(function(p,ix){if(!p.q){p.rank='';return}if(pv===null||Math.abs(p.avg-pv)>1e-9)rk=ix+1;p.rank=rk;pv=p.avg});
  return list;
 }
 /* Finals field: top 8 qualified, everyone tied at 8th included. */
 function finals(list){
  var q=list.filter(function(p){return p.q}),cut=q.length>8?q[7].avg:null;
  return q.filter(function(p,i){return i<8||(cut!==null&&Math.abs(p.avg-cut)<1e-9)});
 }
 var api={rounds:rounds,season:season,finals:finals,minRounds:minRounds,aliasCanon:aliasCanon,parts:parts,SEASON:SEASON,BASE_AFTER:BASE_AFTER};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 root.HBSeason=api;
})(typeof window!=='undefined'?window:globalThis);
