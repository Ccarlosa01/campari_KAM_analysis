'use strict';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 n=(v,d=0)=>Number(v||0).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}), money=v=>v==null||v===''?'—':'$'+n(v,2), pct=v=>v==null?'—':(v>=0?'+':'')+n(v*100,1)+'%',
 cfg=window.PORTFOLIO_CONFIG||{}, pages=[['Dashboard','▦'],['Portfolio','◈'],['Accounts','◎'],['Market Comparison','↗'],['Market Intelligence','◉'],['Pricing & Deals','＄'],['Data Management','⇧'],['Settings','⚙']];
const state={page:'Dashboard',scope:'TERRITORY',filter:'CURRENT',data:null,mode:'',query:'',category:'',brand:'',pageNo:0,accountId:'',account:null,market:null,opMode:'account',opSku:'',productResults:null,marketZip:'',marketResult:null,marketRank:'fytd',marketMapPeriod:'fytd',marketInitialized:false,opRadius:0,cmpPrimary:'',cmpRadius:0,cmpResult:null,cmpPeers:['','',''],cmpPeriod:'fytd',cmpRows:'all',cmpSort:'metro',cmpCenterQuery:'',cmpPeerQuery:'',marketRadius:0,marketCenter:'',mapData:null,mapSku:'',mapTarget:'',upload:null,uploadMeta:{dataset:'TERRITORY',coverage_label:'',report_date:'',approve_coverage_change:false,approve_same_date_revision:false},preview:null,busy:false};
let toastTimer;
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),6500);}
function error(e){toast(e?.message||String(e));}
function selectOpts(values,selected,empty){return (empty?'<option value="">'+esc(empty)+'</option>':'')+values.map(v=>'<option value="'+esc(v)+'" '+(v===selected?'selected':'')+'>'+esc(v)+'</option>').join('');}
function heading(name,sub,extra=''){return '<div class="heading"><div><p class="eyebrow">'+esc(state.scope==='TERRITORY'?'Territory management':'Metro market')+'</p><h1>'+esc(name)+'</h1><p class="muted">'+esc(sub)+'</p></div>'+extra+'</div>';}
function pill(text,cls=''){return '<span class="pill '+cls+'">'+esc(text)+'</span>';}
function status(){return state.mode==='demo'?pill('DEMO · Fictional data','warn'):pill('DIRECT · No login','warn');}
function isPriced(p){return p.price_status==='PRICED';}
function allowed(p,f=state.filter){return f==='FULL'||f==='CURRENT'&&isPriced(p)||f==='CORE'&&p.core_status==='YES'||f==='PRIORITY'&&p.priority_status==='YES';}
function mkey(){return state.scope==='TERRITORY'?'territory':'market';}
function growth(a,b){return b>0?a/b-1:null;}
function change(v,label){return '<span class="'+(v==null?'neutral':v>=0?'up':'down')+'">'+esc(v==null?'—':pct(v))+'</span> <span class="caption">'+esc(label)+'</span>';}
function gap(v,isMtd=false){if(v==null||!Number.isFinite(Number(v)))return '—';const val=Math.abs(v)<0.0005?0:v;return '<span class="'+(val===0?'neutral':(isMtd?val<0:val>0)?'up':'down')+'">'+(val>0?'+':'')+esc(n(val,2))+'</span>'; }
function card(label,value,foot){return '<div class="card"><div class="label">'+esc(label)+'</div><div class="value">'+esc(value)+'</div><div class="caption">'+foot+'</div></div>';}
function table(headers,rows,empty='No records match your filters.',rowHighlights=null){return '<div class="table-card"><div class="table-scroll"><table><thead><tr>'+headers.map(x=>'<th '+(Array.isArray(x)&&x[1]?'class="num"':'')+'>'+esc(Array.isArray(x)?x[0]:x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr'+(rowHighlights?.[i]?' style="background-color:#fcecec"':'')+'>'+r.map((c,i)=>'<td '+(Array.isArray(headers[i])&&headers[i][1]?'class="num"':'')+'>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(!rows.length?'<div class="empty">'+esc(empty)+'</div>':'')+'</div></div>';}
function pageTable(headers,records,rowFn,highlightFn=null){const per=25,idx=Math.min(state.pageNo,Math.max(0,Math.ceil(records.length/per)-1));state.pageNo=idx;const visible=records.slice(idx*per,(idx+1)*per);return table(headers,visible.map(rowFn),undefined,highlightFn?visible.map(highlightFn):null)+'<div class="pagination"><span>'+n(records.length)+' records · Page '+(idx+1)+' of '+Math.max(1,Math.ceil(records.length/per))+'</span><div><button class="secondary" data-action="prev" '+(!idx?'disabled':'')+'>Previous</button> <button class="secondary" data-action="next" '+((idx+1)*per>=records.length?'disabled':'')+'>Next</button></div></div>';}
function skuBtn(p){return '<button class="link-button" data-sku="'+esc(p.sku)+'">'+esc(p.brand||'Unclassified')+' '+esc(p.product_description)+'</button><span class="subline">'+esc(p.sku)+' · '+esc(p.size_ml?p.size_ml+' mL':'Size unknown')+'</span>';}
function sumMetric(list){return list.reduce((a,m)=>{for(const k in a)a[k]+=Number(m[k]||0);return a;},{fytd:0,ly:0,mtd:0,fullMonthLY:0,pods:0,priorPods:0,mtdPods:0});}
function grouped(ps){const map=new Map();for(const p of ps){const k=p.brand||'Unclassified';if(!map.has(k))map.set(k,[]);map.get(k).push(p[mkey()]);}return [...map].map(([brand,ms])=>({brand,...sumMetric(ms)})).sort((a,b)=>b.fytd-a.fytd);}
function dbScope(){return state.data.datasets.find(d=>d.dataset_id===state.scope)||{};}
function dashboard(){const report=dbScope(),s=state.data.summaries[state.scope+'_'+state.filter]||{},products=state.data.products.filter(p=>allowed(p)),brands=grouped(products),max=Math.max(1,...brands.map(b=>b.fytd));return heading('Performance overview','Depletions and distribution across '+(state.scope==='TERRITORY'?'your assigned accounts':'the observed Metro market')+'.',status())
 +'<div class="notice"><strong>'+esc(report.coverage_label||'Coverage unavailable')+'</strong> · Report date: '+esc(s.report_date||'—')+' · '+esc(report.coverage_status||'')+'</div>'
 +'<div class="cards">'+card('FYTD 9L depletion',n(s.fytd_9l,2),change(s.fytd_growth,'vs. prior FYTD')+'<br>Prior FYTD: '+n(s.fytd_ly_9l,2)+'<br>9L change: '+gap(s.fytd_9l-s.fytd_ly_9l))+card('FYTD PODs',n(s.fytd_pods),change(s.pod_growth,'vs. prior FYTD'))+card('MTD 9L depletion',n(s.mtd_9l,2),'Prior full month: '+n(s.full_month_ly_9l,2)+'<br>Gap to LY: '+gap(s.full_month_ly_9l-s.mtd_9l,true))+card('MTD PODs',n(s.mtd_pods),n(s.observed_accounts)+' observed accounts')+'</div>'
 +'<div class="split"><section class="panel"><div class="panel-title"><h2>Brand performance</h2><span class="caption">FYTD 9L</span></div>'+brands.slice(0,8).map(b=>'<div class="chart-row"><button class="link-button bar-row-name" data-brand="'+esc(b.brand)+'">'+esc(b.brand)+'</button><div class="bar-bg"><div class="bar" style="width:'+Math.max(0,Math.min(100,100*b.fytd/max))+'%"></div></div><span class="row-value">'+n(b.fytd,2)+'</span></div>').join('')+(!brands.length?'<div class="empty">No products in this portfolio.</div>':'')+'</section>'
 +'<section class="panel"><h2>Portfolio and coverage</h2><div class="status-list"><div><span>Assigned accounts</span><strong>'+esc(s.assigned_accounts==null?'Not applicable':n(s.assigned_accounts))+'</strong></div><div><span>Observed accounts</span><strong>'+n(s.observed_accounts)+'</strong></div><div><span>Products in filter</span><strong>'+n(products.length)+'</strong></div><div><span>Currently priced SKUs</span><strong>'+n(state.data.products.filter(isPriced).length)+'</strong></div><div><span>Historical unpriced SKUs</span><strong>'+n(state.data.products.filter(p=>!isPriced(p)).length)+'</strong></div></div><p class="caption">POD = distinct account + SKU with positive depletion in the selected period.</p></section></div>'
 +'<section><div class="panel-title"><h2>Brand breakdown</h2><button class="secondary" data-page="Portfolio">Explore portfolio</button></div>'+table(['Brand',['FYTD 9L',1],['Prior FYTD 9L',1],['FYTD change',1],['Growth',1],['FYTD PODs',1],['MTD 9L',1],['Prior full month',1],['MTD gap to LY',1],['MTD PODs',1]],brands.map(b=>[('<button class="link-button" data-brand="'+esc(b.brand)+'">'+esc(b.brand)+'</button>'),n(b.fytd,2),n(b.ly,2),gap(b.fytd-b.ly),change(growth(b.fytd,b.ly),''),n(b.pods),n(b.mtd,2),n(b.fullMonthLY,2),gap(b.fullMonthLY-b.mtd,true),n(b.mtdPods)]))+'</section>';}
function toolbar(ps){const cats=[...new Set(ps.map(p=>p.beverage_type||'Unclassified'))].sort(),brands=[...new Set(ps.filter(p=>!state.category||(p.beverage_type||'Unclassified')===state.category).map(p=>p.brand||'Unclassified'))].sort();return '<div class="toolbar"><input id="query" type="search" value="'+esc(state.query)+'" placeholder="Search item number, brand or product" aria-label="Search products"><select id="cat" aria-label="Beverage type">'+selectOpts(cats,state.category,'All spirit types')+'</select><select id="brand" aria-label="Brand">'+selectOpts(brands,state.brand,'All brands')+'</select></div>';}
function filtered(ps){const q=state.query.toLowerCase();return ps.filter(p=>(!state.category||(p.beverage_type||'Unclassified')===state.category)&&(!state.brand||(p.brand||'Unclassified')===state.brand)&&(!q||[p.sku,p.brand,p.product_description,p.compass_description].join(' ').toLowerCase().includes(q)));}
function portfolio(pricing=false){const ps=state.data.products.filter(p=>pricing?isPriced(p):allowed(p)),list=filtered(ps).sort((a,b)=>pricing?String(a.brand).localeCompare(String(b.brand)):b[mkey()].fytd-a[mkey()].fytd);return heading(pricing?'Pricing & deals':'Portfolio','Select a SKU to view its product information, pricing, and distribution.',status())+toolbar(ps)+'<div id="results">'+(pricing?pageTable(['Product','Spirit type',['Bottle',1],['Case',1],['Deal tiers',1],'Pricing date'],list,p=>[skuBtn(p),esc(p.beverage_type),money(p.pricing?.base_bottle_price),money(p.pricing?.base_case_price),n(p.deals.length),esc(p.pricing?.pricing_date||'—')]):pageTable(['Product','Spirit type','Pricing status',['FYTD 9L',1],['FYTD change',1],['FYTD PODs',1],['MTD 9L',1],['MTD gap to LY',1],['MTD PODs',1]],list,p=>{const m=p[mkey()];return [skuBtn(p),esc(p.beverage_type||'Unclassified'),pill(isPriced(p)?'Priced':'Unpriced',isPriced(p)?'good':'warn'),n(m.fytd,2),gap(m.fytd-m.ly),n(m.pods),n(m.mtd,2),gap(m.fullMonthLY-m.mtd,true),n(m.mtdPods)];}))+'</div>';}
function accountMetric(a){return a[state.filter==='CURRENT'?'current':state.filter==='CORE'?'core':state.filter==='PRIORITY'?'priority':'metrics'];}
function accountList(){const q=state.query.toLowerCase(),as=state.data.accounts.filter(a=>[a.account_name,a.account_id,a.zip_code,a.city].join(' ').toLowerCase().includes(q)).sort((a,b)=>accountMetric(b).fytd-accountMetric(a).fytd);return heading('My accounts','Independent assigned-account roster, including accounts without observed purchases.',status())+'<div class="notice">Account metrics always use territory data and the selected portfolio. An unobserved account is not assumed to have zero purchases.</div><div class="toolbar"><input type="search" id="query" value="'+esc(state.query)+'" placeholder="Search account name, number, ZIP" aria-label="Search accounts"></div><div id="results">'+pageTable(['Account','Location','Report coverage',['FYTD 9L',1],['FYTD change',1],['FYTD PODs',1],['MTD 9L',1],['MTD gap to LY',1]],as,a=>{const m=accountMetric(a);return ['<button class="link-button" data-account="'+esc(a.account_id)+'">'+esc(a.account_name)+'</button><span class="subline">'+esc(a.account_id)+'</span>',esc([a.city,a.state,a.zip_code].filter(Boolean).join(' ')),pill(a.observed?'Observed':'Not observed',a.observed?'good':'warn'),a.observed?n(m.fytd,2):'—',a.observed?gap(m.fytd-m.ly):'—',a.observed?n(m.pods):'—',a.observed?n(m.mtd,2):'—',a.observed?gap(m.fullMonthLY-m.mtd,true):'—'];})+'</div>';}
function detailProduct(p){const t=p.territory,m=p.market;$('detailTitle').textContent=[p.brand,p.product_description].filter(Boolean).join(' ');$('detailBody').innerHTML='<div class="detail-row"><span class="caption">SG SKU</span><strong>'+esc(p.sku)+'</strong></div><div class="detail-row"><span class="caption">Category</span><strong>'+esc(p.category||'Unassigned')+'</strong></div><div class="detail-row"><span class="caption">Size / case</span><strong>'+esc(p.size_ml||'—')+' mL / '+esc(p.bpc||'—')+'</strong></div><h2>Depletions and PODs</h2><div class="details-grid"><div><span class="caption">Territory FYTD 9L</span><strong>'+n(t.fytd,2)+'</strong>'+n(t.pods)+' PODs<br>9L change: '+gap(t.fytd-t.ly)+'</div><div><span class="caption">Metro FYTD 9L</span><strong>'+n(m.fytd,2)+'</strong>'+n(m.pods)+' PODs<br>9L change: '+gap(m.fytd-m.ly)+'</div><div><span class="caption">Territory MTD 9L</span><strong>'+n(t.mtd,2)+'</strong>'+n(t.mtdPods)+' PODs<br>Gap to LY: '+gap(t.fullMonthLY-t.mtd,true)+'</div><div><span class="caption">Metro MTD 9L</span><strong>'+n(m.mtd,2)+'</strong>'+n(m.mtdPods)+' PODs<br>Gap to LY: '+gap(m.fullMonthLY-m.mtd,true)+'</div></div><h2>Current price book</h2>'+(p.pricing?'<div class="details-grid"><div><span class="caption">Bottle price</span><strong>'+money(p.pricing.base_bottle_price)+'</strong></div><div><span class="caption">Case price</span><strong>'+money(p.pricing.base_case_price)+'</strong></div></div><p class="caption">Price book: '+esc(p.pricing.pricing_date)+'</p>'+table(['Buy','Discount','Bottle price','Case price'],p.deals.map(d=>[esc(d.quantity+' '+d.unit),money(d.discount_amount),money(d.deal_bottle_price),money(d.deal_case_price)]),'No published quantity tiers'):'<div class="notice">Not currently priced. Historical performance remains available.</div>')+'<h2>Portfolio classification</h2><div class="form-grid"><div class="field"><label for="core">Core</label><select id="core">'+selectOpts(['UNASSIGNED','YES','NO'],p.core_status)+'</select></div><div class="field"><label for="priority">Priority</label><select id="priority">'+selectOpts(['UNASSIGNED','YES','NO'],p.priority_status)+'</select></div><div class="field wide"><label for="lifecycle">Lifecycle</label><select id="lifecycle">'+selectOpts(['UNASSIGNED','ACTIVE','SEASONAL','LIMITED','DISCONTINUED','ACCOUNT_SPECIFIC'],p.product_status)+'</select></div></div><div class="button-row"><button class="primary" data-classify="'+esc(p.sku)+'">Save classification</button></div>';$('detail').showModal();}
async function detailAccount(id){const info=await call('account',{account_id:id});const a=info.account,pm=new Map(state.data.products.map(p=>[String(p.sku),p]));$('detailTitle').textContent=a.account_name;const rows=info.rows.filter(r=>pm.has(String(r.sku))&&allowed(pm.get(String(r.sku)))).sort((a,b)=>b.fytd_9l-a.fytd_9l);$('detailBody').innerHTML='<p class="muted">'+esc([a.street,a.city,a.state,a.zip_code].filter(Boolean).join(' · '))+'</p><div class="button-row"><button class="primary" data-compare="'+esc(id)+'">Compare nearby accounts</button></div><h2>Account SKU depletions</h2>'+(!info.observed?'<div class="notice">This account is not observed in the current report. Missing PODs cannot be confirmed.</div>':'')+table(['Product','FYTD 9L','FYTD change','MTD 9L','MTD gap to LY','FYTD POD'],rows.map(r=>[skuBtn(pm.get(String(r.sku))),n(r.fytd_9l,2),gap(r.fytd_ly_9l==null?null:r.fytd_9l-r.fytd_ly_9l),n(r.mtd_9l,2),gap(r.full_month_ly_9l==null?null:r.full_month_ly_9l-r.mtd_9l,true),pill(r.fytd_9l>0?'Captured':'Not captured',r.fytd_9l>0?'good':'warn')]),'No observed SKU records for this filter.');$('detail').showModal();}
function findProduct(sku){return state.data.products.find(p=>String(p.sku)===String(sku));}
function localPercent(v){return v==null?'—':n(v*100,1)+'%';}
function radiusSelect3(id,value){return '<select id="'+id+'" aria-label="Search radius">'+[[0,'Same ZIP'],[1,'1 mile'],[2,'2 miles'],[5,'5 miles'],[10,'10 miles']].map(([v,l])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+l+'</option>').join('')+'</select>';}
function areaLabel3(m){return m?.radius?m.radius+' mile radius':'Same ZIP '+esc(m?.zip||'');}
function geoNote3(){const g=state.data.geocoding;return g?'<p class="caption">Address coordinates: '+n(g.mapped)+' / '+n(g.total)+' mapped · '+n(g.pending)+' pending. Radius excludes unmapped accounts; distance is straight-line, not driving distance.</p>':'';}
function omitted3(m){return m?.radius?'<p class="caption">'+n(m.unmapped_market_accounts)+' Metro accounts have no coordinates and could not be evaluated for distance. Only uploaded market coverage is represented.</p>':'';}
function marketSelection4(){
 const products=state.data.products.filter(p=>allowed(p)),wanted=new Set(filtered(products).map(p=>String(p.sku)));
 const items=(state.marketResult?.items||[]).filter(o=>wanted.has(String(o.sku)));
 return {products,items,wanted:new Set(items.map(o=>String(o.sku)))};
}
function marketScopeLabel4(){const parts=[];if(state.category)parts.push(state.category);if(state.brand)parts.push(state.brand);if(state.query.trim())parts.push('Search: '+state.query.trim());return parts.length?parts.join(' · '):'Supplier overview';}
function marketMapData4(m,wanted,period){
 if(!m||!Array.isArray(m.map_accounts))return null;
 const pins=[];let carriers=0,unplotted=0,fytdCarriers=0,mtdCarriers=0,matchedFYTD=0,matchedMTD=0,fytdPods=0,mtdPods=0;
 for(const a of m.map_accounts){
  // Account/SKU is unique in Compass normalized data; merge defensively.
  const rows=new Map();for(const [sku,f,m] of a.rows){if(!wanted.has(String(sku)))continue;const r=rows.get(String(sku))||[0,0];r[0]+=Number(f);r[1]+=Number(m);rows.set(String(sku),r);}
  let fytd=0,mtd=0,pods=0,mpods=0;for(const [f,v] of rows.values()){fytd+=f;mtd+=v;pods+=Number(f>0);mpods+=Number(v>0);}
  matchedFYTD+=fytd;matchedMTD+=mtd;fytdPods+=pods;mtdPods+=mpods;fytdCarriers+=Number(pods>0);mtdCarriers+=Number(mpods>0);
  // Carrying account = at least one matching SKU with positive volume for the displayed period.
  if(!(period==='mtd'?mpods:pods))continue;carriers++;
  if(a.lat==null||a.lon==null||!Number.isFinite(Number(a.lat))||!Number.isFinite(Number(a.lon))){unplotted++;continue;}
  pins.push({id:a.id,name:a.name,address:a.address,lat:Number(a.lat),lon:Number(a.lon),assigned:a.assigned,distance:a.distance,fytd,mtd,fytdPods:pods,mtdPods:mpods});
 }
 return {zip:m.zip,radius:m.radius,center:m.center,center_name:m.center_name,unmapped_market_accounts:m.unmapped_market_accounts,pins,carriers,unplotted,fytdCarriers,mtdCarriers,matchedFYTD,matchedMTD,fytdPods,mtdPods,period,marketAggregate:true,matchingSkus:wanted.size};
}
function marketMapPanel4(m,selected,md){
 const title=marketScopeLabel4(),period=state.marketMapPeriod;
 return '<section class="panel" style="margin-top:20px"><h2>Local distribution map — '+esc(title)+'</h2><p class="caption">'+n(selected.wanted.size)+' locally reported matching SKUs. One marker per account; volumes and PODs include matching products only.</p><div class="toolbar"><label for="marketMapPeriod">Map period</label><select id="marketMapPeriod" aria-label="Map period"><option value="fytd" '+(period==='fytd'?'selected':'')+'>FYTD 9L</option><option value="mtd" '+(period==='mtd'?'selected':'')+'>MTD 9L</option></select></div><p class="caption" id="mapSummary"></p><div id="localMap" style="height:420px;max-height:65vh;border-radius:12px;background:#e8eeeb;overflow:hidden"></div><p class="caption">● Green: Metro carrier · ● Gold: assigned carrier · ● Blue: search center / ZIP outline or radius. Marker size shows '+(period==='mtd'?'MTD':'FYTD')+' 9L. Click a marker for both periods and distinct SKU PODs. Accounts with positive matching SKU volume in the selected map period are plotted when coordinates exist. ZIP outlines are Census ZCTAs, not USPS delivery boundaries.</p></section>';
}
let localMap3=null;
// Public Census ZCTA outlines; only the selected five-digit ZIP is submitted.
// Cache each ZIP for the session, including a brief cooldown after a failure.
const zipBoundaryCache35=new Map();
function zipBoundary35(zip){
 zip=String(zip||'');if(!/^\d{5}$/.test(zip)||state.mode==='demo')return null;
 const prev=zipBoundaryCache35.get(zip);
 if(prev&&(prev.status!=='error'||Date.now()-prev.finished<60000))return prev;
 const entry={status:'loading',geo:null,finished:0};zipBoundaryCache35.set(zip,entry);
 const query=new URLSearchParams({where:"ZCTA5 = '"+zip+"'",outFields:'ZCTA5',returnGeometry:'true',outSR:'4326',maxAllowableOffset:'0.00005',f:'geojson'});
 entry.promise=(async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch('https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1/query?'+query.toString(),{signal:controller.signal,credentials:'omit'});
   if(!response.ok)throw Error('Boundary service HTTP '+response.status);
   const data=await response.json();
   if(data.error||data.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Unexpected ZIP boundary response');
   const features=data.features.filter(f=>String(f.properties?.ZCTA5)===zip&&['Polygon','MultiPolygon'].includes(f.geometry?.type)&&Array.isArray(f.geometry.coordinates)&&f.geometry.coordinates.length);
   if(!features.length){entry.status='missing';return;}
   entry.geo={type:'FeatureCollection',features};entry.status='ready';
  }catch(e){entry.status='error';}
  finally{entry.finished=Date.now();clearTimeout(timer);}
 })();
 return entry;
}
function drawMap3(){
 const el=$('localMap');if(!el)return;
 const isMarket=state.page==='Market Intelligence',d=isMarket?marketMapData4(state.marketResult,marketSelection4().wanted,state.marketMapPeriod):state.mapData,summary=$('mapSummary');
 if(!d){el.textContent=isMarket?(state.mode==='demo'?'Fictional demo data has no actual geocoded map locations.':'Install the Market 3.4 backend update and analyze the area again to enable the filter-linked map.'):'Select Show map to plot carrying accounts.';return;}
 const baseSummary=areaLabel3(d)+' · '+(d.marketAggregate?(d.period==='mtd'?'MTD':'FYTD')+' · ':'')+n(d.pins.length)+' plotted / '+n(d.carriers)+' carrying accounts · '+n(d.unplotted)+' carriers without coordinates'+(d.radius?' · '+n(d.unmapped_market_accounts)+' Metro accounts could not be evaluated':'');
 summary.textContent=baseSummary;
 if(!window.L){el.textContent='Map library could not load. The tables remain available.';return;}
 const L=window.L,entry=d.radius?null:zipBoundary35(d.zip);
 if(entry){
  if(entry.status==='loading'){
   summary.textContent=baseSummary+' · Loading Census ZIP outline…';
   // Each re-render uses a new map element. Ignore late results for removed elements.
   entry.promise.then(()=>{if($('localMap')!==el)return;if(localMap3){localMap3.remove();localMap3=null;}el.textContent='';drawMap3();});
  }else if(entry.status==='missing'){summary.textContent=baseSummary+' · No Census ZCTA outline for this ZIP.';}
  else if(entry.status==='error'){summary.textContent=baseSummary+' · ZIP outline unavailable; account results are unchanged.';}
 }
 let outline=null;
 if(entry?.status==='ready'){
  try{
   outline=L.geoJSON(entry.geo,{style:{color:'#2867a5',weight:3,opacity:.95,fillColor:'#377dd1',fillOpacity:.12,interactive:false},interactive:false});
   if(!outline.getBounds().isValid())throw Error('Invalid boundary bounds');
   summary.textContent=baseSummary+' · Census ZCTA outline';
  }catch(e){outline=null;summary.textContent=baseSummary+' · ZIP outline unavailable; account results are unchanged.';}
 }
 if(!d.center&&!d.pins.length&&!outline){
  el.textContent=entry?.status==='loading'?'Loading ZIP outline…':d.marketAggregate&&!d.carriers?'No carrying accounts match these filters in the selected map period.':'No mapped locations. Run address geocoding in Apps Script.';return;
 }
 const initial=d.center||d.pins[0],center=initial?[initial.lat,initial.lon]:outline.getBounds().getCenter();
 const mp=localMap3=L.map(el,{scrollWheelZoom:false}).setView(center,13);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(mp);
 const bounds=[];
 if(outline){outline.addTo(mp);const b=outline.getBounds();bounds.push(b.getSouthWest(),b.getNorthEast());mp.attributionControl?.addAttribution('ZIP outline: <a href="https://www.census.gov/programs-surveys/geography/guidance/geo-areas/zctas.html">U.S. Census Bureau (2020 ZCTA)</a>');}
 if(d.center){
  const pos=[d.center.lat,d.center.lon];bounds.push(pos);
  L.circleMarker(pos,{radius:d.marketAggregate?20:9,color:'#245a9b',fillColor:'#377dd1',fillOpacity:d.marketAggregate ? .12 : 1,weight:3}).addTo(mp).bindPopup('<strong>Search center</strong><br>'+esc(d.center_name));
  if(d.radius){const circle=L.circle(pos,{radius:d.radius*1609.344,color:'#377dd1',weight:2,fillOpacity:.08}).addTo(mp);bounds.push(circle.getBounds().getSouthWest(),circle.getBounds().getNorthEast());}
 }
 for(const p of d.pins){
  const pos=[p.lat,p.lon];bounds.push(pos);const color=p.assigned?'#ad7928':'#327462';
  L.circleMarker(pos,{radius:Math.min(17,5+Math.sqrt(Math.max(0,d.period==='mtd'?p.mtd:p.fytd))),color:'#fff',weight:1.5,fillColor:color,fillOpacity:.9}).addTo(mp).bindPopup('<strong>'+esc(p.name)+'</strong><br>'+esc(p.address)+'<br>FYTD 9L: '+n(p.fytd,2)+'<br>MTD 9L: '+n(p.mtd,2)+(d.marketAggregate?'<br>FYTD PODs: '+n(p.fytdPods)+'<br>MTD PODs: '+n(p.mtdPods):'')+(p.distance==null?'':'<br>Distance: '+n(p.distance,2)+' mi'));
 }
 if(bounds.length===1)mp.setView(bounds[0],15);else mp.fitBounds(bounds,{padding:[25,25],maxZoom:15});
}
// Market Comparison: one Metro report snapshot and up to four distinct accounts.
function comparisonCenters5(){
 if(state.mode==='demo')return state.data.accounts.map(a=>({id:String(a.account_id),name:a.account_name,zip:a.zip_code,city:a.city,assigned:true,observed:a.observed,mapped:false}));
 return state.data.comparison_accounts||[];
}
function defaultComparison5(){
 if(state.cmpPrimary)return;
 const list=comparisonCenters5(),a=list.find(x=>x.assigned&&x.observed&&/^\d{5}$/.test(x.zip))||list.find(x=>x.assigned&&/^\d{5}$/.test(x.zip))||list.find(x=>/^\d{5}$/.test(x.zip));
 if(a)state.cmpPrimary=String(a.id);
}
function comparisonLabel5(a,peer=false){
 return [a.name,a.zip,a.id,a.assigned?'Assigned':'Metro',!a.observed?'Not observed':'',peer&&a.distance!=null?n(a.distance,2)+' mi':'',!peer&&!a.mapped?'No coordinates':''].filter(Boolean).join(' · ');
}
function comparisonOptions5(list,selected,exclude,query,placeholder,peer=false){
 const q=String(query||'').trim().toLowerCase();
 return '<option value="">'+esc(placeholder)+'</option>'+list.filter(a=>!exclude.has(a.id)&&(a.id===selected||!q||[a.id,a.name,a.zip,a.city].join(' ').toLowerCase().includes(q))).map(a=>'<option value="'+esc(a.id)+'" '+(a.id===selected?'selected':'')+'>'+esc(comparisonLabel5(a,peer))+'</option>').join('');
}
function comparisonAccounts5(m){
 if(!m)return [];
 const byId=new Map(m.accounts.map(a=>[String(a.id),a]));
 return [m.primary_id,...state.cmpPeers].map(String).filter((id,i,ids)=>id&&ids.indexOf(id)===i&&byId.has(id)).slice(0,4).map(id=>byId.get(id));
}
// Rank all positive SKU net volumes in the report universe. Equal rounded
// six-decimal volumes share a competition rank (1,1,3). Filters never rerank.
function rankComparison5(rows,period){
 const ix=period==='mtd'?2:1,items=rows.map(r=>[String(r[0]),Math.round(Number(r[ix])*1e6)/1e6]).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const ranks=new Map();let previous=null,rank=0;
 for(let i=0;i<items.length;i++){if(items[i][1]!==previous){rank=i+1;previous=items[i][1];}ranks.set(items[i][0],rank);}
 return ranks;
}
function comparisonModel5(m){
 const ps=state.data.products.filter(p=>allowed(p)),products=filtered(ps),wanted=new Set(products.map(p=>String(p.sku))),period=state.cmpPeriod,ix=period==='mtd'?2:1;
 const accounts=comparisonAccounts5(m),metroRows=m.metro_items||[],localRows=m.local_items||[];
 const metro=rankComparison5(metroRows,period),local=rankComparison5(localRows,period);
 const localVolumes=new Map(localRows.map(r=>[String(r[0]),Number(r[ix])])),localPOD=new Set(m.accounts.filter(a=>a.observed).flatMap(a=>a.rows.filter(r=>Number(r[ix])>0).map(r=>String(r[0]))));
 const stores=accounts.map(a=>({a,rank:rankComparison5(a.rows,period),vol:new Map(a.rows.map(r=>[String(r[0]),Number(r[ix])]))}));
 const summaries=accounts.map(a=>{if(!a.observed)return null;let fytd=0,mtd=0,fytdPods=0,mtdPods=0;for(const [sku,f,v] of a.rows){if(!wanted.has(String(sku)))continue;fytd+=Number(f);mtd+=Number(v);fytdPods+=Number(f>0);mtdPods+=Number(v>0);}return {fytd,mtd,fytdPods,mtdPods};});
 const rows=products.map(p=>{const sku=String(p.sku),cells=stores.map(s=>{if(!s.a.observed)return {observed:false,volume:null,rank:null};const volume=s.vol.get(sku)??0;return {observed:true,volume,rank:s.rank.get(sku)||null};});const positive=cells.some(c=>c.observed&&c.volume>0),peerPositive=cells.slice(1).some(c=>c.observed&&c.volume>0),primaryMissing=!!cells[0]?.observed&&cells[0].volume<=0,primaryGap=primaryMissing&&peerPositive;return {p,sku,cells,positive,primaryMissing,primaryGap,localRank:local.get(sku)||null,metroRank:metro.get(sku)||null,localVolume:localVolumes.get(sku)||0};})
 .filter(r=>state.cmpRows==='all'?true:state.cmpRows==='local'?r.positive||localPOD.has(r.sku):state.cmpRows==='gaps'?r.primaryGap:state.cmpRows==='missing'?r.primaryMissing:r.positive);
 const score=r=>state.cmpSort==='local'?(r.localRank??Infinity):state.cmpSort==='store'?(r.cells[0]?.rank??Infinity):(r.metroRank??Infinity);
 rows.sort((a,b)=>score(a)-score(b)||(b.localVolume-a.localVolume)||a.sku.localeCompare(b.sku));
 const gaps=products.filter(p=>{const sku=String(p.sku);return stores[0]?.a.observed&&(stores[0].vol.get(sku)??0)<=0&&stores.slice(1).some(s=>s.a.observed&&(s.vol.get(sku)??0)>0);}).length;
 return {ps,accounts,summaries,rows,gaps,period};
}
// Rank detail uses the exact snapshot already loaded by Market Comparison.
function rankBreakdown51(m,scope,sku,period){
 if(!m||!['local','metro'].includes(scope))return null;
 const rows=scope==='local'?m.local_items:m.metro_items;
 if(!Array.isArray(rows))return null;
 const primary=m.accounts.find(a=>String(a.id)===String(m.primary_id));
 const key=String(sku),total=rows.find(r=>String(r[0])===key),own=primary?.observed?primary.rows.find(r=>String(r[0])===key):null;
 const observed=!!primary?.observed;
 function values(ix){
  const including=Number(total?.[ix]??0),contribution=observed?Number(own?.[ix]??0):null;
  const excluding=contribution===null?null:including-contribution;
  return {including,contribution,excluding,share:contribution===null||including<=0?null:contribution/including};
 }
 return {scope,sku:key,primaryName:primary?.name||'Primary account',primaryId:primary?.id||m.primary_id,observed,
  rank:rankComparison5(rows,period).get(key)||null,period,fytd:values(1),mtd:values(2)};
}
function comparisonRankButton51(scope,sku,rank){
 const label=scope==='local'?'Local':'Metro';
 return '<button type="button" class="link-button" data-rank-scope="'+scope+'" data-rank-sku="'+esc(sku)+'" title="'+label+' market depletion breakdown" aria-label="'+label+' '+(rank?'rank '+n(rank):'not ranked')+' — view FYTD and MTD depletion breakdown">'+(rank?'#'+n(rank):'—')+'</button>';
}
function detailRank51(scope,sku){
 if(state.page!=='Market Comparison'||!state.cmpResult)return;
 const m=state.cmpResult,p=findProduct(sku),d=rankBreakdown51(m,scope,sku,state.cmpPeriod);if(!p||!d)return;
 const scopeLabel=scope==='local'?'Local market · '+areaLabel3(m):'Metro market · '+esc(m.market_coverage);
 const periodLabel=d.period==='mtd'?'MTD':'FYTD';
 const dialog=$('detail');
 const shareText=v=>{
  if(!d.observed)return '<span class="caption"> (primary contribution unknown)</span>';
  if(v.share===null)return '<span class="caption"> (share unavailable: non-positive total)</span>';
  const pct=(v.share*100).toLocaleString('en-US',{maximumFractionDigits:1});
  const words=v.share<0||v.share>1?'net contribution from ':'purchased by ';
  return '<span class="caption"> ('+esc(pct)+'% '+words+esc(d.primaryName)+')</span>';
 };
 const amount=v=>v===null?'Unknown':n(v,2);
 $('detailTitle').textContent=[p.brand,p.product_description].filter(Boolean).join(' ');
 $('detailBody').innerHTML='<p class="caption">'+scopeLabel+' · '+esc(p.sku)+' · '+esc(p.size_ml?p.size_ml+' mL':'Size unknown')+' · Report '+esc(m.market_report_date)+'</p>'+
  '<div class="detail-row"><span class="caption">'+periodLabel+' '+(scope==='local'?'local':'Metro')+' rank</span><strong>'+(d.rank?'#'+n(d.rank):'Not ranked')+'</strong></div>'+
  '<p class="caption">Primary account: <strong>'+esc(d.primaryName)+'</strong> · '+esc(d.primaryId)+'</p>'+
  '<h2>Including primary account</h2>'+
  '<div class="detail-row"><span>FYTD 9L depletion</span><strong>'+amount(d.fytd.including)+shareText(d.fytd)+'</strong></div>'+
  '<div class="detail-row"><span>MTD 9L depletion</span><strong>'+amount(d.mtd.including)+shareText(d.mtd)+'</strong></div>'+
  '<h2>Excluding primary account</h2>'+
  '<div class="detail-row"><span>FYTD 9L depletion</span><strong>'+amount(d.fytd.excluding)+'</strong></div>'+
  '<div class="detail-row"><span>MTD 9L depletion</span><strong>'+amount(d.mtd.excluding)+'</strong></div>'+
  (!d.observed?'<div class="notice">Primary account is not observed in the Metro report. Contribution and excluding-primary totals cannot be confirmed.</div>':'')+
  '<p class="caption">Both periods use the same Metro Compass snapshot. Percentages reflect net 9L contribution; rank includes the primary account and is not recalculated on exclusion.</p>';
 if(!dialog.open){dialog.style.width='min(560px, 95vw)';dialog.addEventListener('close',()=>{dialog.style.removeProperty('width');},{once:true});dialog.showModal();}
}
function comparisonCell5(c){
 if(!c.observed)return '<span class="muted">Unknown</span><span class="subline">Not observed</span>';
 if(c.volume>0)return '<span class="up"><strong>'+n(c.volume,2)+'</strong></span><span class="subline">Store #'+n(c.rank)+' · POD</span>';
 return '<span class="down">'+n(c.volume,2)+'</span><span class="subline">No positive POD</span>';
}

// Market Comparison 3.5.3 — scoped layout and searchable account pickers.
const cmpStyles53=`<style>
#cmp-workspace{display:grid;gap:16px;min-width:0}
#cmp-workspace .heading{margin:0 0 3px}
#cmp-workspace .cmp-panel{padding:18px 20px}
#cmp-workspace .cmp-panel-title{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;flex-wrap:wrap}
#cmp-workspace .cmp-panel-title h2{margin:0}
#cmp-workspace .cmp-area-grid{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(110px,.7fr) auto;gap:12px;align-items:end}
#cmp-workspace .cmp-peers,#cmp-workspace .cmp-filter-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:end}
#cmp-workspace .cmp-filter-grid{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr)}
#cmp-workspace .cmp-filter-secondary{grid-template-columns:minmax(0,.65fr) minmax(0,1.5fr) minmax(0,1fr);margin-top:12px}
#cmp-workspace .field{min-width:0;gap:6px}
#cmp-workspace .field input,#cmp-workspace .field select{max-width:none;width:100%;height:43px}
#cmp-workspace .cmp-area-grid .primary{height:43px}
#cmp-workspace .cmp-account-trigger{min-width:0;width:100%;height:43px;background:white;border:1px solid #d8dfdb;border-radius:8px;color:var(--text);text-align:left;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}
#cmp-workspace .cmp-account-trigger:hover{border-color:#83a198;background:#f8faf8}
#cmp-workspace .cmp-account-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cmp-workspace .cmp-account-text small{color:var(--sub);font-size:11px}
#cmp-workspace .cmp-chevron{color:var(--sub);flex:none;font-size:15px}
#cmp-workspace .cmp-context{border-top:1px solid var(--line);padding-top:12px;margin-top:14px;display:grid;gap:4px}
#cmp-workspace .cmp-context strong{color:var(--forest)}
#cmp-workspace .cmp-peers{margin-top:12px}
#cmp-workspace .cmp-rules{margin-top:12px;font-size:12px;color:var(--sub)}
#cmp-workspace .cmp-rules summary{cursor:pointer;font-weight:600;width:fit-content}
#cmp-workspace .cmp-rules p{margin-top:5px}
#cmp-workspace .cmp-clear{border:0;background:none;color:var(--forest);font-size:12px;font-weight:650;padding:4px;text-decoration:underline}
#cmp-workspace .cards{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0}
#cmp-workspace .cards .card{padding:16px 18px}
#cmp-workspace .cards .value{margin:4px 0 5px}
#cmp-workspace .cards .label{margin-bottom:5px}
#cmp-workspace .cmp-results{min-width:0}
#cmp-workspace .cmp-results>h2{margin:3px 0 10px}
#cmp-workspace .cmp-results>p{margin:0 0 10px}
#cmp-workspace .cmp-message{margin:10px 0 0;color:#86621d;font-size:12px}
#cmpPickerBox{display:grid;gap:10px}
#cmpPickerBox input{width:100%}
#cmpPickerList{display:grid;gap:5px;max-height:50vh;overflow-y:auto;padding:2px 3px 3px}
#cmpPickerList button{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;text-align:left;border:1px solid var(--line);background:white;border-radius:8px;padding:11px 12px;color:var(--text)}
#cmpPickerList button:hover,#cmpPickerList button[aria-current=true]{border-color:#83a198;background:#f2f7f3}
#cmpPickerList .cmp-choice-name{font-weight:650;display:block;overflow-wrap:anywhere}
#cmpPickerList .cmp-choice-meta{display:block;color:var(--sub);font-size:12px;margin-top:3px}
@media(max-width:1000px){#cmp-workspace .cmp-area-grid{grid-template-columns:minmax(0,1fr) minmax(120px,.55fr)}#cmp-workspace .cmp-area-grid .primary{grid-column:1/-1;justify-self:start}}
@media(max-width:700px){#cmp-workspace .cmp-panel{padding:15px}#cmp-workspace .cmp-area-grid,#cmp-workspace .cmp-peers,#cmp-workspace .cmp-filter-grid{grid-template-columns:1fr}#cmp-workspace .cmp-area-grid .primary{justify-self:stretch}#cmp-workspace .cards{grid-template-columns:1fr}#cmp-workspace .cards .card{padding:13px 15px}}
</style>`;
function cmpPickCandidates53(kind){
 if(kind==='primary')return comparisonCenters5().slice().sort((a,b)=>Number(b.assigned)-Number(a.assigned)||String(a.name).localeCompare(String(b.name)));
 const i=Number(kind);
 if(![0,1,2].includes(i)||!state.cmpResult)return [];
 return state.cmpResult.accounts.filter(a=>String(a.id)!==String(state.cmpResult.primary_id)&&!state.cmpPeers.some((id,j)=>j!==i&&id&&String(id)===String(a.id)));
}
function cmpAccountField53(kind,account){
 const title=kind==='primary'?'Primary account':'Account '+(Number(kind)+2);
 const triggerId='cmpPick-'+kind;
 const value=account?esc(account.name)+' <small>· '+esc(account.zip)+(account.distance!=null&&kind!=='primary'?' · '+n(account.distance,2)+' mi':'')+'</small>':(kind==='primary'?'Select primary account':'Add nearby account');
 return '<div class="field"><label for="'+triggerId+'">'+title+'</label><button type="button" id="'+triggerId+'" class="cmp-account-trigger" data-cmp-pick="'+kind+'" aria-haspopup="dialog" title="'+esc(account?comparisonLabel5(account,kind!=='primary'):title)+'"><span class="cmp-account-text">'+value+'</span><span class="cmp-chevron" aria-hidden="true">⌄</span></button></div>';
}
function openComparisonPicker53(kind){
 if(state.page!=='Market Comparison'||(kind!=='primary'&&!['0','1','2'].includes(kind)))return;
 const dialog=$('detail');if(dialog.open)return;
 const picker={kind};state.cmpPicker=picker;
 $('detailTitle').textContent=kind==='primary'?'Choose primary account':'Choose account '+(Number(kind)+2);
 $('detailBody').innerHTML='<div id="cmpPickerBox"><input id="cmpPickerQuery" type="search" aria-label="Search accounts" placeholder="Search name, account number or ZIP"><p class="caption" id="cmpPickerCount" role="status"></p><div id="cmpPickerList"></div></div>';
 renderComparisonPickerList53('');
 dialog.addEventListener('close',()=>{if(state.cmpPicker===picker)state.cmpPicker=null;},{once:true});
 dialog.showModal();$('cmpPickerQuery').focus();
}
function renderComparisonPickerList53(query){
 const picker=state.cmpPicker;if(!picker||!$('cmpPickerList'))return;
 const {kind}=picker,selected=kind==='primary'?state.cmpPrimary:state.cmpPeers[Number(kind)],q=String(query||'').trim().toLowerCase();
 const list=cmpPickCandidates53(kind).filter(a=>!q||[a.name,a.id,a.zip,a.city].join(' ').toLowerCase().includes(q)),limit=100;
 const choice=(id,name,meta)=>'<button type="button" data-cmp-choice="'+esc(id)+'" aria-current="'+(String(id)===String(selected))+'"><span><span class="cmp-choice-name">'+esc(name)+'</span><span class="cmp-choice-meta">'+esc(meta)+'</span></span>'+(String(id)===String(selected)?'<span class="pill good">Selected</span>':'')+'</button>';
 $('cmpPickerCount').textContent=n(list.length)+' matching accounts'+(list.length>limit?' · Showing first '+limit+'; search to narrow':'');
 $('cmpPickerList').innerHTML=(kind!=='primary'?choice('','No additional account','Remove this comparison account'):'')+list.slice(0,limit).map(a=>choice(String(a.id),a.name,[a.zip,a.id,a.city,a.assigned?'Assigned':'Metro',!a.observed?'Not observed':'',a.distance!=null?n(a.distance,2)+' mi':'',kind==='primary'&&!a.mapped?'No coordinates':''].filter(Boolean).join(' · '))).join('')+(!list.length?'<p class="empty">No accounts match your search.</p>':'');
}
function chooseComparisonAccount53(id){
 const picker=state.cmpPicker;if(!picker||state.page!=='Market Comparison')return;
 const {kind}=picker;
 if((id||kind==='primary')&&!cmpPickCandidates53(kind).some(a=>String(a.id)===id))return;
 $('detail').close();state.cmpPicker=null;
 if(kind==='primary'){
  if(state.cmpPrimary!==id){state.cmpPrimary=id;state.cmpResult=null;state.cmpPeers=['','',''];state.cmpPeerQuery='';}
 }else state.cmpPeers[Number(kind)]=id;
 state.pageNo=0;render();$('cmpPick-'+kind)?.focus();
}
function cmpProductFields53(ps){
 const cats=[...new Set(ps.map(p=>p.beverage_type||'Unclassified'))].sort(),brands=[...new Set(ps.filter(p=>!state.category||(p.beverage_type||'Unclassified')===state.category).map(p=>p.brand||'Unclassified'))].sort();
 return '<div class="cmp-filter-grid"><div class="field"><label for="query">Product search</label><input id="query" type="search" value="'+esc(state.query)+'" placeholder="Item number, brand or product"></div><div class="field"><label for="cat">Spirit type</label><select id="cat">'+selectOpts(cats,state.category,'All spirit types')+'</select></div><div class="field"><label for="brand">Brand</label><select id="brand">'+selectOpts(brands,state.brand,'All brands')+'</select></div></div>';
}
function comparisonView5(){
 const m=state.cmpResult,centers=cmpPickCandidates53('primary'),chosen=centers.find(a=>String(a.id)===String(state.cmpPrimary));
 const ready=chosen&&(state.cmpRadius?chosen.mapped:/^\d{5}$/.test(chosen.zip));
 const headingHtml=heading('Market comparison','Compare account distribution and benchmark SKU performance against the local and Metro markets.',status());
 if(!centers.length)return headingHtml+'<div class="notice">Install the Comparison 3.5 Apps Script extension, redeploy, and refresh the database connection.</div>';
 const model=m?comparisonModel5(m):null;
 let html=cmpStyles53+'<div id="cmp-workspace">'+headingHtml+'<section class="panel cmp-panel"><div class="cmp-panel-title"><h2>Accounts &amp; search area</h2><span class="caption">'+(model?n(model.accounts.length):chosen?'1':'0')+' / 4 accounts selected</span></div><div class="cmp-area-grid">'+cmpAccountField53('primary',chosen)+'<div class="field"><label for="cmpRadius">Search area</label>'+radiusSelect3('cmpRadius',state.cmpRadius)+'</div><button class="primary" data-action="load-comparison" '+(!ready?'disabled':'')+'>Find nearby accounts</button></div>';
 if(chosen&&!ready)html+='<p class="cmp-message">'+(state.cmpRadius?'This account has no verified coordinates. Use Same ZIP or choose a mapped account.':'This account has no valid five-digit ZIP.')+'</p>';
 if(m){
  const candidates=m.accounts.filter(a=>String(a.id)!==String(m.primary_id));
  html+='<div class="cmp-context"><p class="caption"><strong>'+areaLabel3(m)+'</strong> · '+n(m.observed_accounts)+' local / '+n(m.metro_observed_accounts)+' Metro observed accounts · Report '+esc(m.market_report_date)+'</p><p class="caption">'+esc(m.market_coverage)+'</p>'+omitted3(m)+'</div><div class="cmp-peers">'+[0,1,2].map(i=>cmpAccountField53(String(i),candidates.find(a=>String(a.id)===String(state.cmpPeers[i]||'')))).join('')+'</div>'+(!candidates.length?'<p class="cmp-message">No other eligible accounts in this area. Try a wider radius.</p>':'');
 }
 html+='<details class="cmp-rules"><summary>Coverage and POD definitions</summary><p>All accounts use the same Metro Compass report. Positive net 9L for an account/SKU counts as one POD. Accounts not observed in Metro Compass remain unknown, even if assigned to you.</p>'+geoNote3()+'</details></section>';
 if(!m)return html+'<div class="panel empty">Choose your primary account and search area to begin.</div></div>';
 const {accounts,summaries,rows,ps,period}=model,periodLabel=period==='mtd'?'MTD':'FYTD';
 html+='<section class="panel cmp-panel"><div class="cmp-panel-title"><h2>Product filters</h2><button type="button" class="cmp-clear" data-action="clear-cmp-filters">Reset filters</button></div>'+cmpProductFields53(ps)+'<div class="cmp-filter-grid cmp-filter-secondary"><div class="field"><label for="cmpPeriod">Period</label><select id="cmpPeriod"><option value="fytd" '+(period==='fytd'?'selected':'')+'>FYTD</option><option value="mtd" '+(period==='mtd'?'selected':'')+'>MTD</option></select></div><div class="field"><label for="cmpRows">Show SKUs</label><select id="cmpRows"><option value="all" '+(state.cmpRows==='all'?'selected':'')+'>All products in selected portfolio</option><option value="missing" '+(state.cmpRows==='missing'?'selected':'')+'>All primary missing PODs</option><option value="selected" '+(state.cmpRows==='selected'?'selected':'')+'>Purchased by selected accounts</option><option value="local" '+(state.cmpRows==='local'?'selected':'')+'>Include local market PODs</option><option value="gaps" '+(state.cmpRows==='gaps'?'selected':'')+'>Primary gaps vs selected peers</option></select></div><div class="field"><label for="cmpSort">Sort by</label><select id="cmpSort"><option value="metro" '+(state.cmpSort==='metro'?'selected':'')+'>Metro ranking</option><option value="local" '+(state.cmpSort==='local'?'selected':'')+'>Local ranking</option><option value="store" '+(state.cmpSort==='store'?'selected':'')+'>Primary store ranking</option></select></div></div></section>';
 html+='<div class="cards">'+card('Selected accounts',n(accounts.length),n(accounts.filter(a=>a.observed).length)+' Metro-observed')+card('Primary peer gaps',accounts[0]?.observed?n(model.gaps):'—','Carried by selected peers, not the primary · '+periodLabel)+card('Products shown',n(rows.length),'Matching filters · '+periodLabel)+'</div>';
 const labels=accounts.map((a,i)=>(i===0?'Primary: ':'')+a.name+' ('+a.id+')');
 html+='<section class="cmp-results"><h2>Account performance</h2>'+table(['Metric',...labels.map(v=>[v,1])],[['Metro coverage',...accounts.map(a=>pill(a.observed?'Observed':'Unknown',a.observed?'good':'warn'))],['FYTD 9L',...summaries.map(v=>v?n(v.fytd,2):'—')],['FYTD PODs',...summaries.map(v=>v?n(v.fytdPods):'—')],['MTD 9L',...summaries.map(v=>v?n(v.mtd,2):'—')],['MTD PODs',...summaries.map(v=>v?n(v.mtdPods):'—')]] )+'</section>';
 html+='<section class="cmp-results"><h2>'+periodLabel+' POD comparison &amp; rankings</h2><p class="caption"><span style="background-color:#fcecec;padding:2px 5px;border-radius:4px;color:#7c2525">Soft red</span> = no positive '+periodLabel+' depletion at the observed primary account. Click a rank for market volume and primary contribution; click a product for pricing and deals.</p>'+pageTable(['Product',['Metro rank',1],['Local rank',1],...labels.map(v=>[v+' · 9L / store rank',1])],rows,r=>[skuBtn(r.p),comparisonRankButton51('metro',r.sku,r.metroRank),comparisonRankButton51('local',r.sku,r.localRank),...r.cells.map(comparisonCell5)],r=>r.primaryMissing)+'<details class="cmp-rules"><summary>How rankings are calculated</summary><p class="caption">Rankings use positive net 9L across all supplier SKUs in the respective account, local area or uploaded Metro report before product filters; tied volumes share rank. Rank — means no positive depletion. Unobserved primary accounts are not highlighted.</p></details></section>';
 return html+'</div>';
}
async function analyzeComparison5(){
 const data=state.data,primary=state.cmpPrimary,radius=state.cmpRadius;if(!primary)return;
 state.cmpResult=null;state.cmpPeers=['','',''];state.cmpPeerQuery='';state.pageNo=0;render();
 const result=await call('comparisonArea',{account_id:primary,radius});
 if(state.data!==data||state.cmpPrimary!==primary||state.cmpRadius!==radius)return;
 state.cmpResult=result;if(state.page==='Market Comparison')render();
}
function marketView(){
 const m=state.marketResult,cover=state.data.zipCoverage||[],selected=marketSelection4(),products=selected.products,md=marketMapData4(m,selected.wanted,state.marketMapPeriod);
 const items=selected.items.sort((a,b)=>{const score=r=>state.marketRank==='change'?r.fytd-r.ly:state.marketRank==='growth'?(r.ly>0?r.fytd/r.ly-1:-Infinity):Number(r[state.marketRank]||0);return score(b)-score(a)||b.fytd-a.fytd;});
 const total=sumMetric(items),terr=sumMetric(items.map(x=>x.territory));
 return heading('Market intelligence','Compare products around a ZIP or any mapped account.',status())+
 '<div class="notice">Local POD penetration includes all observed market accounts in the selected area. All locally reported products matching portfolio and brand filters are included, not just missing PODs.</div>'+
 '<div class="toolbar">'+radiusSelect3('marketRadius',state.marketRadius)+(state.marketRadius?'<select id="marketCenter" aria-label="Center account"><option value="">Select a mapped account</option>'+(state.data.geo_accounts||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(a=>'<option value="'+esc(a.id)+'" '+(a.id===state.marketCenter?'selected':'')+'>'+esc(a.name+' · '+a.zip)+'</option>').join('')+'</select>':'<select id="marketZip" aria-label="Market ZIP"><option value="">Select a ZIP code</option>'+cover.map(z=>'<option value="'+esc(z.zip)+'" '+(z.zip===state.marketZip?'selected':'')+'>'+esc(z.zip)+' · '+n(z.observed_accounts)+' accounts</option>').join('')+'</select>')+'<button class="primary" data-action="load-market" '+(!(state.marketRadius?state.marketCenter:state.marketZip)?'disabled':'')+'>Analyze area</button><select id="marketRank" aria-label="Rank products">'+[['fytd','FYTD volume'],['mtd','MTD volume'],['pods','FYTD PODs'],['mtdPods','MTD PODs'],['change','FYTD 9L change'],['growth','FYTD growth %']].map(([v,l])=>'<option value="'+v+'" '+(state.marketRank===v?'selected':'')+'>'+l+'</option>').join('')+'</select></div>'+geoNote3()+omitted3(m)+
 (!m?'<div class="panel empty">Choose a ZIP or mapped account to see local product distribution and growth.</div>':
 '<div class="notice">'+areaLabel3(m)+' · '+esc(m.market_coverage)+' · Market report '+esc(m.market_report_date)+' · Territory report '+esc(m.territory_report_date)+'</div>'+toolbar(products)+'<h2>'+esc(marketScopeLabel4())+'</h2>'+
 '<div class="cards">'+card('Observed market accounts',n(m.observed_accounts),n(m.observed_territory_accounts)+' observed assigned accounts in area'+(md?'<br>'+n(md.fytdCarriers)+' FYTD / '+n(md.mtdCarriers)+' MTD carrying accounts in filter':''))+card('Local FYTD 9L',n(total.fytd,2),'FYTD change: '+gap(total.fytd-total.ly))+card('Local FYTD PODs',n(total.pods),'Local MTD PODs: '+n(total.mtdPods))+card('Local MTD 9L',n(total.mtd,2),'Gap to LY: '+gap(total.fullMonthLY-total.mtd,true))+'</div>'+
 '<section class="panel"><h2>Territory comparison — selected area and locally reported SKUs</h2><p>'+esc(n(terr.fytd,2))+' 9L FYTD · '+esc(n(terr.pods))+' PODs · '+esc(n(m.assigned_accounts))+' assigned accounts in area · '+n(terr.mtd,2)+' 9L MTD · '+n(terr.mtdPods)+' MTD PODs</p></section>'+
 marketMapPanel4(m,selected,md)+'<h2 style="margin-top:20px">Local product performance</h2>'+pageTable(['Product',['FYTD 9L',1],['FYTD change',1],['FYTD growth',1],['FYTD PODs',1],['Local POD penetration',1],['MTD 9L',1],['MTD gap to LY',1],['MTD PODs',1]],items,o=>[skuBtn(findProduct(o.sku)),n(o.fytd,2),gap(o.fytd-o.ly),change(growth(o.fytd,o.ly),''),n(o.pods),localPercent(o.local_penetration),n(o.mtd,2),gap(o.fullMonthLY-o.mtd,true),n(o.mtdPods)]));
}
function uploads(){const u=state.uploadMeta,pricing=u.dataset==='PRICING_METRO',roster=u.dataset==='ROSTER',data=state.data.datasets.find(d=>d.dataset_id===u.dataset);return heading('Data management','Validate and update current reports without retaining the original upload files.',status())+'<div class="split"><section class="panel"><h2>Import report</h2><div class="form-grid"><div class="field wide"><label for="dataset">Report type</label><select id="dataset">'+selectOpts(['TERRITORY','METRO','PRICING_METRO','ROSTER'],u.dataset)+'</select></div>'+(!pricing&&!roster?'<div class="field wide"><label for="coverage">Exact coverage label</label><input id="coverage" value="'+esc(u.coverage_label||data?.coverage_label||'')+'"></div><label class="check wide"><input type="checkbox" id="coverageChange" '+(u.approve_coverage_change?'checked':'')+'>Approve a change in coverage (only if intentional)</label>':'')+(roster?'<div class="field wide"><label for="reportDate">Roster effective date</label><input type="date" id="reportDate" value="'+esc(u.report_date)+'"></div>':'')+((pricing||roster)?'<label class="check wide"><input type="checkbox" id="sameDate" '+(u.approve_same_date_revision?'checked':'')+'>Approve same-date revisions (if applicable)</label>':'')+'<div class="drop wide"><strong>Select '+(pricing?'SG pricing workbook':'Compass / roster report')+'</strong><p class="caption">CSV or XLSX · processed in this browser</p><input type="file" id="file" accept=".csv,.xlsx" aria-label="Report file"><p id="filename" class="caption">'+esc(state.upload?.name||'No file selected')+'</p></div></div><div class="button-row"><button class="primary" data-action="preview" '+(!state.upload||state.mode==='demo'?'disabled':'')+'>Validate upload</button></div>'+(state.mode==='demo'?'<p class="caption">Demo mode does not upload files to a server.</p>':'')+'</section><section class="panel"><h2>Validation preview</h2>'+(state.preview?'<pre>'+esc(JSON.stringify(state.preview.summary,null,2))+'</pre><label class="check"><input id="confirmCommit" type="checkbox">I confirm this is the complete intended replacement, and have reviewed the coverage, period and row counts.</label><button class="primary" style="margin-top:12px" data-action="commit" id="commit" disabled>Commit report</button>':'<p class="muted">A successful validation will show the scope, period, row counts and totals here before any database updates.</p>')+'</section></div><h2>Recent imports</h2>'+table(['Report','Date','Rows','Status'],state.data.imports.map(r=>[esc(r.dataset_id),esc(r.report_date),n(r.row_count),pill(r.status)]));}
function settings(){return heading('Settings','Connection and portfolio settings for the development pilot.',status())+'<div class="split"><section class="panel"><h2>Connection</h2><div class="status-list"><div><span>Mode</span><strong>'+esc(state.mode)+'</strong></div><div><span>Authentication</span><strong>'+(state.mode==='demo'?'None — fictional data':'Direct web app · no login')+'</strong></div><div><span>Storage</span><strong>Private Google Sheets</strong></div></div><button class="secondary" data-action="signout">'+(state.mode==='demo'?'Exit demo':'Disconnect')+'</button></section><section class="panel"><h2>Reporting rules</h2><p>PODs are counted by distinct account and SKU with positive 9L in a period. MTD growth is not computed against prior full-month volume. Market comparison supports same ZIP and 1, 2, 5 or 10-mile straight-line radius.</p><p class="caption" style="margin-top:12px">Core and priority designations can be edited by opening a product.</p></section></div>';}
function render(){if(localMap3){localMap3.remove();localMap3=null;}document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===state.page));$('crumb').textContent=state.page;$('scope').value=state.scope;$('portfolio').value=state.filter;$('scope').disabled=!state.data||['Accounts','Market Comparison','Market Intelligence'].includes(state.page);$('portfolio').disabled=!state.data;$('refresh').hidden=!state.data;$('logout').hidden=!state.data;$('mode').textContent=state.mode==='demo'?'Demo · Fictional':state.mode==='live'?'Connected · Direct':'Not connected';if(!state.data){$('main').innerHTML='<div class="login"><section class="panel"><span class="mark">C</span><h1>Portfolio Intelligence</h1><p class="muted">Open your portfolio dashboard or use fictional demo data.</p><button id="login" class="primary" '+(!cfg.webAppUrl?'disabled':'')+'>Connect to database</button><button id="demo" class="secondary">Explore fictional demo</button><p class="caption">'+(!cfg.webAppUrl?'Live connection not configured. Add your Apps Script web app URL in config.js.':'Development only: there is no access control. Use non-confidential test data.')+'</p></section></div>';return;}
 $('main').innerHTML=state.page==='Dashboard'?dashboard():state.page==='Portfolio'?portfolio():state.page==='Pricing & Deals'?portfolio(true):state.page==='Accounts'?accountList():state.page==='Market Comparison'?comparisonView5():state.page==='Market Intelligence'?marketView():state.page==='Data Management'?uploads():settings();if(state.page==='Market Intelligence'){drawMap3();}}
function defaultMarketArea4(){
 if(state.marketInitialized)return;state.marketInitialized=true;
 const assigned=state.data.accounts||[],geo=state.data.geo_accounts||[],mapped=assigned.map(a=>geo.find(g=>String(g.id)===String(a.account_id))).find(Boolean);
 if(mapped){state.marketRadius=2;state.marketCenter=String(mapped.id);return;}
 const cover=state.data.zipCoverage||[],zip=assigned.map(a=>String(a.zip_code||'')).find(z=>cover.some(c=>String(c.zip)===z));
 if(zip){state.marketRadius=0;state.marketZip=zip;}
}
function marketAreaReady4(){return !!(state.marketRadius?state.marketCenter:state.marketZip);}
async function analyzeMarket4(){
 const data=state.data,radius=state.marketRadius,zip=state.marketZip,center=radius?state.marketCenter:'';
 if(!marketAreaReady4())return;
 state.marketResult=null;state.pageNo=0;render();
 const result=await call('marketZip',{zip,radius,center_id:center});
 if(state.data!==data||state.marketRadius!==radius||state.marketZip!==zip||(radius&&state.marketCenter!==center))return;
 state.marketResult=result;if(state.page==='Market Intelligence')render();
}
function nav(page){state.mapData=null;state.mapSku='';state.mapTarget='';if(!state.data){toast('Connect to the database or explore demo first.');return;}state.page=page;state.query='';state.brand='';state.category='';state.pageNo=0;if(page==='Accounts')state.scope='TERRITORY';if(page==='Market Comparison'){state.scope='METRO';defaultComparison5();}if(page==='Market Intelligence'){state.scope='METRO';defaultMarketArea4();}document.body.classList.remove('nav-open');render();window.scrollTo(0,0);if(page==='Market Intelligence'&&!state.marketResult&&marketAreaReady4())busy(analyzeMarket4);}
function refreshResults(){const focus=$('query');const selection=focus?[focus.selectionStart,focus.selectionEnd]:null;render();if(selection&&$('query')){$('query').focus();$('query').setSelectionRange(...selection);}}
async function liveCall(action,payload={}){
 const url=String(cfg.webAppUrl||'').trim();
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url))throw Error('Set the Apps Script /exec web app URL in config.js.');
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,payload}),redirect:'follow',cache:'no-store',credentials:'omit'});
 let result;try{result=await response.json();}catch(e){throw Error('Apps Script did not return JSON. Check the web app deployment, permissions and URL.');}
 if(!response.ok||!result.ok)throw Error(result.error||'Apps Script request failed ('+response.status+')');
 return result.result;
}
async function connect(){await busy(async()=>{state.data=await liveCall('catalog');state.mode='live';nav('Dashboard');});}
async function call(action,payload){if(state.mode==='demo')return demoCall(action,payload);return liveCall(action,payload);}
async function reload(){state.cmpResult=null;state.cmpPeers=['','',''];state.mapData=null;state.data=await call('catalog');state.market=null;state.productResults=null;state.marketResult=null;render();toast('Data refreshed.');}
function exit(){state.cmpPrimary='';state.cmpRadius=0;state.cmpResult=null;state.cmpPeers=['','',''];state.cmpPeriod='fytd';state.cmpRows='all';state.cmpSort='metro';state.cmpCenterQuery='';state.cmpPeerQuery='';state.mapData=null;state.data=null;state.mode='';state.accountId='';state.market=null;state.productResults=null;state.marketResult=null;state.opSku='';state.marketZip='';state.marketRadius=0;state.marketCenter='';state.marketInitialized=false;state.marketMapPeriod='fytd';state.upload=null;state.preview=null;state.page='Dashboard';state.query='';state.account=null;$('detailBody').textContent='';$('detailTitle').textContent='';if($('detail').open)$('detail').close();render();}
function requestUpload(){const u=state.uploadMeta;return {dataset:u.dataset,source_filename:state.upload.name,matrix:state.upload.matrix,coverage_label:u.coverage_label||state.data.datasets.find(d=>d.dataset_id===u.dataset)?.coverage_label||'',channel:'Off-Premise',report_date:u.report_date,confirm_full_replacement:true,approve_coverage_change:u.approve_coverage_change,approve_same_date_revision:u.approve_same_date_revision};}
async function busy(fn){if(state.busy)return;state.busy=true;$('main').classList.add('loading');try{await fn();}catch(e){error(e);}finally{state.busy=false;$('main').classList.remove('loading');}}
document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b||b.disabled)return;const ds=b.dataset;
 if(b.id==='menu'){document.body.classList.toggle('nav-open');return;}if(b.id==='login'){connect();return;}if(b.id==='demo'){state.data=demoData();state.mode='demo';nav('Dashboard');return;}if(b.id==='logout'||ds.action==='signout'){exit();return;}if(b.id==='refresh'){busy(reload);return;}if(b.id==='closeDialog'){$('detail').close();return;}if(ds.page){nav(ds.page);return;}if(ds.brand){nav('Portfolio');state.brand=ds.brand;render();return;}if(ds.cmpPick!==undefined){openComparisonPicker53(ds.cmpPick);return;}if(ds.cmpChoice!==undefined){chooseComparisonAccount53(ds.cmpChoice);return;}if(ds.rankScope){detailRank51(ds.rankScope,ds.rankSku);return;}if(ds.sku){const p=state.data.products.find(p=>String(p.sku)===ds.sku);if(p){if($('detail').open)$('detail').close();detailProduct(p);}return;}
 if(ds.account){busy(()=>detailAccount(ds.account));return;}if(ds.compare){$('detail').close();state.cmpPrimary=ds.compare;state.cmpResult=null;state.cmpPeers=['','',''];state.cmpCenterQuery='';state.cmpPeerQuery='';state.cmpRadius=0;nav('Market Comparison');if(comparisonCenters5().some(a=>a.id===state.cmpPrimary&&/^\d{5}$/.test(a.zip)))busy(analyzeComparison5);return;}
 if(ds.classify){const p={sku:ds.classify,core:$('core').value,priority:$('priority').value,lifecycle:$('lifecycle').value};b.disabled=true;try{await call('classify',p);$('detail').close();await reload();toast('Classification saved.');}catch(e){error(e);b.disabled=false;}return;}
 switch(ds.action){case 'prev':state.pageNo=Math.max(0,state.pageNo-1);render();break;case 'next':state.pageNo++;render();break;
 case 'load-comparison':busy(analyzeComparison5);break;
 case 'clear-cmp-filters':state.query='';state.category='';state.brand='';state.cmpPeriod='fytd';state.cmpRows='all';state.cmpSort='metro';state.pageNo=0;render();break;
 case 'load-market':busy(analyzeMarket4);break;
 
 case 'preview':busy(async()=>{const request=requestUpload();state.preview=null;const summary=await call('preview',request);state.preview={request,summary};render();});break;
 case 'commit':if(!state.preview||!$('confirmCommit')?.checked)return;busy(async()=>{const request=state.preview.request;state.preview=null;render();try{const result=await call('commit',request);state.upload=null;await reload();toast('Committed import '+result.import_id);}catch(e){state.upload=null;render();throw Error(e.message+' — Check Import_Log before any retry.');}});break;
 }});
let marketSearchTimer4;document.addEventListener('input',event=>{const t=event.target;if(t.id==='cmpPickerQuery'){renderComparisonPickerList53(t.value);return;}if(['cmpCenterSearch','cmpPeerSearch'].includes(t.id)){const id=t.id,focusPos=t.selectionStart;state[id==='cmpCenterSearch'?'cmpCenterQuery':'cmpPeerQuery']=t.value;render();const el=$(id);if(el){el.focus();el.setSelectionRange(focusPos,focusPos);}return;}if(t.id==='query'){state.query=t.value;state.pageNo=0;if(state.page==='Market Intelligence'){clearTimeout(marketSearchTimer4);marketSearchTimer4=setTimeout(()=>{if(state.page==='Market Intelligence')refreshResults();},180);}else refreshResults();}if(['coverage','reportDate'].includes(t.id)){state.uploadMeta[t.id==='coverage'?'coverage_label':'report_date']=t.value;invalidatePreview();}});
function invalidatePreview(){state.preview=null;const c=$('commit');if(c)c.disabled=true;}
document.addEventListener('change',async event=>{const t=event.target;if(t.id==='cmpPrimary'||t.id==='cmpRadius'){state[t.id]=t.id==='cmpRadius'?Number(t.value):t.value;state.cmpResult=null;state.cmpPeers=['','',''];state.cmpPeerQuery='';state.pageNo=0;render();return;}if(/^cmpPeer[012]$/.test(t.id)){const i=Number(t.id.slice(-1));if(t.value&&(t.value===state.cmpPrimary||state.cmpPeers.some((v,j)=>j!==i&&v===t.value)||!state.cmpResult?.accounts.some(a=>a.id===t.value)))return;state.cmpPeers[i]=t.value;state.pageNo=0;render();return;}if(['cmpPeriod','cmpRows','cmpSort'].includes(t.id)){state[t.id]=t.value;state.pageNo=0;render();return;}if(t.id==='scope'||t.id==='portfolio'){state.mapData=null;state[t.id==='scope'?'scope':'filter']=t.value;if(t.id==='portfolio'&&state.opSku&&!allowed(findProduct(state.opSku)||{})){state.opSku='';state.productResults=null;}state.pageNo=0;render();return;}if(t.id==='cat'){state.category=t.value;state.brand='';state.pageNo=0;render();return;}if(t.id==='brand'){state.brand=t.value;state.pageNo=0;render();return;}if(['marketRadius','marketCenter'].includes(t.id)){state[t.id]=t.id==='marketCenter'?t.value:Number(t.value);state.marketResult=null;render();return;}if(t.id==='marketZip'){state.marketZip=t.value;state.marketResult=null;state.mapData=null;render();return;}if(t.id==='marketMapPeriod'){state.marketMapPeriod=t.value;render();return;}if(t.id==='marketRank'){state.marketRank=t.value;state.pageNo=0;render();return;}if(t.id==='dataset'){state.uploadMeta={dataset:t.value,coverage_label:'',report_date:'',approve_coverage_change:false,approve_same_date_revision:false};state.upload=null;state.preview=null;render();return;}if(t.id==='coverageChange'||t.id==='sameDate'){state.uploadMeta[t.id==='coverageChange'?'approve_coverage_change':'approve_same_date_revision']=t.checked;invalidatePreview();return;}if(t.id==='confirmCommit'){$('commit').disabled=!t.checked||!state.preview;return;}if(t.id==='file'){const file=t.files[0];state.upload=null;state.preview=null;if(!file){render();return;}await busy(async()=>{const matrix=await parseReport(file,state.uploadMeta.dataset);state.upload={name:file.name,matrix};render();toast(n(matrix.length)+' rows read locally.');});}});
$('nav').innerHTML=pages.map(([name,icon])=>'<button data-page="'+esc(name)+'"><span class="nav-icon" aria-hidden="true">'+icon+'</span>'+esc(name)+'</button>').join('');
function demoData(){const metric=(fytd,ly,mtd,pods,priorPods,mtdPods)=>({fytd,ly,mtd,pods,priorPods,mtdPods,fullMonthLY:mtd*1.3});const specs=[['D101','Aster','Blanco','Tequila',750,82,67,12,4,3,3],['D102','Aster','Reposado','Tequila',750,54,42,7,3,3,2],['D201','Harbor','Dry Gin','Gin',1000,39,35,5,3,3,2],['D301','Mariner','Aged Rum','Rum',750,26,30,4,2,3,1],['D401','Copper Finch','Straight Bourbon','Whisky / Whiskey',750,22,15,3,2,1,1],['D402','Copper Finch','Rye Whiskey','Whisky / Whiskey',1000,12,9,2,1,1,1],['D501','Vela','Aperitivo','Cordials / Liqueurs',750,43,38,6,3,3,2],['D502','Vela','Limited release','Cordials / Liqueurs',750,0,8,0,0,1,0]];const products=specs.map(([sku,brand,desc,type,size,f,l,m,p,pp,mp],i)=>({sku,brand,product_description:desc,beverage_type:type,category:type,country_region:'Fictional',size_ml:size,bpc:6,price_status:i===7?'UNPRICED':'PRICED',core_status:i<4?'YES':'UNASSIGNED',priority_status:i===1?'YES':'UNASSIGNED',product_status:i===7?'LIMITED':'ACTIVE',territory:metric(f,l,m,p,pp,mp),market:metric(f*12,l*11,m*10,p*8,pp*8,mp*9),pricing:i===7?null:{base_bottle_price:23+i,base_case_price:(23+i)*6,pricing_date:'2026-12-01'},deals:i===7?[]:[{quantity:3,unit:'Bottle',discount_amount:2,deal_bottle_price:21+i,deal_case_price:(21+i)*6}]}));const accounts=Array.from({length:4},(_,i)=>({account_id:'Demo-'+(i+1),account_name:['Juniper Bottle Shop','Riverside Wine Market','Evergreen Spirits','Market Square Liquor'][i],city:'Demo City',state:'NY',zip_code:'10000',street:'Fictional address',observed:i!==3,metrics:metric(80-i*17,65-i*15,12-i*3,6-i,5-i,3-i),current:metric(80-i*17,60-i*15,12-i*3,6-i,4-i,3-i),core:metric(40,30,5,3,2,1),priority:metric(15,10,3,1,1,1)}));const datasets=[{dataset_id:'TERRITORY',coverage_label:'Fictional territory',coverage_status:'DEMO'},{dataset_id:'METRO',coverage_label:'Fictional Metro market',coverage_status:'DEMO'},{dataset_id:'PRICING_METRO',coverage_label:'Fictional price book',coverage_status:'DEMO'}];const d={products,accounts,datasets,imports:[],zipCoverage:[{zip:'10000',observed_accounts:80}]};demoSummaries(d);return d;}
function demoSummaries(d){d.summaries={};for(const s of ['TERRITORY','METRO'])for(const f of ['CURRENT','FULL','CORE','PRIORITY']){const m=sumMetric(d.products.filter(p=>allowed(p,f)).map(p=>p[s==='TERRITORY'?'territory':'market']));d.summaries[s+'_'+f]={report_date:'2026-12-01',assigned_accounts:s==='TERRITORY'?4:null,observed_accounts:s==='TERRITORY'?3:80,fytd_9l:m.fytd,fytd_ly_9l:m.ly,mtd_9l:m.mtd,full_month_ly_9l:m.fullMonthLY,fytd_pods:m.pods,fytd_ly_pods:m.priorPods,mtd_pods:m.mtdPods,fytd_growth:growth(m.fytd,m.ly),pod_growth:growth(m.pods,m.priorPods)};}}
function demoComparison5(p){
 const d=state.data,accounts=d.accounts.map((a,i)=>({id:a.account_id,name:a.account_name,city:a.city,zip:a.zip_code,assigned:true,observed:a.observed,distance:null,rows:a.observed?d.products.filter((v,j)=>(j+i)%3!==0).map((v,j)=>[v.sku,Math.round(v.territory.fytd*(i+1)/5*100)/100,Math.round(v.territory.mtd*((i+j)%3)/5*100)/100]):[]}));
 const local=new Map();for(const a of accounts)for(const [sku,f,m] of a.rows){const v=local.get(sku)||[0,0];v[0]+=f;v[1]+=m;local.set(sku,v);}
 return {primary_id:p.account_id,zip:'10000',radius:0,market_coverage:'Fictional market',market_report_date:'2026-12-01',observed_accounts:accounts.filter(a=>a.observed).length,metro_observed_accounts:80,accounts,local_items:Array.from(local,([sku,v])=>[sku,...v]),metro_items:d.products.map(v=>[v.sku,v.market.fytd,v.market.mtd])};
}
function demoCall(action,p){if(action==='comparisonArea')return demoComparison5(p);const d=state.data,a=d.accounts.find(a=>a.account_id===p.account_id);if(action==='catalog'){demoSummaries(d);return d;}if(action==='mapProduct')return {radius:p.radius||0,zip:p.zip,pins:[],carriers:0,unplotted:0};if(action==='account')return {account:a,observed:a.observed,rows:a.observed?d.products.slice(0,3).map(p=>({sku:p.sku,fytd_9l:9,mtd_9l:2})):[]};if(action==='opportunities')return {status:a.observed?'OBSERVED_SAME_ZIP_ONLY':'TARGET_NOT_OBSERVED',zip:a.zip_code,observed_peer_accounts:a.observed?12:0,market_coverage:'Fictional market',market_report_date:'2026-12-01',territory_report_date:'2026-12-01',items:a.observed?d.products.slice(3,7).map((p,i)=>({sku:p.sku,pods:8-i,penetration:(8-i)/12,fytd_9l:50-i*5,mtd_9l:8-i,mtd_pods:5-i})):[]};if(action==='marketZip')return {zip:p.zip,observed_accounts:80,assigned_accounts:4,observed_territory_accounts:3,market_coverage:'Fictional market',market_report_date:'2026-12-01',territory_report_date:'2026-12-01',items:d.products.map(p=>({sku:p.sku,...p.market,local_penetration:p.market.pods/80,territory:p.territory}))};if(action==='productOpportunities')return {sku:p.sku,assigned_accounts:4,captured_accounts:1,unknown_accounts:1,no_peer_evidence:0,market_coverage:'Fictional market',market_report_date:'2026-12-01',territory_report_date:'2026-12-01',items:d.accounts.slice(1,3).map(a=>({account_id:a.account_id,account_name:a.account_name,zip:a.zip_code,observed_peers:12,pods:5,penetration:5/12,fytd_9l:25,mtd_9l:5}))};if(action==='classify'){const prod=d.products.find(x=>x.sku===p.sku);prod.core_status=p.core;prod.priority_status=p.priority;prod.product_status=p.lifecycle;return p;}throw Error('Demo supports read-only imports.');}
render();
if(cfg.webAppUrl)connect();

