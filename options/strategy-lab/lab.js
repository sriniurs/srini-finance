'use strict';
const $=id=>document.getElementById(id);
const key='srini-finance-strategy-lab-v1';
const clone=x=>JSON.parse(JSON.stringify(x));
const seed=(n=2)=>({spot:25000,lot:65,iv:12,days:30,scenario:25000,template:'',legs:Array.from({length:n},()=>({type:'C',side:1,qty:1,strike:25000,entry:0,expiry:30}))});
const number=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const valid=s=>s&&number(s.spot,1,1e7)&&number(s.lot,1,1e5)&&Number.isInteger(s.lot)&&number(s.iv,.1,500)&&number(s.scenario,0,1e7)&&number(s.days,0,365)&&Array.isArray(s.legs)&&[1,2,3,4].includes(s.legs.length)&&s.legs.every(l=>l&&['C','P','S'].includes(l.type)&&[1,-1].includes(l.side)&&number(l.qty,1,1e4)&&Number.isInteger(l.qty)&&number(l.strike,0,1e7)&&number(l.entry,0,1e7)&&number(l.expiry,1,365)&&Number.isInteger(l.expiry))&&s.legs.some(l=>l.type!=='S');
const presets=JSON.parse($('strategyPresets').textContent);
let db={last:null,items:[]},active=null,state=seed();
try{const raw=JSON.parse(localStorage.getItem(key)||'null');if(raw&&Array.isArray(raw.items)){db={last:raw.last,items:raw.items.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&valid(x.state))};}}catch{}
const money=n=>{const v=Math.round(n);return (v<0?'−':v>0?'+':'')+'₹'+Math.abs(v).toLocaleString('en-IN');};
const fmt=n=>Math.round(n).toLocaleString('en-IN');
const message=t=>{$('status').textContent=t;};
function persist(next){try{localStorage.setItem(key,JSON.stringify(next));db=next;return true;}catch{message('Could not save in this browser. Check whether local storage is enabled or has space.');return false;}}
function options(node,values){node.replaceChildren(...values.map(([value,label])=>new Option(label,value)));}
function syncSaved(){options($('saved'),[['','Choose a saved strategy'],...db.items.map(x=>[x.id,x.name])]);$('saved').value=active||'';$('remove').disabled=!active;}
function syncPresets(){const n=state.legs.length;const matches=presets.filter(p=>p.legs.length===n);options($('preset'),[['','Custom '+n+'-leg strategy'],...matches.map(p=>[p.id,p.label])]);$('preset').value=matches.some(p=>p.id===state.template)?state.template:'';$('legCountHint').textContent='Showing '+n+' leg '+(n===1?'input':'inputs')+' and only '+n+'-leg templates.';}
function field(label,markup){return '<label>'+label+markup+'</label>';}
function numeric(k,v,lo,hi,step){return '<input type="number" data-k="'+k+'" value="'+v+'" min="'+lo+'" max="'+hi+'" step="'+step+'" required>';}
function legRows(){
 $('legs').innerHTML=state.legs.map((l,i)=>'<fieldset class="leg" data-i="'+i+'"><legend>Leg '+(i+1)+'</legend><div class="legfields">'+
 field('Instrument','<select data-k="type">'+[['C','Call'],['P','Put'],['S','Stock']].map(([v,t])=>'<option value="'+v+'"'+(l.type===v?' selected':'')+'>'+t+'</option>').join('')+'</select>')+
 field('Side','<select data-k="side"><option value="1"'+(l.side===1?' selected':'')+'>Buy</option><option value="-1"'+(l.side===-1?' selected':'')+'>Sell</option></select>')+
 field('Quantity (lots)',numeric('qty',l.qty,1,10000,1))+
 (l.type==='S'?'':field('Strike',numeric('strike',l.strike,0,1e7,'any')))+
 field(l.type==='S'?'Entry share price':'Premium per unit',numeric('entry',l.entry,0,1e7,'any'))+
 (l.type==='S'?'':field('Days to this expiry',numeric('expiry',l.expiry,1,365,1)))+'</div></fieldset>').join('');
}
function show(){for(const k of ['spot','lot','iv','scenario'])$(k).value=state[k];$('count').value=state.legs.length;syncPresets();legRows();draw();}
function normal(x){const t=1/(1+.2316419*Math.abs(x)),p=.3989423*Math.exp(-x*x/2)*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return x>0?1-p:p;}
function option(t,s,k,d,iv){if(k===0)return t==='C'?s:0;if(s===0)return t==='P'?k:0;if(d<=0)return Math.max(0,t==='C'?s-k:k-s);const v=iv*Math.sqrt(d/365),a=Math.log(s/k)/v+v/2,c=s*normal(a)-k*normal(a-v);return Math.max(0,t==='C'?c:c-s+k);}
const first=()=>Math.min(...state.legs.filter(l=>l.type!=='S').map(l=>l.expiry));
function pnl(price,left){const elapsed=first()-left;return state.lot*state.legs.reduce((sum,l)=>sum+l.side*l.qty*((l.type==='S'?price:option(l.type,price,l.strike,l.expiry-elapsed,state.iv/100))-l.entry),0);}
let span=null,niftyQuote=null;
function draw(){
 const svg=$('payoff'),d=first();span=null;
 const quotePnl=$('quotePnl');quotePnl.hidden=true;
 $('days').max=Number.isFinite(d)?d:0;state.days=Math.min(Math.max(0,state.days),Number.isFinite(d)?d:0);$('days').value=state.days;
 $('dayValue').textContent=state.days+' of '+(Number.isFinite(d)?d:'—');
 if(!valid(state)){svg.innerHTML='';$('expiryValue').textContent=$('selectedValue').textContent='—';$('chartNote').textContent='Enter valid inputs and include at least one option leg.';return;}
 const mixed=state.legs.some(l=>l.type!=='S'&&l.expiry>d);
 $('expiryLabel').textContent=mixed?'At first expiry':'At expiry';
 $('selectedLabel').textContent=state.days+' day'+(state.days===1?'':'s')+' to '+(mixed?'first expiry':'expiry');
 $('expiryValue').textContent=money(pnl(state.scenario,0));$('selectedValue').textContent=money(pnl(state.scenario,state.days));
 $('chartNote').textContent=state.days===0?'The curves overlap at expiry; the green line is dashed.':mixed?'Yellow includes the modeled value of legs still open at first expiry.':'Tap or move across the chart to inspect the payoff at a different underlying price.';
 const strikes=state.legs.filter(l=>l.type!=='S').map(l=>l.strike);
 const refs=niftyQuote===null?[state.scenario]:[state.scenario,niftyQuote];
 const pad=Math.max(1,state.spot*.05),lo=Math.max(0,Math.min(Math.min(state.spot,...strikes)-pad,...refs)),hi=Math.max(Math.max(state.spot,...strikes)+pad,...refs);
 span={lo,hi};const points=[...new Set([...Array.from({length:121},(_,i)=>lo+(hi-lo)*i/120),...strikes,...refs])].sort((a,b)=>a-b);
 const y0=points.map(p=>pnl(p,0)),y1=points.map(p=>pnl(p,state.days));
 const top=Math.max(1,...y0,...y1),bot=Math.min(-1,...y0,...y1);
 const x=p=>64+(p-lo)/(hi-lo)*588,y=v=>18+(top-v)/(top-bot)*240;
 const yellow='#f2c14e',green='#3ccf94',dim='#aab5c6';
 const line=(x1,y1,x2,y2,stroke,extra='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" '+extra+'/>';
 const text=(x,y,t,anchor)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+dim+'" font-family="IBM Plex Mono,monospace" font-size="17">'+t+'</text>';
 const curves=(v,c,dash)=>'<polyline data-curve="'+(c===yellow?'expiry':'selected')+'" points="'+points.map((p,i)=>x(p).toFixed(1)+','+y(v[i]).toFixed(1)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+(c===yellow?'3.5':'2.8')+'" '+(dash?'stroke-dasharray="7 5"':'')+'/>';
 const sx=x(state.scenario);
 let marker='';
 if(niftyQuote!==null){
  const qx=x(niftyQuote),value=pnl(niftyQuote,state.days),qy=y(value),tone=Math.round(value)<0?'#ff9189':Math.round(value)>0?green:'#e9edf3';
  const price=niftyQuote.toLocaleString('en-IN',{maximumFractionDigits:2}),label='Nifty 50 '+price+' · '+money(value);
  const size=16,bw=Math.min(480,label.length*10+24),bx=Math.max(65,Math.min(651-bw,qx>358?qx-bw-9:qx+9)),by=qy<55?Math.min(224,qy+13):Math.max(19,qy-36);
  marker=line(qx,18,qx,258,'#e9edf3','stroke-width="1.7" stroke-dasharray="1 5" stroke-linecap="round" data-marker="nifty-50"')+
   '<circle cx="'+qx+'" cy="'+qy+'" r="4.5" fill="'+tone+'" stroke="#0f1b2d" stroke-width="1.6"/>'+
   '<rect x="'+bx+'" y="'+by+'" width="'+bw+'" height="27" rx="5" fill="#0b1320" stroke="#8b9bb3"/>'+
   '<text x="'+(bx+9)+'" y="'+(by+18)+'" fill="'+tone+'" font-family="IBM Plex Mono,monospace" font-size="'+size+'">'+label+'</text>';
  const summary='Nifty 50 '+price+' · '+money(value)+' modeled P/L at '+state.days+' day'+(state.days===1?'':'s')+' to '+(mixed?'first expiry':'expiry');
  if(quotePnl.textContent!==summary)quotePnl.textContent=summary;
  quotePnl.hidden=false;
 }
 svg.innerHTML=[0,.25,.5,.75,1].map(i=>line(64,18+240*i,652,18+240*i,'#35455a')).join('')+line(64,y(0),652,y(0),'#8495ac','stroke-dasharray="5 4"')+
 line(sx,18,sx,258,'#b6c6d9','stroke-dasharray="3 4"')+curves(y0,yellow,false)+curves(y1,green,state.days===0)+
 [0,state.days].map((d,i)=>'<circle cx="'+sx+'" cy="'+y(pnl(state.scenario,d))+'" r="'+(i?3:5)+'" fill="'+(i?green:yellow)+'"/>').join('')+
 text(64,287,fmt(lo),'start')+text(358,287,fmt((lo+hi)/2),'middle')+text(652,287,fmt(hi),'end')+text(57,24,money(top),'end')+text(57,260,money(bot),'end')+marker;
}
$('legs').addEventListener('input',e=>{const el=e.target,k=el.dataset.k;if(!k)return;const l=state.legs[+el.closest('fieldset').dataset.i];l[k]=k==='type'?el.value:k==='side'?+el.value:el.valueAsNumber;if(k==='type'){if(l.type==='S')l.entry=state.spot;legRows();}draw();});
for(const k of ['spot','lot','iv','scenario'])$(k).addEventListener('input',()=>{state[k]=$(k).valueAsNumber;draw();});
$('days').addEventListener('input',()=>{state.days=+$('days').value;draw();});
$('niftyQuote').addEventListener('input',()=>{const value=$('niftyQuote').valueAsNumber;niftyQuote=number(value,1,1e7)?value:null;draw();});
$('count').addEventListener('change',()=>{const n=+$('count').value;state.legs=Array.from({length:n},(_,i)=>state.legs[i]||seed(n).legs[i]);state.template='';syncPresets();legRows();draw();});
$('preset').addEventListener('change',()=>{const p=presets.find(x=>x.id===$('preset').value&&x.legs.length===state.legs.length);if(p){state={...clone(p),template:p.id};if(!active&&!$('name').value)$('name').value=p.label;show();}else{state.template='';syncPresets();}});
$('payoff').addEventListener('pointerdown',pick);$('payoff').addEventListener('pointermove',e=>{if(e.pointerType==='mouse')pick(e);});
function pick(e){if(!span)return;const b=$('payoff').getBoundingClientRect(),x=(e.clientX-b.left)/b.width*680,t=Math.max(0,Math.min(1,(x-64)/588));state.scenario=Math.round(span.lo+(span.hi-span.lo)*t);$('scenario').value=state.scenario;draw();}
function open(item){active=item.id;state=clone(item.state);$('name').value=item.name;show();syncSaved();}
$('saved').addEventListener('change',()=>{const x=db.items.find(i=>i.id===$('saved').value);if(x){open(x);persist({...db,last:x.id});message('Opened '+x.name+'.');}else{active=null;syncSaved();}});
$('builder').addEventListener('submit',e=>{e.preventDefault();if(!valid(state)){message('Check the inputs and include at least one option leg.');return;}const name=$('name').value.trim();if(!name){message('Enter a strategy name before saving.');$('name').focus();return;}const prior=db.items.find(x=>x.id===active);const id=prior&&prior.name===name?prior.id:crypto.randomUUID();const item={id,name,state:clone(state)};if(persist({last:id,items:[item,...db.items.filter(x=>x.id!==id)]})){active=id;syncSaved();message('Saved '+name+' to this browser.');}});
$('reset').addEventListener('click',()=>{active=null;state=seed();$('name').value='';show();syncSaved();message('Editor reset. Your saved strategies are still available.');});
$('remove').addEventListener('click',()=>{const item=db.items.find(x=>x.id===active);if(!item||!confirm('Delete saved strategy “'+item.name+'” from this browser?'))return;const items=db.items.filter(x=>x.id!==active);if(persist({items,last:db.last===active?(items[0]?.id||null):db.last})){active=null;syncSaved();message('Removed '+item.name+' from saved strategies. The editor is unchanged.');}});
const recent=db.items.find(x=>x.id===db.last)||db.items[0];
if(recent){open(recent);message('Restored '+recent.name+' from this browser.');}else{show();syncSaved();}
