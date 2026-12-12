const $ = s => document.querySelector(s);
let db={}, currentView='dashboard', currentRows=[], currentHeaders=[], currentData=[], lang='en', page=0, pageSize=50;
const labels={
 dashboard:['Dashboard','Good day! <span>Welcome to Info360 Pro.</span>'],
 all:['All Information','Search <span>across the database.</span>'],
 models:['Model Finder','Find <span>product model information.</span>'],
 warranty:['Warranty Finder','Check <span>model warranty details.</span>'],
 centers:['Service Centers','Find <span>service center information.</span>'],
 shops:['Shop Address','Locate <span>shop addresses and codes.</span>'],
 charges:['Service Charge','View <span>service charge information.</span>'],
 problems:['Sirius Problems','Search <span>problem descriptions.</span>'],
 codes:['Shop Codes','Find <span>shop codes and addresses.</span>'],
 links:['Useful Links','Access <span>available reference links.</span>']
};
const map={
 models:['Model','Model Name'], warranty:['Model & Warranty'], centers:['17 Service Center'],
 shops:['Area Maps & Shop Address'], charges:['Service Charge'], problems:['Sirius Problems','Sirius Problem'],
 codes:['Shop Code'], links:[], all:null
};
function val(v){return v===null||v===undefined?'':String(v).trim()}
function findHeaderRow(rows, view){
 if(view==='warranty'||view==='charges'||view==='problems') return 1;
 if(view==='links') return 1;
 return 0;
}
function rowsFromSheet(sheet,view){
 const s=db.sheets?.[sheet]; if(!s) return [];
 const rows=s.rows||[]; const hi=findHeaderRow(rows,view);
 const headers=(rows[hi]||[]).map((x,i)=>val(x)||`Field ${i+1}`);
 const data=rows.slice(hi+1).filter(r=>r.some(x=>val(x)!=='' )).map(r=>({sheet,headers,values:r}));
 return data;
}
function loadRows(view){
 let sheets=map[view], arr=[];
 if(view==='all') sheets=Object.keys(db.sheets||{});
 (sheets||[]).forEach(sh=>arr.push(...rowsFromSheet(sh,view)));
 return arr;
}
function renderDashboard(){
 $('#dashboardView').classList.remove('hidden'); $('#dataView').classList.add('hidden');
 $('#modelCount').textContent=(db.sheets?.Model?.rows?.length-1||0).toLocaleString()+' records';
 $('#warrantyCount').textContent=(db.sheets?.['Model & Warranty']?.rows?.length-2||0).toLocaleString()+' records';
 $('#centerCount').textContent=(db.sheets?.['17 Service Center']?.rows?.length-1||0)+' locations';
 $('#shopCount').textContent=(db.sheets?.['Area Maps & Shop Address']?.rows?.length-1||0)+' addresses';
 $('#chargeCount').textContent=(db.sheets?.['Service Charge']?.rows?.length-2||0)+' entries';
 $('#problemCount').textContent=((db.sheets?.['Sirius Problems']?.rows?.length-1||0)+(db.sheets?.['Sirius Problem']?.rows?.length-2||0)).toLocaleString()+' entries';
}
function setView(view){
 currentView=view;page=0;$('.nav-item.active')?.classList.remove('active');document.querySelectorAll(`[data-view="${view}"].nav-item`).forEach(x=>x.classList.add('active'));
 $('#sidebar').classList.remove('open');$('#crumbTitle').textContent=labels[view]?.[0]||'Dashboard';$('#pageHeading').innerHTML=labels[view]?.[1]||'';
 if(view==='dashboard'){renderDashboard();return}
 $('#dashboardView').classList.add('hidden');$('#dataView').classList.remove('hidden');
 $('#sectionSearch').value='';$('#filterRow').innerHTML='';currentData=loadRows(view);renderTable();
}
function renderTable(){
 const q=val($('#sectionSearch').value).toLowerCase();
 let filtered=currentData.filter(row=>row.values.map(val).join(' ').toLowerCase().includes(q)||row.sheet.toLowerCase().includes(q));
 const sheets=[...new Set(currentData.map(r=>r.sheet))];
 if(sheets.length>1 && currentView!=='all'){
  $('#filterRow').innerHTML='<button class="filter-chip active" data-sheet="all">All</button>'+sheets.map(s=>`<button class="filter-chip" data-sheet="${esc(s)}">${esc(s)}</button>`).join('');
  $('#filterRow').querySelectorAll('button').forEach(b=>b.onclick=()=>{ $('#filterRow').querySelectorAll('button').forEach(x=>x.classList.remove('active'));b.classList.add('active');renderTableFiltered(b.dataset.sheet)});
 } else $('#filterRow').innerHTML='';
 renderRows(filtered);
}
function renderTableFiltered(sheet){
 const q=val($('#sectionSearch').value).toLowerCase();
 const filtered=currentData.filter(r=>(sheet==='all'||r.sheet===sheet)&&(r.values.map(val).join(' ').toLowerCase().includes(q)));
 renderRows(filtered);
}
function renderRows(filtered){
 const start=page*pageSize, visible=filtered.slice(start,start+pageSize);
 $('#resultCount').textContent=`${filtered.length.toLocaleString()} results`;
 const header=visible[0]||filtered[0];
 if(!header){$('#tableHead').innerHTML='';$('#tableBody').innerHTML='';$('#emptyState').classList.remove('hidden');$('#tableFoot').textContent='';return}
 const maxCols=Math.min(Math.max(...filtered.slice(0,30).map(r=>r.values.length),header.headers.length),12);
 $('#tableHead').innerHTML='<tr>'+(currentView==='all'?'<th>Source</th>':'')+header.headers.slice(0,maxCols).map(h=>`<th>${esc(h)}</th>`).join('')+'</tr>';
 $('#tableBody').innerHTML=visible.map(r=>'<tr>'+(currentView==='all'?`<td><span class="source-tag">${esc(r.sheet)}</span></td>`:'')+Array.from({length:maxCols},(_,i)=>`<td>${formatCell(r.values[i])}</td>`).join('')+'</tr>').join('');
 $('#emptyState').classList.toggle('hidden',filtered.length>0);
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
 $('#tableFoot').innerHTML=`Showing ${filtered.length?start+1:0}–${Math.min(start+pageSize,filtered.length)} of ${filtered.length.toLocaleString()} records ${pages>1?`<button class="filter-chip" id="prevPage" ${page===0?'disabled':''}>← Previous</button> <button class="filter-chip" id="nextPage" ${page>=pages-1?'disabled':''}>Next →</button>`:''}`;
 $('#prevPage')?.addEventListener('click',()=>{page=Math.max(0,page-1);renderTable()});
 $('#nextPage')?.addEventListener('click',()=>{page=Math.min(pages-1,page+1);renderTable()});
}
function formatCell(x){let s=val(x);if(!s)return '<span class="muted">—</span>';if(/^https?:\/\//i.test(s))return `<a href="${esc(s)}" target="_blank" rel="noopener">Open link ↗</a>`;return esc(s)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)setView(b.dataset.view)});

$('#clearSearch').onclick=()=>{$('#sectionSearch').value='';page=0;renderTable()};
$('#globalSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){setView('all');$('#sectionSearch').value=e.target.value;renderTable()}});
$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
$('#langBtn').onclick=()=>{lang=lang==='en'?'bn':'en';$('#langBtn').textContent=lang==='en'?'বাংলা':'English';document.documentElement.lang=lang;document.body.style.fontFamily=lang==='bn'?"'Hind Siliguri','DM Sans',sans-serif":"'DM Sans','Hind Siliguri',sans-serif";};

let modelIndex = [];
let warrantyIndex = [];
function buildModelIndex(){
  const modelRows = db.sheets?.Model?.rows || [];
  const nameRows = db.sheets?.['Model Name']?.rows || [];
  const warrantyRows = db.sheets?.['Model & Warranty']?.rows || [];
  warrantyIndex = warrantyRows.slice(2).filter(r=>r && r[2]).map(r=>({model:val(r[2]).toLowerCase(), text:val(r[3]), category:val(r[0]), product:val(r[1])}));
  const seen = new Set();
  modelIndex = [];
  modelRows.slice(1).forEach(r=>{
    if(!r || !r.some(x=>val(x))) return;
    const item={sku:val(r[0]), marketing:val(r[1]), keyword:val(r[2]), warranty:val(r[3]), product:val(r[4]), brand:val(r[5]), raw:r, source:'Model'};
    const key=(item.sku+'|'+item.marketing+'|'+item.keyword).toLowerCase();
    if(!seen.has(key)){seen.add(key);modelIndex.push(item);}
  });
  nameRows.slice(1).forEach(r=>{
    if(!r || !r.some(x=>val(x))) return;
    const item={sku:val(r[0]), marketing:val(r[1]), keyword:val(r[2]), warranty:'', product:'', brand:'BEKO', raw:r, source:'Model Name'};
    const key=(item.sku+'|'+item.marketing+'|'+item.keyword).toLowerCase();
    if(!seen.has(key)){seen.add(key);modelIndex.push(item);}
  });
}
function warrantyFor(item){
  const keys=[item.keyword,item.marketing].map(x=>x.toLowerCase()).filter(Boolean);
  return warrantyIndex.find(w=>keys.includes(w.model)) || null;
}
function suggestionMarkup(items){
  if(!items.length) return '<div class="suggestion-empty">No matching models found</div>';
  return items.map((m,i)=>`<button type="button" class="suggestion-item" data-model-index="${modelIndex.indexOf(m)}"><span><b>${esc(m.marketing||m.keyword||m.sku||'Unnamed model')}</b><small>${esc([m.product,m.brand,m.sku].filter(Boolean).join(' · '))}</small></span><em>${esc(m.source)}</em></button>`).join('');
}
function showSuggestions(input, box){
  const q=val(input.value).toLowerCase();
  if(q.length<1){box.classList.add('hidden');return;}
  const matches=modelIndex.filter(m=>[m.sku,m.marketing,m.keyword,m.product,m.brand].join(' ').toLowerCase().includes(q)).slice(0,12);
  box.innerHTML=suggestionMarkup(matches);
  box.classList.remove('hidden');
  box.querySelectorAll('[data-model-index]').forEach(btn=>btn.addEventListener('click',()=>{
    const item=modelIndex[Number(btn.dataset.modelIndex)];
    input.value=item.marketing||item.keyword||item.sku;
    box.classList.add('hidden');
    showModelDetails(item);
    if(input.id==='globalSearch'){setView('models');$('#sectionSearch').value=item.keyword||item.marketing||item.sku;page=0;renderTable();}
    else {$('#sectionSearch').value=item.keyword||item.marketing||item.sku;page=0;renderTable();}
  }));
}
function addYears(dateString, years){
  const d=new Date(dateString+'T12:00:00');
  if(Number.isNaN(d.getTime())) return '';
  const day=d.getDate(); d.setFullYear(d.getFullYear()+years);
  if(d.getDate()!==day) d.setDate(0);
  return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
}
function showModelDetails(item){
  const box=$('#modelDetails');
  if(!box) return;
  const w=warrantyFor(item);
  const warrantyText=w?.text || item.warranty || 'Warranty details are not listed for this model in the current database.';
  box.innerHTML=`<div class="detail-top"><div><span class="detail-kicker">SELECTED MODEL</span><h3>${esc(item.marketing||item.keyword||item.sku||'Model details')}</h3><p>${esc([item.product,item.brand,item.sku].filter(Boolean).join(' · '))}</p></div><button type="button" id="closeModelDetails" class="detail-close">×</button></div>
  <div class="warranty-copy"><b>Warranty information</b><p>${esc(warrantyText)}</p></div>
  <div class="date-calculator"><label for="purchaseDate">Purchase date</label><input type="date" id="purchaseDate"><div id="expiryResults" class="expiry-results">Select a purchase date to calculate warranty expiry.</div></div>`;
  box.classList.remove('hidden');
  $('#closeModelDetails').onclick=()=>box.classList.add('hidden');
  $('#purchaseDate').addEventListener('change',()=>{
    const date=$('#purchaseDate').value;
    const results=$('#expiryResults');
    if(!date){results.textContent='Select a purchase date to calculate warranty expiry.';return;}
    const durations=[...warrantyText.matchAll(/(\d+(?:\.\d+)?)\s*(year|years|yr|yrs|month|months)/gi)];
    if(!durations.length){results.textContent='No warranty duration found in the database, so expiry cannot be calculated.';return;}
    results.innerHTML=durations.map((d,i)=>{
      const n=Number(d[1]), unit=d[2].toLowerCase();
      const expiry=unit.startsWith('month')?addMonths(date,n):addYears(date,n);
      const label=durations.length>1?(i===0?'Warranty component 1':'Warranty component '+(i+1)):'Warranty expiry';
      return `<div class="expiry-line"><span>${label} · ${n} ${unit}</span><b>${expiry}</b></div>`;
    }).join('');
  });
}
function addMonths(dateString, months){
  const d=new Date(dateString+'T12:00:00'); if(Number.isNaN(d.getTime())) return '';
  const day=d.getDate(); d.setMonth(d.getMonth()+months); if(d.getDate()!==day)d.setDate(0);
  return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
}
function setupAutocomplete(){
  const global=$('#globalSearch'), globalBox=$('#globalSuggestions');
  const section=$('#sectionSearch'), sectionBox=$('#sectionSuggestions');
  global.addEventListener('input',()=>showSuggestions(global,globalBox));
  section.addEventListener('input',()=>{page=0;renderTable();if(currentView==='models'||currentView==='warranty')showSuggestions(section,sectionBox);else sectionBox.classList.add('hidden');});
  [global,section].forEach(input=>input.addEventListener('focus',()=>{
    if(input.value.trim()) showSuggestions(input,input===global?globalBox:sectionBox);
  }));
  document.addEventListener('click',e=>{
    if(!e.target.closest('.hero-search-wrap'))globalBox.classList.add('hidden');
    if(!e.target.closest('.search-box-wrap'))sectionBox.classList.add('hidden');
  });
  global.addEventListener('keydown',e=>{if(e.key==='Escape')globalBox.classList.add('hidden');});
}

fetch('data/database.json').then(r=>{if(!r.ok)throw new Error('Database file not found');return r.json()}).then(data=>{db=data;buildModelIndex();setupAutocomplete();renderDashboard()}).catch(err=>{console.error(err);$('#dashboardView').innerHTML='<div class="notice"><span>!</span><div><b>Database could not be loaded.</b><small>Make sure the data/database.json file is included with the website.</small></div></div>'});
