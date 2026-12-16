const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let DB={},DQM={},view='dashboard',rows=[],page=0,filtered=[],chosen=null,dqmPage=0,dqmFiltered=[],DQM_CACHE=null;
const cfg={models:['Model Finder',['Model']],warranty:['Warranty Finder',['Model & Warranty']],centers:['Service Centers',['17 Service Center']],shops:['Shop Address',['Area Maps & Shop Address']],charges:['Service Charge',['Service Charge']],problems:['Sirius Problems',['Sirius Problems','Sirius Problem']],codes:['Shop Codes',['Shop Code']],all:['All Information',null],dqm:['DQM Message',null]};
const clean=x=>x==null?'':String(x).trim(), esc=x=>clean(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nonempty=r=>r?.some(x=>clean(x));
function sheetRows(name){let a=DB.sheets?.[name]?.rows||[],start=(name==='Model & Warranty'||name==='Service Charge'||name==='Sirius Problem')?2:1;return a.slice(start).filter(nonempty).map(r=>({sheet:name,values:r,search:r.map(clean).join(' ')}))}
function getRows(v){let names=cfg[v]?.[1]||Object.keys(DB.sheets||{});return names?names.flatMap(sheetRows):[]}
function clearWorkspace(){
 $('#sectionSearch').value='';$('#modelPanel').classList.add('hidden');$('#results').innerHTML='';$('#filters').innerHTML='';$('#count').textContent='';$('#dqmSearch').value='';$('#dqmCategory').value='';$('#dqmResults').innerHTML='';$('#dqmCount').textContent='';$('#dqmPagination').innerHTML='';$('#pagination').innerHTML='';$('#globalSearch').value='';$('#suggestions').classList.add('hidden');
}
function setView(v){
 view=v;page=0;dqmPage=0;chosen=null;clearWorkspace();
 $('#home').classList.toggle('hidden',v!=='dashboard');$('#workspace').classList.toggle('hidden',v==='dashboard'||v==='dqm');$('#dqmWorkspace').classList.toggle('hidden',v!=='dqm');
 $$('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===v));$('#nav').classList.remove('open');
 if(v==='dashboard')return;
 if(v==='dqm'){renderDqm();return}
 $('#sectionName').textContent=cfg[v][0];$('#sectionTitle').textContent=cfg[v][0];rows=getRows(v);render();
}
function modelCards(){
 let q=clean($('#sectionSearch').value).toLowerCase();
 let records=(DB.models||[]).filter(m=>[m.sku,m.marketingCode,m.searchKeyword,m.warranty,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.marketingCode,x.materialDescription])].map(clean).join(' ').toLowerCase().includes(q));
 const brand=$('#brandFilter')?.value||'',product=$('#productFilter')?.value||'';
 if(brand)records=records.filter(m=>clean(m.brand).toLowerCase()===brand.toLowerCase());
 if(product)records=records.filter(m=>clean(m.product).toLowerCase()===product.toLowerCase());
 filtered=records.map(m=>({sheet:'Model',model:m,search:[m.sku,m.marketingCode,m.searchKeyword,m.warranty,m.product,m.brand].join(' ')}));
}
function render(){
 if(view==='models'){
  const oldBrand=$('#brandFilter')?.value||'',oldProduct=$('#productFilter')?.value||'';modelCards();$('#count').textContent=filtered.length.toLocaleString()+' models';
  let brands=[...new Set((DB.models||[]).map(m=>clean(m.brand)).filter(Boolean))].sort(),products=[...new Set((DB.models||[]).map(m=>clean(m.product)).filter(Boolean))].sort();
  $('#filters').innerHTML=`<select id="brandFilter"><option value="">All brands</option>${brands.map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="productFilter"><option value="">All products</option>${products.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
  $('#brandFilter').value=oldBrand;$('#productFilter').value=oldProduct;
  $('#brandFilter').onchange=()=>{page=0;render()};$('#productFilter').onchange=()=>{page=0;render()};
 }else if(view==='warranty'){
  const q=clean($('#sectionSearch').value).toLowerCase();
  let recs=(DB.warrantyRecords||[]).filter(x=>[x.category,x.product,x.model,x.warranty].map(clean).join(' ').toLowerCase().includes(q));
  filtered=recs.map(x=>({sheet:'Model & Warranty',warrantyRecord:x,search:[x.category,x.product,x.model,x.warranty].join(' ')}));
  $('#count').textContent=filtered.length.toLocaleString()+' warranty records';$('#filters').innerHTML='';
 }else{
  let q=clean($('#sectionSearch').value).toLowerCase();filtered=rows.filter(r=>r.search.toLowerCase().includes(q));$('#count').textContent=filtered.length.toLocaleString()+' records';$('#filters').innerHTML='';
 }
 const shown=filtered.slice(page*30,(page+1)*30);
 $('#results').innerHTML=shown.map((r,i)=>{
  if(view==='models'){let m=r.model,name=(m.modelNameMatches||[]).map(x=>x.materialDescription).filter(Boolean).slice(0,2).join(' / ');return `<article class="resultcard"><div class="resulthead"><b class="model-name">${esc(name||m.marketingCode||m.sku||'Model record')}</b><span>${esc(m.brand||'Brand not listed')}</span></div><p>${esc([m.product,m.marketingCode,m.sku].filter(Boolean).join(' · '))}</p><div class="model-meta"><span>SKU: ${esc(m.sku||'Not Available')}</span><span>Warranty: ${esc(m.warranty||'Not Available')}</span></div><button class="textbtn" data-detail="${page*30+i}">View model & warranty details ↗</button></article>`}
  if(view==='warranty'){let w=r.warrantyRecord;return `<article class="resultcard"><div class="resulthead"><b class="model-name">${esc(w.model||'Model not listed')}</b><span>${esc(w.category||'')}</span></div><p>${esc(w.product||'Product details not available')}</p><div class="model-meta"><span>Warranty: ${esc(w.warranty||'Not Available')}</span></div><button class="textbtn" data-detail="${page*30+i}">View product & check warranty ↗</button></article>`}
  let vals=r.values.filter(x=>clean(x));return `<article class="resultcard"><div class="resulthead"><b>${esc(vals[1]||vals[0]||r.sheet)}</b><span>${esc(r.sheet)}</span></div><p>${esc(vals.slice(2).join(' · '))}</p><button class="textbtn" data-detail="${page*30+i}">View details ↗</button></article>`;
 }).join('')||'<div class="empty">No matching information found. Try another keyword.</div>';
 const pages=Math.ceil(filtered.length/30);$('#pagination').innerHTML=pages>1?`<button id="prev" ${page===0?'disabled':''}>← Previous</button><span>Page ${page+1} of ${pages}</span><button id="next" ${page>=pages-1?'disabled':''}>Next →</button>`:'';
 $('#prev')?.addEventListener('click',()=>{page--;render()});$('#next')?.addEventListener('click',()=>{page++;render()});
 $$('[data-detail]').forEach(b=>b.onclick=()=>showDetail(filtered[Number(b.dataset.detail)]));
}
function parseWarranty(text){
 let s=clean(text),out=[],re=/(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mos?)\s*([^,&;\n]*)/ig,m;
 while((m=re.exec(s))!==null){let label=clean(m[3]).replace(/\b(warranty|guarantee)\b/ig,'').trim()||'Warranty';if(label!=='Warranty')label+=' Warranty';out.push({amount:Number(m[1]),unit:/month|mo/i.test(m[2])?'month':'year',label})}
 if(!out.length){let one=s.match(/(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mos?)/i);if(one)out.push({amount:Number(one[1]),unit:/month|mo/i.test(one[2])?'month':'year',label:'Warranty'})}
 return out;
}
function addDuration(date,p){let d=new Date(date+'T12:00:00'),day=d.getDate();if(p.unit==='month')d.setMonth(d.getMonth()+p.amount);else d.setFullYear(d.getFullYear()+p.amount);if(d.getDate()!==day)d.setDate(0);return d}
function dateLabel(d){return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}
function warrantyHTML(text,purchaseDate){
 let periods=parseWarranty(text);if(!periods.length)return '<div class="no-warranty">Warranty duration is not available in the current database. No expiry date can be calculated.</div>';
 if(!purchaseDate)return `<div class="warranty-periods">${periods.map(p=>`<span>${esc(p.label)}: <b>${p.amount} ${p.unit}${p.amount===1?'':'s'}</b></span>`).join('')}</div><p class="muted">Enter purchase date to calculate each coverage expiry and remaining days.</p>`;
 let now=new Date();now.setHours(12,0,0,0);
 return `<div class="warranty-periods">${periods.map(p=>{let exp=addDuration(purchaseDate,p),days=Math.ceil((exp-now)/86400000),active=days>=0;return `<div class="warranty-status"><div><b>${esc(p.label||'Warranty')}</b><small>${p.amount} ${p.unit}${p.amount===1?'':'s'} coverage · Expires ${dateLabel(exp)}</small></div><span class="status ${active?'active':'expired'}">${active?'Active · '+days+' days left':'Expired · '+Math.abs(days)+' days ago'}</span></div>`}).join('')}</div>`;
}
function datePanel(text){return `<div class="datebox"><label for="purchaseDate">Purchase date</label><input id="purchaseDate" type="date"><div id="expiry">${warrantyHTML(text,'')}</div></div>`}
function wireDate(text){$('#purchaseDate')?.addEventListener('change',e=>{$('#expiry').innerHTML=warrantyHTML(text,e.target.value)})}
function showDetail(r){
 chosen=r;$('#modelPanel').classList.remove('hidden');
 if(r.model||r.warrantyRecord){
  let m=r.model||{},w=r.warrantyRecord||{},matches=m.modelNameMatches||[];
  let title=matches[0]?.materialDescription||w.model||m.marketingCode||m.sku||'Product details';
  let linkedModel=(DB.models||[]).find(x=>w.model&&(clean(x.marketingCode).toLowerCase()===clean(w.model).toLowerCase()||clean(x.searchKeyword).toLowerCase()===clean(w.model).toLowerCase()));
  if(!m.sku&&!m.marketingCode&&!m.searchKeyword&&linkedModel)m=linkedModel;
  let linkedWarranty=(DB.warrantyRecords||[]).find(x=>m.marketingCode&&clean(x.model).toLowerCase()===clean(m.marketingCode).toLowerCase());
  let warrantyText=w.warranty||m.warranty||linkedWarranty?.warranty||'';
  let details=[['SKU',m.sku],['Marketing Code',m.marketingCode],['Search Keyword',m.searchKeyword],['Brand',m.brand],['Product',m.product],['Category',w.category],['Model',w.model],['Material',matches.map(x=>x.material).filter(Boolean).join(', ')],['Model Description',matches.map(x=>x.materialDescription).filter(Boolean).join(' / ')]].filter(x=>clean(x[1]));
  $('#modelPanel').innerHTML=`<div class="paneltop"><div><small>PRODUCT & WARRANTY DETAILS</small><h3>${esc(title)}</h3><p>${esc([m.brand||'',m.product||w.product||'',w.category||''].filter(Boolean).join(' · '))}</p></div><button id="closePanel">×</button></div><div class="detailgrid">${details.map(x=>`<div class="detailrow"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}${!details.length?`<div class="detailrow"><b>Model</b><span>${esc(w.model||'Not Available')}</span></div>`:''}<div class="detailrow"><b>Warranty</b><span>${esc(warrantyText||'Not Available')}</span></div></div>${datePanel(warrantyText)}<button class="copybtn" id="copyModel">Copy product information</button>`;
  wireDate(warrantyText);
  $('#copyModel').onclick=()=>copyText([...details.map(x=>x.join(': ')),`Warranty: ${warrantyText}`].join('\n'));
 }else{
  let vals=r.values.map(clean).filter(Boolean);$('#modelPanel').innerHTML=`<div class="paneltop"><div><small>${esc(r.sheet)} · DATABASE RECORD</small><h3>${esc(vals[1]||vals[0]||r.sheet)}</h3><p>${esc(vals.join(' · '))}</p></div><button id="closePanel">×</button></div><button class="copybtn" id="copyRecord">Copy record</button>`;$('#copyRecord').onclick=()=>copyText(vals.join('\n'));
 }
 $('#closePanel').onclick=()=>$('#modelPanel').classList.add('hidden');
}
function copyText(text){if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>toast('Copied to clipboard')).catch(()=>fallbackCopy(text));else fallbackCopy(text)}
function fallbackCopy(text){let t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();toast('Copied to clipboard')}
function toast(t){let n=$('#toast');if(!n){n=document.createElement('div');n.id='toast';n.className='toast';document.body.appendChild(n)}n.textContent=t;n.classList.add('show');setTimeout(()=>n.classList.remove('show'),1500)}
function suggestions(){
 let q=clean($('#globalSearch').value).toLowerCase(),box=$('#suggestions');if(!q){box.classList.add('hidden');return}
 let matches=(DB.models||[]).filter(m=>[m.sku,m.marketingCode,m.searchKeyword,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.materialDescription])].map(clean).join(' ').toLowerCase().includes(q)).slice(0,10);
 box.innerHTML=matches.map((m,i)=>`<button class="suggestion" data-suggest="${i}"><b>${esc(m.modelNameMatches?.[0]?.materialDescription||m.marketingCode||m.sku)}</b><small>${esc([m.brand,m.product,m.marketingCode,m.sku].filter(Boolean).join(' · '))}</small></button>`).join('')||'<div class="empty">No matching models</div>';box.classList.remove('hidden');
 $$('[data-suggest]').forEach(b=>b.onclick=()=>{let m=matches[+b.dataset.suggest];setView('models');$('#sectionSearch').value=m.marketingCode||m.sku;render();let r=filtered.find(x=>x.model===m);if(r)showDetail(r)});
}
function dqmEntries(){
 if(DQM_CACHE)return DQM_CACHE;
 let out=[];
 for(const [sheet,obj] of Object.entries(DQM.sheets||{})){const arr=obj.rows||[];
  if(sheet==='Message Template'){arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:r[0],bn:r[1],en:r[2],enAlt:r[3]}))}
  else if(sheet==='Raw Deta'){arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:r[0],bn:r[1],en:null}))}
  else if(sheet==='AC'){arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:r[0],bn:r[1],en:r[2]}))}
  else if(sheet==='Wrap-up'){arr.slice(1).filter(nonempty).forEach(r=>out.push({sheet,title:[r[0],r[1],r[2],r[3]].filter(Boolean).join(' · '),bn:r.slice(4).filter(Boolean).join('\n'),en:null,meta:r.slice(0,4)}))}
 }DQM_CACHE=out;return out;
}
function renderDqm(){
 const q=clean($('#dqmSearch').value).toLowerCase(),cat=$('#dqmCategory').value||'';
 const entries=dqmEntries().filter(x=>(!cat||x.sheet===cat)&&[x.title,x.bn,x.en,x.enAlt,...(x.meta||[])].map(clean).join(' ').toLowerCase().includes(q));
 dqmFiltered=entries;$('#dqmCount').textContent=entries.length.toLocaleString()+' messages / records';
 const shown=entries.slice(dqmPage*20,(dqmPage+1)*20);
 $('#dqmResults').innerHTML=shown.map((x,i)=>`<article class="dqm-card"><div class="dqm-card-head"><b>${esc(x.title||'Untitled message')}</b><span class="dqm-tag">${esc(x.sheet)}</span></div>${x.bn?`<div class="dqm-lang"><small>Bangla / Message</small><p class="dqm-message">${esc(x.bn)}</p><button class="copybtn" data-copy-bn="${dqmPage*20+i}">Copy Bangla / Message</button></div>`:''}${x.en?`<div class="dqm-lang"><small>English</small><p class="dqm-message">${esc(x.en)}</p><button class="copybtn" data-copy-en="${dqmPage*20+i}">Copy English</button></div>`:''}${x.enAlt?`<div class="dqm-lang"><small>English (Alternative)</small><p class="dqm-message">${esc(x.enAlt)}</p><button class="copybtn" data-copy-alt="${dqmPage*20+i}">Copy alternative</button></div>`:''}</article>`).join('')||'<div class="empty">No DQM message found. Try another keyword.</div>';
 const pages=Math.ceil(entries.length/20);$('#dqmPagination').innerHTML=pages>1?`<button id="dqmPrev" ${dqmPage===0?'disabled':''}>← Previous</button><span>Page ${dqmPage+1} of ${pages}</span><button id="dqmNext" ${dqmPage>=pages-1?'disabled':''}>Next →</button>`:'';
 $('#dqmPrev')?.addEventListener('click',()=>{dqmPage--;renderDqm()});$('#dqmNext')?.addEventListener('click',()=>{dqmPage++;renderDqm()});
 $$('[data-copy-bn]').forEach(b=>b.onclick=()=>copyText(dqmFiltered[+b.dataset.copyBn]?.bn||''));$$('[data-copy-en]').forEach(b=>b.onclick=()=>copyText(dqmFiltered[+b.dataset.copyEn]?.en||''));$$('[data-copy-alt]').forEach(b=>b.onclick=()=>copyText(dqmFiltered[+b.dataset.copyAlt]?.enAlt||''));
}
function init(){
 Promise.all([fetch('data/database.json').then(r=>{if(!r.ok)throw Error('Database could not load');return r.json()}),fetch('data/dqm.json').then(r=>{if(!r.ok)throw Error('DQM database could not load');return r.json()})]).then(([db,dqm])=>{
 DB=db;DQM=dqm;$('#modelCount').textContent=(DB.models||[]).length.toLocaleString()+' records';$('#warrantyCount').textContent=(DB.warrantyRecords||[]).length.toLocaleString()+' records';$('#centerCount').textContent=(DB.sheets['17 Service Center'].rows.length-1)+' locations';$('#shopCount').textContent=(DB.sheets['Area Maps & Shop Address'].rows.length-1)+' addresses';$('#chargeCount').textContent=(DB.sheets['Service Charge'].rows.length-2)+' entries';$('#problemCount').textContent='Search database';$('#codeCount').textContent=(DB.sheets['Shop Code'].rows.length-1)+' records';$('#dqmCountTile').textContent=dqmEntries().length.toLocaleString()+' records';
 }).catch(e=>{console.error(e);$('#loadError').textContent='Database could not load. Please refresh the page.'});
}
$$('[data-nav]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.nav)));$('#back').onclick=()=>setView('dashboard');$('#sectionSearch').oninput=()=>{page=0;render()};$('#clear').onclick=()=>{$('#sectionSearch').value='';page=0;render()};
$('#globalSearch').oninput=suggestions;$('#globalSearch').onkeydown=e=>{if(e.key==='Enter'){let q=clean(e.target.value);setView('models');$('#sectionSearch').value=q;render()}};$('#searchBtn').onclick=()=>$('#globalSearch').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
$('#menu').onclick=()=>$('#nav').classList.toggle('open');$('#dqmSearch').oninput=()=>{dqmPage=0;renderDqm()};$('#dqmCategory').onchange=()=>{dqmPage=0;renderDqm()};$('#dqmClear').onclick=()=>{$('#dqmSearch').value='';$('#dqmCategory').value='';dqmPage=0;renderDqm()};
document.addEventListener('click',e=>{if(!e.target.closest('.searchwrap'))$('#suggestions').classList.add('hidden')});init();


// --- Supabase-powered Admin and live model/warranty data ---
(()=>{
 const SUPABASE_URL='https://kyzfmsvrbioamtyydxeb.supabase.co';
 const SUPABASE_KEY='sb_publishable_Vi_JKaOXUVYkW55arv0DtQ_A55HiO1U';
 const sb=window.supabase?.createClient(SUPABASE_URL,SUPABASE_KEY);
 if(!sb){console.error('Supabase client did not load');return}
 const el=id=>document.getElementById(id);
 let adminPage=0,adminRows=[],adminTotal=0;
 const pageSize=25;
 const msg=(s,bad=false)=>{el('adminMessage').textContent=s;el('adminMessage').className=bad?'error':''};
 async function loadLiveFinderData(){
  try{
   const [m,w]=await Promise.all([
    sb.from('app_records').select('payload').eq('record_type','model').order('id').range(0,4999),
    sb.from('app_records').select('payload').eq('record_type','warranty').order('id').range(0,999)
   ]);
   if(m.error||w.error)throw m.error||w.error;
   if(typeof DB!=='undefined'){DB.models=(m.data||[]).map(x=>x.payload);DB.warrantyRecords=(w.data||[]).map(x=>x.payload);
    el('modelCount').textContent=DB.models.length.toLocaleString()+' records';
    el('warrantyCount').textContent=DB.warrantyRecords.length.toLocaleString()+' records';
    if(view==='models'||view==='warranty')render();
   }
  }catch(e){console.warn('Live finder data unavailable; static database remains active.',e)}
 }
 async function showAdmin(){
  el('adminModal').classList.remove('hidden');el('adminPassword').value='';msg('');
  const {data:{session}}=await sb.auth.getSession();
  if(session)await checkAdmin();
  else {el('adminLogin').classList.remove('hidden');el('adminPanel').classList.add('hidden')}
 }
 async function checkAdmin(){
  const {data,error}=await sb.rpc('is_current_user_admin');
  if(error||data!==true){await sb.auth.signOut();el('adminLogin').classList.remove('hidden');el('adminPanel').classList.add('hidden');msg('This account does not have Admin permission.',true);return}
  el('adminLogin').classList.add('hidden');el('adminPanel').classList.remove('hidden');
  ensureProfileMenu();await refreshProfile();
  adminPage=0;await loadAdminRecords();
 }
 async function signIn(){
  const email=el('adminEmail').value.trim(),password=el('adminPassword').value;
  if(!email||!password){msg('Enter your email and password.',true);return}
  el('adminSignIn').disabled=true;msg('Signing in…');
  const {error}=await sb.auth.signInWithPassword({email,password});
  el('adminSignIn').disabled=false;
  if(error){msg(error.message,true);return}
  await checkAdmin();
 }
 async function loadAdminRecords(){
  const type=el('adminType').value,q=el('adminSearch').value.trim().toLowerCase();
  const {data,error}=await sb.from('app_records').select('id,record_type,source_id,payload,updated_at').eq('record_type',type).order('id',{ascending:true}).range(0,4999);
  if(error){el('adminRecords').textContent=error.message;return}
  const matches=(data||[]).filter(r=>!q||String(r.source_id||'').toLowerCase().includes(q)||JSON.stringify(r.payload||{}).toLowerCase().includes(q));
  adminTotal=matches.length;adminRows=matches.slice(adminPage*pageSize,(adminPage+1)*pageSize);
  el('adminRecords').innerHTML=adminRows.map(r=>{const p=r.payload||{};const title=r.record_type==='model'?(p.marketingCode||p.sku||p.searchKeyword):(r.record_type==='warranty'?(p.model||p.product):(p.title||p.model||p.name||p.product||p.message||p.subject));const detail=r.record_type==='model'?[p.sku,p.product,p.brand].filter(Boolean).join(' · '):(r.record_type==='warranty'?[p.product,p.category].filter(Boolean).join(' · '):(r.record_type==='dqm'?(p.message||p.description||p.query||'DQM entry'):'Database row'));return '<article class="admin-record"><div><b>#'+r.id+' · '+escapeHtml(title||('Record '+r.source_id))+'</b><small>'+escapeHtml(detail||('Source ID: '+r.source_id))+' · Updated '+new Date(r.updated_at).toLocaleString()+'</small></div><div class="admin-record-actions"><button data-edit="'+r.id+'">Edit JSON</button><button class="admin-delete" data-delete="'+r.id+'">Delete</button></div></article>'}).join('')||'<p>No records found.</p>';
  el('adminPage').textContent=(adminPage+1)+' / '+Math.max(1,Math.ceil(adminTotal/pageSize))+' · '+adminTotal+' records';
  el('adminPrev').disabled=adminPage===0;el('adminNext').disabled=(adminPage+1)*pageSize>=adminTotal;
  el('adminRecords').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editRecord(Number(b.dataset.edit)));
  el('adminRecords').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteRecord(Number(b.dataset.delete)));
 }
 function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function ensureEditModal(){
  if(el('recordEditModal'))return;
  const modal=document.createElement('div');modal.id='recordEditModal';modal.className='record-edit-modal hidden';modal.innerHTML='<div class="record-edit-dialog"><div class="record-edit-head"><div><small>DATABASE MANAGEMENT</small><h3 id="recordEditTitle">Edit record</h3><p>Update each field below, then save your changes.</p></div><button type="button" id="recordEditClose" aria-label="Close">×</button></div><form id="recordEditForm"><div id="recordEditFields" class="record-edit-fields"></div><div class="record-edit-actions"><span id="recordEditError" role="status"></span><button type="button" class="admin-secondary" id="recordEditCancel">Cancel</button><button type="submit" id="recordEditSave">Save Changes</button></div></form></div>';
  document.body.appendChild(modal);
  el('recordEditClose').onclick=el('recordEditCancel').onclick=()=>modal.classList.add('hidden');
  modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.add('hidden')});
 }
 function fieldLabel(k){return k.replace(/([A-Z])/g,' $1').replace(/[_-]/g,' ').replace(/^./,s=>s.toUpperCase())}
 async function editRecord(id){
  const row=adminRows.find(x=>x.id===id);if(!row)return;
  ensureEditModal();
  const payload=row.payload&&typeof row.payload==='object'?row.payload:{};
  el('recordEditTitle').textContent='Edit '+(row.record_type==='model'?'Model':row.record_type==='warranty'?'Warranty':row.record_type==='dqm'?'DQM':'Database')+' · #'+row.id;
  el('recordEditError').textContent='';
  const keys=Object.keys(payload);
  el('recordEditFields').innerHTML=keys.map((k,i)=>{
   const v=payload[k],id='editField'+i,label=fieldLabel(k);
   if(v!==null&&typeof v==='object')return '<label class="record-edit-field record-edit-wide"><span>'+escapeHtml(label)+'</span><small>Structured data (JSON)</small><textarea data-key="'+escapeHtml(k)+'" data-kind="json" rows="5">'+escapeHtml(JSON.stringify(v,null,2))+'</textarea></label>';
   return '<label class="record-edit-field"><span>'+escapeHtml(label)+'</span><input data-key="'+escapeHtml(k)+'" data-kind="'+(typeof v)+'" type="'+(typeof v==='number'?'number':'text')+'" value="'+escapeHtml(v??'')+'"></label>';
  }).join('')||'<p>No editable fields found in this record.</p>';
  const modal=el('recordEditModal');modal.classList.remove('hidden');
  el('recordEditForm').onsubmit=async e=>{
   e.preventDefault();const btn=el('recordEditSave');btn.disabled=true;btn.textContent='Saving…';el('recordEditError').textContent='';
   const updated={...payload};
   try{
    el('recordEditFields').querySelectorAll('[data-key]').forEach(input=>{
     const k=input.dataset.key,kind=input.dataset.kind;
     if(kind==='json')updated[k]=JSON.parse(input.value);
     else if(kind==='number')updated[k]=input.value===''?null:Number(input.value);
     else if(kind==='boolean')updated[k]=input.value==='true';
     else updated[k]=input.value;
    });
   }catch(err){el('recordEditError').textContent='Invalid JSON in structured field: '+err.message;btn.disabled=false;btn.textContent='Save Changes';return}
   const {error}=await sb.from('app_records').update({payload:updated,updated_at:new Date().toISOString()}).eq('id',id);
   btn.disabled=false;btn.textContent='Save Changes';
   if(error){el('recordEditError').textContent=error.message;return}
   modal.classList.add('hidden');msg('Record updated successfully.');await loadAdminRecords();await loadLiveFinderData();
  };
 }
 function ensureProfileMenu(){
  if(el('adminProfileArea'))return;
  const area=document.createElement('div');area.id='adminProfileArea';area.className='admin-profile-area';
  area.innerHTML='<button type="button" id="adminProfileToggle" class="admin-profile-toggle"><span class="admin-avatar">A</span><span class="admin-profile-copy"><b>Logged in as</b><small id="adminProfileEmail">Admin account</small></span><span class="admin-profile-chevron">⌄</span></button><div id="adminProfileMenu" class="admin-profile-menu hidden"><button type="button" id="adminEditProfile">Edit Profile</button><button type="button" id="adminChangePassword">Change Password</button><button type="button" id="adminProfileSignOut">Sign out</button></div>';
  el('adminPanel').appendChild(area);
  el('adminProfileToggle').onclick=()=>el('adminProfileMenu').classList.toggle('hidden');
  el('adminEditProfile').onclick=async()=>{
   const {data:{user}}=await sb.auth.getUser();const current=user?.user_metadata?.full_name||'';
   const name=prompt('Display name:',current);if(name===null)return;
   const {error}=await sb.auth.updateUser({data:{...user.user_metadata,full_name:name.trim()}});
   if(error){alert(error.message);return}await refreshProfile();el('adminProfileMenu').classList.add('hidden');msg('Profile updated.');
  };
  el('adminChangePassword').onclick=async()=>{
   const password=prompt('Enter a new password (at least 8 characters):');if(password===null)return;
   if(password.length<8){alert('Use at least 8 characters.');return}
   const {error}=await sb.auth.updateUser({password});if(error){alert(error.message);return}
   el('adminProfileMenu').classList.add('hidden');msg('Password updated successfully.');
  };
  el('adminProfileSignOut').onclick=()=>el('adminSignOut').click();
 }
 async function refreshProfile(){
  const {data:{user}}=await sb.auth.getUser();if(!user)return;
  const label=user.user_metadata?.full_name||user.email||'Admin';
  el('adminWelcome').textContent='Signed in: '+(user.email||'Admin');
  el('adminProfileEmail').textContent=label+(user.email?' · '+user.email:'');
  el('adminProfileToggle').querySelector('.admin-avatar').textContent=(label.trim()[0]||'A').toUpperCase();
 }
 async function addRecord(){
  const type=el('adminType').value,source=prompt('New source ID (unique label):','new-'+Date.now());if(source===null)return;
  const raw=prompt('Enter record payload as JSON:',type==='model'?'{"sku":"","marketingCode":"","searchKeyword":"","brand":"","product":"","warranty":"","modelNameMatches":[]}':type==='warranty'?'{"model":"","product":"","category":"","warranty":""}':'{}');
  if(raw===null)return;let payload;try{payload=JSON.parse(raw)}catch(e){alert('Invalid JSON.');return}
  const {error}=await sb.from('app_records').insert({record_type:type,source_id:source,payload});
  if(error){alert(error.message);return}adminPage=0;await loadAdminRecords();await loadLiveFinderData();
 }
 async function deleteRecord(id){
  if(!confirm('Delete record #'+id+'? This cannot be undone.'))return;
  const {error}=await sb.from('app_records').delete().eq('id',id);if(error){alert(error.message);return}
  await loadAdminRecords();await loadLiveFinderData();
 }
 function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"'}
 async function exportCsv(){
  const type=el('adminType').value;const {data,error}=await sb.from('app_records').select('id,record_type,source_id,payload').eq('record_type',type).order('id');
  if(error){alert(error.message);return}
  const csv=['id,record_type,source_id,payload',...(data||[]).map(r=>[r.id,r.record_type,r.source_id,JSON.stringify(r.payload)].map(csvCell).join(','))].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='singer-info-'+type+'.csv';a.click();URL.revokeObjectURL(a.href);
 }
 async function importCsv(file){
  const text=await file.text(),lines=text.split(/\r?\n/).filter(Boolean);if(lines.length<2)return alert('CSV is empty.');
  const parseLine=line=>{let out=[],v='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&q&&line[i+1]==='"'){v+='"';i++}else if(c==='"')q=!q;else if(c===','&&!q){out.push(v);v=''}else v+=c}out.push(v);return out};
  const headers=parseLine(lines[0]),idx=Object.fromEntries(headers.map((h,i)=>[h,i]));
  if(!['record_type','source_id','payload'].every(k=>idx[k]!==undefined))return alert('CSV must contain record_type, source_id and payload columns.');
  const records=lines.slice(1).map(line=>{const a=parseLine(line);return {record_type:a[idx.record_type],source_id:a[idx.source_id],payload:JSON.parse(a[idx.payload])}}).filter(r=>r.record_type===el('adminType').value);
  if(!records.length)return alert('No matching records in this CSV.');
  if(!confirm('Import '+records.length+' records as new rows? Existing records will not be overwritten.'))return;
  for(let i=0;i<records.length;i+=100){const {error}=await sb.from('app_records').insert(records.slice(i,i+100));if(error){alert('Import stopped: '+error.message);return}}
  alert('Imported '+records.length+' records.');await loadAdminRecords();await loadLiveFinderData();
 }
 el('adminSignIn').onclick=signIn;el('adminPassword').onkeydown=e=>{if(e.key==='Enter')signIn()};
 el('adminClose').onclick=()=>el('adminModal').classList.add('hidden');
 el('adminSignOut').onclick=async()=>{await sb.auth.signOut();el('adminPanel').classList.add('hidden');el('adminLogin').classList.remove('hidden');msg('Signed out.')};
 el('adminType').onchange=()=>{adminPage=0;loadAdminRecords()};el('adminSearch').oninput=()=>{adminPage=0;loadAdminRecords()};
 el('adminAdd').onclick=addRecord;el('adminExport').onclick=exportCsv;
 el('adminImport').onchange=e=>{if(e.target.files[0])importCsv(e.target.files[0]);e.target.value=''};
 el('adminPrev').onclick=()=>{if(adminPage>0){adminPage--;loadAdminRecords()}};
 el('adminNext').onclick=()=>{adminPage++;loadAdminRecords()};
 const adminBtn=document.querySelector('.footer-admin');
 if(adminBtn){adminBtn.removeAttribute('aria-disabled');adminBtn.style.cursor='pointer';adminBtn.innerHTML='<span>♙</span><b>Admin Login</b><small>Secure access</small>';adminBtn.setAttribute('role','button');adminBtn.tabIndex=0;adminBtn.onclick=showAdmin;adminBtn.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showAdmin()}}}
 sb.auth.onAuthStateChange((_event,session)=>{if(!session&& !el('adminModal').classList.contains('hidden')){el('adminPanel').classList.add('hidden')}});
 setTimeout(loadLiveFinderData,1200);
})();
