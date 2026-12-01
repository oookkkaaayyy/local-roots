(function(root){
 'use strict';
 var BASE='https://hbnightflyers.com/_sb',KEY='sb_publishable_jc_iBS62kG9OeUNVJalpZQ_-BR9ikSC';
 var SEASON='2026';
 function played(p){return(p.scores||[]).filter(function(s){return s!==''&&s!=null&&!isNaN(Number(s))})}
 function total(p){return played(p).reduce(function(a,s){return a+Number(s)},0)}
 function members(p){
  var list=(p.partner1||p.partner2)?[p.partner1,p.partner2]:String(p.name||'').split(/\s*(?:\/|&|\band\b)\s*/i);
  return list.map(function(s){return String(s||'').trim()}).filter(Boolean);
 }
 function alias(g,n){var a=g.playerAliases||{};n=String(n||'').trim();return a[n]||a[n.toLowerCase()]||n}
 function isTest(n){return /^test player/i.test(n)}
 function weekRel(w,p){
  var hp=((w.scorecardText||{}).holePars)||{},rel=0,h=0;
  (p.scores||[]).forEach(function(s,i){if(s===''||s==null||isNaN(Number(s)))return;var pr=Number(hp[i+1]);if(!pr||isNaN(pr))pr=3;rel+=Number(s)-pr;h++});
  return{rel:rel,h:h};
 }
 function fmt(n){return n===null||n===undefined||isNaN(n)?'-':(n>0?'+'+n:n<0?'-'+Math.abs(n):'E')}
 function fmt1(n){if(n===null||isNaN(n))return '-';var v=Math.round(n*100)/100;return v>0?'+'+v.toFixed(2):v<0?'\u2212'+Math.abs(v).toFixed(2):'E'}
 function rank(rows){var last=null,pos=0;rows.forEach(function(r,i){if(last===null||r.key!==last){pos=i+1;last=r.key}r.pos=pos;r.tie=rows.filter(function(x){return x.key===r.key}).length>1});return rows}
 // Season Jan 1 to Dec 31. Each dated round credits both partners with the team to-par.
 // Trophy: lowest average to par per round among players with rounds >= 40% of the season rounds (at least 3).
 // Standings math lives in the shared HBSeason module (hbnightflyers.com/profile/hbseason.js). Nothing is recomputed here.
 function build(g){
  var HB=root.HBSeason;
  if(!HB)return{rows:[],rounds:[],dates:[],min:3,live:null,list:[],off:true};
  var rs=HB.rounds(g),list=HB.season(rs),rounds=[],live=null;
  rs.forEach(function(r){r.teams.forEach(function(t){
   rounds.push({d:r.date,rel:t.rel,raw:t.raw,names:t.names,prov:r.live});
   if(r.live){if(!live)live={};t.names.forEach(function(n){live[n]=t.rel})}})});
  var rows=list.map(function(p){
   var tied=p.q&&list.filter(function(x){return x.q&&x.rank===p.rank}).length>1;
   return{n:p.name,r:p.rds,rel:p.rel,avg:p.avg,q:p.q,pos:p.q?p.rank:null,tie:!!tied,live:live&&live[p.name]!==undefined?live[p.name]:null}});
  return{rows:rows,rounds:rounds,dates:rs.map(function(r){return r.date}),min:HB.minRounds(rs.length),live:live,list:list};
 }
 function awards(b,g){
  var out=[],rows=b.rows,q=rows.filter(function(r){return r.q});
  function add(label,names,val){if(names.length)out.push({label:label,names:names,val:String(val)})}
  if(q.length){
   var a0=q[0].avg;add('Trophy',q.filter(function(r){return r.avg===a0}).map(function(r){return r.n}),fmt1(a0));
   var rest=q.filter(function(r){return r.avg>a0});
   if(rest.length){var a1=rest[0].avg;add('Runner-up',rest.filter(function(r){return r.avg===a1}).map(function(r){return r.n}),fmt1(a1))}
  }
  if(rows.length){var mx=Math.max.apply(null,rows.map(function(r){return r.r}));add('Most rounds',rows.filter(function(r){return r.r===mx}).map(function(r){return r.n}).sort(),mx)}
  var wins={},byDate={};
  b.rounds.forEach(function(r){if(r.prov)return;var c=byDate[r.d];if(c===undefined||r.rel<c)byDate[r.d]=r.rel});
  b.rounds.forEach(function(r){if(!r.prov&&byDate[r.d]===r.rel)r.names.forEach(function(n){wins[n]=(wins[n]||0)+1})});
  var wm=0;Object.keys(wins).forEach(function(n){if(wins[n]>wm)wm=wins[n]});
  add('Round wins',Object.keys(wins).filter(function(n){return wins[n]===wm}).sort(),wm);
  var br=null;b.rounds.forEach(function(r){if(!r.prov&&(br===null||r.rel<br.rel))br=r});
  if(br)add('Best round',[br.names.join(' / ')],fmt(br.rel)+' '+br.d);
  var aces={};
  Object.keys(g.weeks||{}).forEach(function(d){var w=g.weeks[d];if(d.indexOf(SEASON)!==0||!w||(g.deletedWeeks||{})[d])return;
   var l=[];if(w.aceWinner)l.push(w.aceWinner);if(Array.isArray(w.aceWinners))w.aceWinners.forEach(function(x){l.push(typeof x==='string'?x:(x&&x.name)||'')});
   l.filter(Boolean).forEach(function(n){n=alias(g,n);aces[n]=(aces[n]||0)+1})});
  var am=0;Object.keys(aces).forEach(function(n){if(aces[n]>am)am=aces[n]});
  add('Aces',Object.keys(aces).filter(function(n){return aces[n]===am}).sort(),am);
  return out;
 }
 function glowWins(g){
  var wins={};
  Object.keys(g.weeks||{}).forEach(function(k){var w=g.weeks[k];if(!w||!w.scoresLocked||k.indexOf(SEASON)!==0)return;
   var ps=(w.players||[]).filter(function(p){return!p.removed&&played(p).length>=18});
   if(!ps.length)return;var best=Math.min.apply(null,ps.map(total));
   ps.filter(function(p){return total(p)===best}).forEach(function(p){members(p).forEach(function(n){n=alias(g,n);wins[n]=(wins[n]||0)+1})});
  });
  var rows=Object.keys(wins).map(function(n){return{n:n,w:wins[n],key:String(wins[n])}}).sort(function(a,b){return b.w-a.w||a.n.localeCompare(b.n)});
  return rank(rows);
 }
 // Finals: top 8 qualified by season average to par (all tied at 8th), one round on the first Tuesday after New Year.
 function finalsDate(year){var d=new Date(Date.UTC(Number(year)+1,0,2));while(d.getUTCDay()!==2)d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)}
 function finals(b){
  var HB=root.HBSeason,f=HB?HB.finals(b.list||[]):[];
  var field=f.map(function(p){return b.rows.filter(function(r){return r.n===p.name})[0]}).filter(Boolean);
  return{date:finalsDate(SEASON),field:field};
 }
 var api={finals:finals,finalsDate:finalsDate,build:build,awards:awards,glowWins:glowWins,fmt:fmt,fmt1:fmt1,rank:rank,played:played,total:total,weekRel:weekRel,BASE:BASE,KEY:KEY};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 root.HBNFSeason=api;
})(typeof window!=='undefined'?window:globalThis);
