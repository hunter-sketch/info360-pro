
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let DB={},DQM={},view='dashboard',rows=[],page=0,filtered=[],chosen=null,dqmPage=0,dqmFiltered=[];
const cfg={
 models:['Model Finder',['Model']],warranty:['Warranty Finder',['Model & Warranty']],
 centers:['Service Centers',['17 Service Center']],shops:['Shop Address',['Area Maps & Shop Address']],
 charges:['Service Charge',['Service Charge']],problems:['Sirius Problems',['Sirius Problems','Sirius Problem']],
 codes:['Shop Codes',['Shop Code']],all:['All Information',null],dqm:['DQM Message',null]
};
const clean=x=>x==null?'':String(x).trim();
const esc=x=>clean(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nonempty=r=>r?.some(x=>clean(x));
function sheetRows(name){
 let a=DB.sheets?.[name]?.rows||[],start=0;
 if(name==='Model & Warranty'||name==='Service Charge')start=2;
 if(name==='Sirius Problem')start=2;
 return a.slice(start).filter(nonempty).map(r=>({sheet:name,values:r,search:r.map(clean).join(' ')}));
}
function getRows(v){let names=cfg[v]?.[1]||Object.keys(DB.sheets||{});return names?names.flatMap(sheetRows):[]}
function setView(v){
 view=v;page=0;chosen=null;
 $('#home').classList.toggle('hidden',v!=='dashboard');
 $('#workspace').classList.toggle('hidden',v==='dashboard');
 $('#dqmWorkspace').classList.toggle('hidden',v!=='dqm');
 $$('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===v));
 if(v==='dashboard')return;
 if(v==='dqm'){renderDqm();return}
 $('#sectionName').textContent=cfg[v][0];$('#sectionTitle').textContent=cfg[v][0];
 $('#sectionSearch').value='';$('#modelPanel').classList.add('hidden');rows=getRows(v);render();
}
function modelCards(){
 let q=clean($('#sectionSearch').value).toLowerCase();
 let records=(DB.models||[]).filter(m=>{
   let searchable=[m.sku,m.marketingCode,m.searchKeyword,m.warranty,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.marketingCode,x.materialDescription])].map(clean).join(' ').toLowerCase();
   return searchable.includes(q);
 });
 let brand=$('#brandFilter')?.value||'';
 let product=$('#productFilter')?.value||'';
 if(brand)records=records.filter(m=>clean(m.brand).toLowerCase()===brand.toLowerCase());
 if(product)records=records.filter(m=>clean(m.product).toLowerCase()===product.toLowerCase());
 filtered=records.map(m=>({sheet:'Model',model:m,search:[m.sku,m.marketingCode,m.searchKeyword,m.warranty,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.materialDescription])].join(' ')}));
}
function render(){
 if(view==='models'){
   modelCards();
   $('#count').textContent=filtered.length.toLocaleString()+' models';
   let brands=[...new Set((DB.models||[]).map(m=>clean(m.brand)).filter(Boolean))].sort();
   let products=[...new Set((DB.models||[]).map(m=>clean(m.product)).filter(Boolean))].sort();
   $('#filters').innerHTML=`<select id="brandFilter" aria-label="Brand filter"><option value="">All brands</option>${brands.map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="productFilter" aria-label="Product filter"><option value="">All products</option>${products.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
   $('#brandFilter').onchange=render;$('#productFilter').onchange=render;
 }else{
   let q=clean($('#sectionSearch').value).toLowerCase();
   filtered=rows.filter(r=>r.search.toLowerCase().includes(q));
   $('#count').textContent=filtered.length.toLocaleString()+' results';$('#filters').innerHTML='';
 }
 let shown=filtered.slice(page*30,(page+1)*30);
 $('#results').innerHTML=shown.map((r,i)=>{
   if(view==='models'){
     let m=r.model, name=(m.modelNameMatches||[]).map(x=>x.materialDescription).filter(Boolean).slice(0,2).join(' / ');
     return `<article class="resultcard"><div class="resulthead"><b class="model-name">${esc(name||m.marketingCode||m.sku||'Model record')}</b><span>${esc(m.brand||'Brand not listed')}</span></div><p>${esc([m.product,m.marketingCode,m.sku].filter(Boolean).join(' · '))}</p><div class="model-meta">${m.modelNameMatchCount?`<span>Material match: ${m.modelNameMatchCount}</span>`:''}${m.warranty?`<span>Warranty: ${esc(m.warranty)}</span>`:'<span>Warranty: Not Available</span>'}</div><button class="textbtn" data-detail="${page*30+i}">View details ↗</button></article>`;
   }
   let vals=r.values.filter(x=>clean(x));
   return `<article class="resultcard"><div class="resulthead"><b>${esc(vals[1]||vals[0]||r.sheet)}</b><span>${esc(r.sheet)}</span></div><p>${esc(vals.slice(2).join(' · '))}</p><button class="textbtn" data-detail="${page*30+i}">View details ↗</button></article>`;
 }).join('')||'<div class="empty">No matching information found. Try another keyword.</div>';
 let pages=Math.ceil(filtered.length/30);
 $('#pagination').innerHTML=pages>1?`<button id="prev" ${page===0?'disabled':''}>← Previous</button><span>Page ${page+1} of ${pages}</span><button id="next" ${page>=pages-1?'disabled':''}>Next →</button>`:'';
 $('#prev')?.addEventListener('click',()=>{page--;render()});$('#next')?.addEventListener('click',()=>{page++;render()});
 $$('[data-detail]').forEach(b=>b.onclick=()=>showDetail(filtered[Number(b.dataset.detail)]));
}
function showDetail(r){
 chosen=r;$('#modelPanel').classList.remove('hidden');
 if(r.model){
   let m=r.model, matches=m.modelNameMatches||[];
   let modelInfo=matches.map(x=>`<div class="detailrow"><b>Material</b><span>${esc(x.material)}</span></div><div class="detailrow"><b>Model Name / Description</b><span>${esc(x.materialDescription)}</span></div>`).join('');
   $('#modelPanel').innerHTML=`<div class="paneltop"><div><small>MODEL DATABASE RECORD</small><h3>${esc(matches[0]?.materialDescription||m.marketingCode||m.sku||'Model details')}</h3><p>${esc([m.brand,m.product].filter(Boolean).join(' · '))}</p></div><button id="closePanel">×</button></div><div class="detailgrid"><div class="detailrow"><b>SKU</b><span>${esc(m.sku||'Not Available')}</span></div><div class="detailrow"><b>Marketing Code</b><span>${esc(m.marketingCode||'Not Available')}</span></div><div class="detailrow"><b>Search Keyword</b><span>${esc(m.searchKeyword||'Not Available')}</span></div><div class="detailrow"><b>Warranty</b><span>${esc(m.warranty||'Not Available')}</span></div>${modelInfo||'<div class="detailrow"><b>Model Name</b><span>No exact Marketing Code match found in Model Name.xlsx</span></div>'}</div><div class="datebox"><label for="purchaseDate">Purchase date</label><input id="purchaseDate" type="date"><div id="expiry">Select purchase date. Warranty expiry will be calculated only when a clear warranty duration exists in this record.</div></div><button class="copybtn" id="copyModel">Copy model information</button>`;
   $('#copyModel').onclick=()=>copyText([m.sku,m.marketingCode,m.searchKeyword,m.brand,m.product,m.warranty,...matches.map(x=>x.materialDescription)].filter(Boolean).join('\n'));
   $('#purchaseDate').onchange=e=>{
     let duration=m.warranty||'';
     let match=duration.match(/(\d+(?:\.\d+)?)\s*(year|years|yr|yrs|month|months)/i);
     if(!match){$('#expiry').textContent='Warranty duration is not explicitly available in the model record. Expiry cannot be calculated.';return}
     let d=new Date(e.target.value+'T12:00:00');if(Number.isNaN(d.getTime()))return;
     let n=Number(match[1]),unit=match[2].toLowerCase(),day=d.getDate();
     if(unit.startsWith('month'))d.setMonth(d.getMonth()+n);else d.setFullYear(d.getFullYear()+n);
     if(d.getDate()!==day)d.setDate(0);
     let expiry=d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
     let diff=Math.ceil((d-new Date())/86400000);
     $('#expiry').textContent=`Calculated expiry: ${expiry} · ${diff>=0?diff+' days remaining':Math.abs(diff)+' days ago'}. Verify official warranty terms.`;
   };
 }else{
   let vals=r.values.map(clean).filter(Boolean);
   $('#modelPanel').innerHTML=`<div class="paneltop"><div><small>${esc(r.sheet)} · DATABASE RECORD</small><h3>${esc(vals[1]||vals[0]||r.sheet)}</h3><p>${esc(vals.join(' · '))}</p></div><button id="closePanel">×</button></div><button class="copybtn" id="copyRecord">Copy record</button>`;
   $('#copyRecord').onclick=()=>copyText(vals.join('\n'));
 }
 $('#closePanel').onclick=()=>$('#modelPanel').classList.add('hidden');
}
function copyText(text){if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>alert('Copied to clipboard')).catch(()=>fallbackCopy(text))}else fallbackCopy(text)}
function fallbackCopy(text){let t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();alert('Copied to clipboard')}
function suggestions(){
 let q=clean($('#globalSearch').value).toLowerCase(),box=$('#suggestions');
 if(!q){box.classList.add('hidden');return}
 let matches=(DB.models||[]).filter(m=>[m.sku,m.marketingCode,m.searchKeyword,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.materialDescription])].map(clean).join(' ').toLowerCase().includes(q)).slice(0,10);
 box.innerHTML=matches.map((m,i)=>`<button class="suggestion" data-suggest="${i}"><b>${esc(m.modelNameMatches?.[0]?.materialDescription||m.marketingCode||m.sku)}</b><small>${esc([m.brand,m.product,m.marketingCode,m.sku].filter(Boolean).join(' · '))}</small></button>`).join('')||'<div class="empty">No matching models</div>';
 box.classList.remove('hidden');
 $$('[data-suggest]').forEach(b=>b.onclick=()=>{let m=matches[+b.dataset.suggest];box.classList.add('hidden');setView('models');$('#sectionSearch').value=m.marketingCode||m.sku;render();let r=filtered.find(x=>x.model===m);if(r)showDetail(r)});
}
function dqmEntries(){
 let out=[];
 for(const [sheet,obj] of Object.entries(DQM.sheets||{})){
   const arr=obj.rows||[];
   if(sheet==='Message Template'){
     arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:r[0],bn:r[1],en:r[2],enAlt:r[3]}));
   }else if(sheet==='Raw Deta'){
     arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:r[0],bn:r[1],en:null}));
   }else if(sheet==='AC'){
     arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:r[0],bn:r[1],en:r[2]}));
   }else if(sheet==='Wrap-up'){
     arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:[r[0],r[1],r[2],r[3]].filter(Boolean).join(' · '),bn:r.slice(4).filter(Boolean).join('\n'),en:null,meta:r.slice(0,4)}));
   }
 }
 return out;
}
function renderDqm(){
 const q=clean($('#dqmSearch').value).toLowerCase(),cat=$('#dqmCategory').value||'';
 const entries=dqmEntries().filter(x=>(!cat||x.sheet===cat)&&[x.title,x.bn,x.en,x.enAlt,...(x.meta||[])].map(clean).join(' ').toLowerCase().includes(q));
 dqmFiltered=entries;$('#dqmCount').textContent=entries.length.toLocaleString()+' templates / records';
 const shown=entries.slice(dqmPage*20,(dqmPage+1)*20);
 $('#dqmResults').innerHTML=shown.map((x,i)=>`<article class="dqm-card"><div class="dqm-card-head"><b>${esc(x.title||'Untitled message')}</b><span class="dqm-tag">${esc(x.sheet)}</span></div>${x.bn?`<div class="dqm-lang"><small>Bangla</small><p class="dqm-message">${esc(x.bn)}</p><button class="copybtn" data-copy-bn="${dqmPage*20+i}">Copy Bangla</button></div>`:''}${x.en?`<div class="dqm-lang"><small>English</small><p class="dqm-message">${esc(x.en)}</p><button class="copybtn" data-copy-en="${dqmPage*20+i}">Copy English</button></div>`:''}${x.enAlt?`<div class="dqm-lang"><small>English (Alternative)</small><p class="dqm-message">${esc(x.enAlt)}</p><button class="copybtn" data-copy-alt="${dqmPage*20+i}">Copy alternative</button></div>`:''}</article>`).join('')||'<div class="empty">No DQM message found. Try another keyword.</div>';
 const pages=Math.ceil(entries.length/20);
 $('#dqmPagination').innerHTML=pages>1?`<button id="dqmPrev" ${dqmPage===0?'disabled':''}>← Previous</button><span>Page ${dqmPage+1} of ${pages}</span><button id="dqmNext" ${dqmPage>=pages-1?'disabled':''}>Next →</button>`:'';
 $('#dqmPrev')?.addEventListener('click',()=>{dqmPage--;renderDqm()});$('#dqmNext')?.addEventListener('click',()=>{dqmPage++;renderDqm()});
 $$('[data-copy-bn]').forEach(b=>b.onclick=()=>copyText(dqmFiltered[+b.dataset.copyBn]?.bn||''));
 $$('[data-copy-en]').forEach(b=>b.onclick=()=>copyText(dqmFiltered[+b.dataset.copyEn]?.en||''));
 $$('[data-copy-alt]').forEach(b=>b.onclick=()=>copyText(dqmFiltered[+b.dataset.copyAlt]?.enAlt||''));
}
function init(){
 Promise.all([fetch('data/database.json').then(r=>{if(!r.ok)throw Error('Database could not load');return r.json()}),fetch('data/dqm.json').then(r=>{if(!r.ok)throw Error('DQM database could not load');return r.json()})])
 .then(([db,dqm])=>{
   DB=db;DQM=dqm;
   $('#modelCount').textContent=(DB.models||[]).length.toLocaleString()+' records';
   $('#warrantyCount').textContent=(DB.sheets['Model & Warranty'].rows.length-2).toLocaleString()+' records';
   $('#centerCount').textContent=(DB.sheets['17 Service Center'].rows.length-1)+' locations';
   $('#shopCount').textContent=(DB.sheets['Area Maps & Shop Address'].rows.length-1)+' addresses';
   $('#chargeCount').textContent=(DB.sheets['Service Charge'].rows.length-2)+' entries';
   $('#problemCount').textContent='Search database';
   $('#codeCount').textContent=(DB.sheets['Shop Code'].rows.length-1)+' records';
   $('#dqmCountTile').textContent=dqmEntries().length.toLocaleString()+' records';
 }).catch(e=>alert(e.message));
}
$$('[data-nav]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.nav)));
$('#back').onclick=()=>setView('dashboard');
$('#sectionSearch').oninput=()=>{page=0;render()};
$('#clear').onclick=()=>{$('#sectionSearch').value='';render()};
$('#globalSearch').oninput=suggestions;
$('#globalSearch').onkeydown=e=>{if(e.key==='Enter'){let q=clean(e.target.value);setView('models');$('#sectionSearch').value=q;render();$('#suggestions').classList.add('hidden')}};
$('#searchBtn').onclick=()=>$('#globalSearch').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
$('#menu').onclick=()=>$('#nav').classList.toggle('open');
$('#dqmSearch').oninput=()=>{dqmPage=0;renderDqm()};
$('#dqmCategory').onchange=()=>{dqmPage=0;renderDqm()};
$('#dqmClear').onclick=()=>{$('#dqmSearch').value='';$('#dqmCategory').value='';dqmPage=0;renderDqm()};
document.addEventListener('click',e=>{if(!e.target.closest('.searchwrap'))$('#suggestions').classList.add('hidden')});
init();
