/* Shared map extras: your location (remembered permission, bull's-eye recenter) and long-press suggestions. ES5 for iOS 12.
   MapX.attach(map, host, o) o: {holes:fn->[{n,p:[lat,lon],b:[lat,lon]}], ctx:fn->{event,layout}} */
(function(){
var SB="https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/hbnf_suggestions",KEY="sb_publishable_jc_iBS62kG9OeUNVJalpZQ_-BR9ikSC";
var X=window.MapX={},FT=3.28084,SNAP=9;
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.textContent=h;return e}
function md(a,b){var k=Math.cos(a[0]*Math.PI/180);return Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*111320*k)}
function who(){try{var w=localStorage.getItem("hbnf_who");if(!w){w="d"+Math.random().toString(36).slice(2,8);localStorage.setItem("hbnf_who",w)}return w}catch(e){return"anon"}}
var GEO={on:false,pos:null,acc:0,hd:null,id:null,subs:[]};
function geoStart(){if(GEO.id!==null||!navigator.geolocation)return;GEO.id=navigator.geolocation.watchPosition(function(p){try{localStorage.setItem("hbnf_geo","1")}catch(e){}GEO.on=true;GEO.pos=[p.coords.latitude,p.coords.longitude];GEO.acc=p.coords.accuracy||0;if(p.coords.heading!=null&&!isNaN(p.coords.heading)&&(p.coords.speed||0)>.5)GEO.hd=p.coords.heading;GEO.subs.forEach(function(f){f()})},function(e){if(e&&e.code===1){try{localStorage.removeItem("hbnf_geo")}catch(x){}GEO.on=false}GEO.id=null;GEO.subs.forEach(function(f){f(1)})},{enableHighAccuracy:true,maximumAge:5000,timeout:20000})}
function geoAuto(){var g=false;try{g=localStorage.getItem("hbnf_geo")==="1"}catch(e){}if(g){geoStart();return}
 if(navigator.permissions&&navigator.permissions.query){try{navigator.permissions.query({name:"geolocation"}).then(function(r){if(r.state==="granted")geoStart()})}catch(e){}}}
X.attach=function(map,host,o){var me=null,ring=null,btn=el("button","mx-loc","");btn.type="button";btn.setAttribute("aria-label","My location");btn.innerHTML="<svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\"><circle cx=\"12\" cy=\"12\" r=\"7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.6\" fill=\"currentColor\"/><path d=\"M12 1v5M12 18v5M1 12h5M18 12h5\" stroke=\"currentColor\" stroke-width=\"2\"/></svg>";host.appendChild(btn);
 var grp=L.layerGroup().addTo(map),sg=L.layerGroup().addTo(map),first=true,busy=false;
 function icon(){var h=GEO.hd==null?"":"<i style=\"transform:rotate("+GEO.hd+"deg)\"></i>";return L.divIcon({className:"mx-me",html:"<b></b>"+h+"<span></span>",iconSize:[34,34],iconAnchor:[17,17]})}
 function draw(err){if(err===1){btn.classList.remove("on");return}if(!GEO.pos)return;btn.classList.add("on");var ll=L.latLng(GEO.pos[0],GEO.pos[1]);
  if(!me){me=L.marker(ll,{icon:icon(),interactive:false,keyboard:false,zIndexOffset:2000}).addTo(grp);ring=L.circle(ll,{radius:GEO.acc,color:"#5fd4c4",weight:1,opacity:.7,fillColor:"#5fd4c4",fillOpacity:.12,interactive:false}).addTo(grp)}
  else{me.setLatLng(ll);ring.setLatLng(ll);ring.setRadius(Math.max(GEO.acc,3))}
  me.setIcon(icon());if(busy){busy=false;map.setView(ll,Math.max(map.getZoom(),18),{animate:true})}}
 GEO.subs.push(draw);
 btn.onclick=function(){if(GEO.pos){map.setView(L.latLng(GEO.pos[0],GEO.pos[1]),Math.max(map.getZoom(),18),{animate:true});return}busy=true;geoStart()};
 if(GEO.pos)draw();else geoAuto();
 /* suggestions dots */
 function dots(){var x=new XMLHttpRequest();x.open("GET",SB+"?select=kind,lat,lon,status&status=eq.new&limit=300",true);x.setRequestHeader("apikey",KEY);x.timeout=12000;x.onload=function(){try{var d=JSON.parse(x.responseText);sg.clearLayers();d.forEach(function(s){L.circleMarker([s.lat,s.lon],{radius:4,color:"#1d1812",weight:1,fillColor:"#e9a8d4",fillOpacity:.95,interactive:false}).addTo(sg)})}catch(e){}};x.send()}
 dots();
 /* long press */
 var cv=map.getContainer(),tm=null,sx=0,sy=0,menu=null,mode=null;
 function holes(){return o.holes()||[]}
 function near(ll,px){var best=null,bd=1e9,pt=map.latLngToContainerPoint(ll);holes().forEach(function(h){[["pad",h.p],["basket",h.b]].forEach(function(a){var q=map.latLngToContainerPoint(L.latLng(a[1][0],a[1][1])),d=Math.hypot(q.x-pt.x,q.y-pt.y);if(d<bd&&d<=px){bd=d;best={type:a[0],n:h.n,pt:a[1]}}})});return best}
 function snap(ll,type){var best=null,bd=SNAP;holes().forEach(function(h){var c=type==="pad"?h.p:h.b,m=md([ll.lat,ll.lng],c);if(m<bd){bd=m;best={n:h.n,pt:c}}});return best}
 function close(){if(menu){menu.parentNode&&menu.parentNode.removeChild(menu);menu=null}}
 function toast(t){var b=el("div","mx-toast",t);host.appendChild(b);setTimeout(function(){b.parentNode&&b.parentNode.removeChild(b)},2200)}
 function send(rec,done){var c=o.ctx?o.ctx():{};rec.hole=rec.hole!=null?String(rec.hole):null;rec.layout=c.layout||null;rec.src=c.event||null;rec.who=who();var x=new XMLHttpRequest();x.open("POST",SB,true);x.setRequestHeader("apikey",KEY);x.setRequestHeader("Content-Type","application/json");x.setRequestHeader("Prefer","return=minimal");x.onload=function(){if(x.status<300){toast("Sent");dots()}else toast("Not sent");done&&done()};x.onerror=function(){toast("Not sent");done&&done()};x.send(JSON.stringify(rec))}
 var tmp=null;
 function mark(ll,col,from){clearTmp();tmp=L.layerGroup().addTo(map);if(from)L.polyline([from,ll],{color:"#f4e9d6",weight:3,dashArray:"6 6",interactive:false}).addTo(tmp);if(from)L.circleMarker(from,{radius:8,color:"#f4e9d6",weight:2,fillColor:"#ffd400",fillOpacity:.9,interactive:false}).addTo(tmp);L.circleMarker(ll,{radius:8,color:"#f4e9d6",weight:2,fillColor:col||"#e9a8d4",fillOpacity:.9,interactive:false}).addTo(tmp)}
 function clearTmp(){if(tmp){map.removeLayer(tmp);tmp=null}}
 function panel(ll,title,btns){close();menu=el("div","mx-menu");menu.appendChild(el("div","mx-t",title));btns.forEach(function(b){var e=el("button","mx-b"+(b.c?" "+b.c:""),b.t);e.type="button";e.onclick=function(ev){ev.stopPropagation();b.f()};menu.appendChild(e)});
  var cx=el("button","mx-b mx-x","Cancel");cx.type="button";cx.onclick=function(){close();clearTmp();mode=null};menu.appendChild(cx);host.appendChild(menu);
  var p=map.latLngToContainerPoint(ll),w=host.clientWidth,h=host.clientHeight,mw=menu.offsetWidth,mh=menu.offsetHeight,l=Math.max(6,Math.min(w-mw-6,p.x-mw/2)),t=p.y+16;if(t+mh>h-6)t=Math.max(6,p.y-mh-16);menu.style.left=l+"px";menu.style.top=t+"px"}
 function pickSecond(a,ll){/* a: {kind,origin:{type,pt,n}} choose the other end by tap */
  close();mode="pick";mark(L.latLng(a.origin.pt[0],a.origin.pt[1]),"#ffd400");var bn=el("div","mx-pick",a.kind==="throw_from"?"Tap where the throw starts":"Tap where the throw lands");var c=el("button","mx-b mx-x","Cancel");c.type="button";bn.appendChild(c);host.appendChild(bn);
  function done(){bn.parentNode&&bn.parentNode.removeChild(bn);cv.removeEventListener("click",on,true);mode=null}c.onclick=function(e){e.stopPropagation();done();clearTmp()};
  function on(e){if(e.preventDefault)e.preventDefault();e.stopPropagation&&e.stopPropagation();var r=cv.getBoundingClientRect(),ev=e.changedTouches?e.changedTouches[0]:e,lg=map.containerPointToLatLng(L.point(ev.clientX-r.left,ev.clientY-r.top));var s=snap(lg,a.kind==="throw_from"?"pad":"basket"),pt=s?L.latLng(s.pt[0],s.pt[1]):lg;done();mark(pt,s?"#ffd400":"#e9a8d4",L.latLng(a.origin.pt[0],a.origin.pt[1]));var d=Math.round(md(a.origin.pt,[pt.lat,pt.lng])*FT);
   panel(pt,(a.kind==="throw_from"?"Throw from here":"Throw to here")+(s?" (hole "+s.n+" "+(a.kind==="throw_from"?"pad":"basket")+")":"")+"\n"+d+" ft",(function(){function go(p,sn){return function(){close();clearTmp();var dd=Math.round(md(a.origin.pt,[p.lat,p.lng])*FT);send({kind:a.kind,lat:a.origin.pt[0],lon:a.origin.pt[1],lat2:p.lat,lon2:p.lng,dist_ft:dd,hole:a.origin.n,ref_id:a.origin.type+":"+(a.origin.n||"")+(sn?">"+sn.n:"")})}}
    var b=[{t:s?"Confirm (snapped)":"Confirm",c:"go",f:go(pt,s)}];if(s){var dx=Math.round(md(a.origin.pt,[lg.lat,lg.lng])*FT);b.push({t:"Use exact spot ("+dx+" ft)",f:function(){go(lg,null)()}})}return b})())}
  setTimeout(function(){cv.addEventListener("click",on,true)},60)}
 function onTarget(t,ll){mark(L.latLng(t.pt[0],t.pt[1]),"#ffd400");
  if(t.type==="basket")panel(ll,"Basket "+t.n,[{t:"Throw from...",f:function(){pickSecond({kind:"throw_from",origin:t},ll)}},{t:"Basket is here",f:function(){close();clearTmp();send({kind:"basket",lat:ll.lat,lon:ll.lng,hole:t.n,ref_id:"basket:"+t.n,note:"confirm position"})}},{t:"Wrong spot",f:function(){close();clearTmp();send({kind:"move",lat:t.pt[0],lon:t.pt[1],hole:t.n,ref_id:"basket:"+t.n,note:"wrong"})}}]);
  else panel(ll,"Pad "+t.n,[{t:"Throw to...",f:function(){pickSecond({kind:"throw_to",origin:t},ll)}},{t:"Pad is here",f:function(){close();clearTmp();send({kind:"pad",lat:ll.lat,lon:ll.lng,hole:t.n,ref_id:"pad:"+t.n,note:"confirm position"})}},{t:"Wrong spot",f:function(){close();clearTmp();send({kind:"move",lat:t.pt[0],lon:t.pt[1],hole:t.n,ref_id:"pad:"+t.n,note:"wrong"})}}])}
 function onEmpty(ll){mark(ll);
  function typ(k,label){return{t:label,f:function(){var s1=snap(ll,k==="basket"?"basket":"pad");
   if(k==="basket")panel(ll,"Basket here",[{t:"Add basket",c:"go",f:function(){close();clearTmp();send({kind:"basket",lat:ll.lat,lon:ll.lng})}},{t:"Throw from...",f:function(){pickSecond({kind:"throw_from",origin:{type:"basket",pt:[ll.lat,ll.lng],n:null}},ll)}}]);
   else panel(ll,"Pad here",[{t:"Add pad",c:"go",f:function(){close();clearTmp();send({kind:"pad",lat:ll.lat,lon:ll.lng})}},{t:"Throw to...",f:function(){pickSecond({kind:"throw_to",origin:{type:"pad",pt:[ll.lat,ll.lng],n:null}},ll)}}])}}}
  panel(ll,"Add here",[typ("basket","Basket"),typ("pad","Pad"),{t:"Other",f:function(){panel(ll,"Other",[["OB","OB"],["Mando","Mando"],["Hazard","Hazard"],["Note","Note"]].map(function(a){return{t:a[1],f:function(){close();clearTmp();send({kind:"other",lat:ll.lat,lon:ll.lng,note:a[0]})}}}))}}])}
 function fire(x,y){var r=cv.getBoundingClientRect(),pt=L.point(x-r.left,y-r.top),ll=map.containerPointToLatLng(pt),t=near(ll,26);if(navigator.vibrate)try{navigator.vibrate(15)}catch(e){}if(t)onTarget(t,ll);else onEmpty(ll)}
 function dn(x,y,e){if(mode||(e.target&&e.target.closest&&e.target.closest(".mx-menu,.mx-loc,.hmp-ex,.leaflet-control,.hmp-ch")))return;sx=x;sy=y;clearTimeout(tm);tm=setTimeout(function(){tm=null;fire(sx,sy)},520)}
 function mv(x,y){if(tm&&Math.hypot(x-sx,y-sy)>9){clearTimeout(tm);tm=null}}
 function up(){clearTimeout(tm);tm=null}
 cv.addEventListener("touchstart",function(e){if(e.touches.length!==1){up();return}dn(e.touches[0].clientX,e.touches[0].clientY,e)},{passive:true});
 cv.addEventListener("touchmove",function(e){if(e.touches.length!==1){up();return}mv(e.touches[0].clientX,e.touches[0].clientY)},{passive:true});
 cv.addEventListener("touchend",up,{passive:true});cv.addEventListener("touchcancel",up,{passive:true});
 cv.addEventListener("mousedown",function(e){dn(e.clientX,e.clientY,e)});cv.addEventListener("mousemove",function(e){mv(e.clientX,e.clientY)});cv.addEventListener("mouseup",up);
 cv.addEventListener("contextmenu",function(e){e.preventDefault()});
 map.on("movestart",function(){if(tm){clearTimeout(tm);tm=null}});
 return{redraw:draw,dots:dots}};
})();
