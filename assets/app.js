const finderRecordIds=new WeakMap();
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let DB={},DQM={},view='dashboard',rows=[],page=0,filtered=[],chosen=null,dqmPage=0,dqmFiltered=[],DQM_CACHE=null;
const cfg={models:['Model Finder',['Model']],warranty:['Warranty Finder',['Model & Warranty']],centers:['Service Centers',['17 Service Center']],all:['All Information',null],dqm:['DQM Message',null],'shop-address':['Shop Address',null],'service-charge':['Service Charge',null],'shop-codes':['Shop Codes',null]};
const maintenanceViews=new Set(['shop-address','service-charge','shop-codes']);
const clean=x=>x==null?'':String(x).trim(), esc=x=>clean(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nonempty=r=>r?.some(x=>clean(x));
function sheetRows(name){let a=DB.sheets?.[name]?.rows||[],start=(name==='Model & Warranty'||name==='Service Charge')?2:1;return a.slice(start).filter(nonempty).map(r=>({sheet:name,values:r,search:r.map(clean).join(' ')}))}
function getRows(v){let names=cfg[v]?.[1]||Object.keys(DB.sheets||{});if(v==='all')names=names.filter(n=>!['Area Maps & Shop Address','Shop Code','Service Charge'].includes(n));return names?names.flatMap(sheetRows):[]}
function clearWorkspace(){
 $('#sectionSearch').value='';$('#modelPanel').classList.add('hidden');$('#results').innerHTML='';$('#filters').innerHTML='';$('#count').textContent='';$('#dqmSearch').value='';$('#dqmCategory').value='';$('#dqmResults').innerHTML='';$('#dqmCount').textContent='';$('#dqmPagination').innerHTML='';$('#pagination').innerHTML='';$('#globalSearch').value='';$('#suggestions').classList.add('hidden');
}
function setView(v){
 view=v;
 document.body.classList.toggle('centers-view',v==='centers');
 if(location.hash!=='#'+v)history.replaceState(null,'',location.pathname+location.search+'#'+v);
 page=0;dqmPage=0;chosen=null;clearWorkspace();
 $('#home').classList.toggle('hidden',v!=='dashboard');$('#workspace').classList.toggle('hidden',v==='dashboard'||v==='dqm'||maintenanceViews.has(v));$('#dqmWorkspace').classList.toggle('hidden',v!=='dqm');$('#maintenanceWorkspace').classList.toggle('hidden',!maintenanceViews.has(v));
 $$('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===v));$('#nav').classList.remove('open');
 if(v==='dashboard')return;
 if(v==='dqm'){renderDqm();return}
 if(maintenanceViews.has(v)){$('#maintenanceSectionName').textContent=cfg[v][0];return}
 $('#sectionName').textContent=cfg[v][0];$('#sectionTitle').textContent=cfg[v][0];rows=getRows(v);render();
}
function searchableModels(){
 const records=(DB.models||[]).map(m=>({...m,__dbRecordId:finderRecordIds.get(m)?.id||null,modelNameMatches:[...(m.modelNameMatches||[])]}));
 const byCode=new Map(),byMaterial=new Map();
 records.forEach(m=>{
  const code=clean(m.marketingCode).toLowerCase();if(code&&!byCode.has(code))byCode.set(code,m);
  (m.modelNameMatches||[]).forEach(x=>{const material=clean(x.material).toLowerCase();if(material&&!byMaterial.has(material))byMaterial.set(material,m)});
 });
 (DB.modelNameSource||[]).forEach(source=>{
  const code=clean(source.marketingCode).toLowerCase(),material=clean(source.material).toLowerCase();
  let match=(code&&byCode.get(code))||(material&&byMaterial.get(material));
  const item={material:source.material,marketingCode:source.marketingCode,materialDescription:source.materialDescription};
  if(match){
   const exists=match.modelNameMatches.some(x=>clean(x.material).toLowerCase()===material&&clean(x.marketingCode).toLowerCase()===code);
   if(!exists)match.modelNameMatches.push(item);
  }else{
   const virtual={sku:'',material:source.material,marketingCode:source.marketingCode,searchKeyword:source.marketingCode,warranty:null,product:null,brand:'',modelNameMatches:[item],modelNameMatchCount:1,sourceOnly:true};
   records.push(virtual);if(code)byCode.set(code,virtual);if(material)byMaterial.set(material,virtual);
  }
 });
 return records;
}
function modelCards(){
 let q=clean($('#sectionSearch').value).toLowerCase();
 let records=searchableModels().filter(m=>[m.sku,m.material,m.marketingCode,m.searchKeyword,m.warranty,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.marketingCode,x.materialDescription])].map(clean).join(' ').toLowerCase().includes(q));
 const brand=$('#brandFilter')?.value||'',product=$('#productFilter')?.value||'';
 if(brand)records=records.filter(m=>clean(m.brand).toLowerCase()===brand.toLowerCase());
 if(product)records=records.filter(m=>clean(m.product).toLowerCase()===product.toLowerCase());
 filtered=records.map(m=>({sheet:'Model',model:m,search:[m.sku,m.marketingCode,m.searchKeyword,m.warranty,m.product,m.brand].join(' ')}));
}

const serviceCenterBn={"BLSP":["বরিশাল সার্ভিস সেন্টার","ছায়ান, নতুল্লাবাদ বাসস্ট্যান্ডের কাছে; ১৯৯, সি অ্যান্ড বি রোড, বরিশাল"],"BSCP":["বগুড়া সার্ভিস সেন্টার","জয়পুরপাড়া, রংপুর রোড, বিসিকের কাছে, বগুড়া"],"CLSP":["কুমিল্লা সার্ভিস সেন্টার","রঘুপুর চৌমুহনী, সদর দক্ষিণ, কুমিল্লা"],"CSCP":["চট্টগ্রাম সার্ভিস সেন্টার","৪৮৩/৫০০, আনোয়ার খান টাওয়ার, শেখ মুজিব রোড, আগ্রাবাদ, চট্টগ্রাম"],"CXSP":["কক্সবাজার সার্ভিস সেন্টার","রহমান কমপ্লেক্স, ২য় তলা, বাইপাস মোড়, বাস টার্মিনালের কাছে, কক্সবাজার"],"DSCP":["ঢাকা সার্ভিস সেন্টার","৫০, কুমিল্লা গার্ডেন, নিউ ইস্কাটন, ঢাকা"],"FRSP":["ফরিদপুর সার্ভিস সেন্টার","মিয়াপাড়া সড়ক (রিয়াজউদ্দিন স্কুলের পাশে), পশ্চিম খাবাসপুর, সদর, ফরিদপুর"],"FSCP":["ফেনী সার্ভিস সেন্টার","মাইশা এম, আহমেদ টাওয়ার, ১ম তলা, শহীদ শহীদুল্লাহ কায়সার সড়ক, ফেনী"],"GSCP":["গাজীপুর সার্ভিস সেন্টার","এমএস টাওয়ার (১ম তলা), নলজানি, জয়দেবপুর রোড, চান্দনা-চৌরাস্তা, গাজীপুর"],"JSCP":["যশোর সার্ভিস সেন্টার","প্যারাডাইস টাওয়ার, ১ম তলা, মূর্তির মোড়, পালবাড়ি, যশোর"],"KSCP":["খুলনা সার্ভিস সেন্টার","কেআইসিএস বিল্ডিং, ১৭, পুরাতন যশোর রোড, পোর্ট স্কুলের বিপরীতে, বন্দর গেট, খুলনা"],"MSCP":["ময়মনসিংহ সার্ভিস সেন্টার","রহমত মঞ্জিল, হোল্ডিং #১৯৫, রোড: আকুয়া দক্ষিণপাড়া, ওয়্যারলেস রোড ইস্ট (শেষ মোড়), ওয়ার্ড নং ২৮, সদর, ময়মনসিংহ"],"NSCP":["নারায়ণগঞ্জ সার্ভিস সেন্টার","সামাদ বানু কমপ্লেক্স, ২য় তলা, ঢাকা-নারায়ণগঞ্জ লিংক রোড, সাইনবোর্ড, সিদ্ধিরগঞ্জ, নারায়ণগঞ্জ"],"RPSP":["রংপুর সার্ভিস সেন্টার","বাড়ি-৬১/১, রোড-১, নিরালা কুটির, নিউ সেনপাড়া জামে মসজিদের কাছে, এরশাদ মোড় রোড, রংপুর"],"RSCP":["রাজশাহী সার্ভিস সেন্টার","৫৮১, গুলবাগ, কাজলা, মতিহার, রাজশাহী"],"SSCP":["সিলেট সার্ভিস সেন্টার","বাড়ি-২৫৪, রোড-০২, ব্লক-এইচ, উপশহর, সিলেট"],"VRSP":["ভৈরব সার্ভিস সেন্টার","বাসস্ট্যান্ড, ভৈরব, কিশোরগঞ্জ"]};
const serviceCenterFullCode={"BLSP":"BLSP-09000","BSCP":"BSCP-10000","CLSP":"CLSP-03000","CSCP":"CSCP-05000","CXSP":"CXSP-06000","DSCP":"DSCP-01000","FRSP":"FRSP-16000","FSCP":"FSCP-04000","GSCP":"GSCP-15000","JSCP":"JSCP","KSCP":"KSCP-12000","MSCP":"MSCP-08000","NSCP":"NSCP-02000","RPSP":"RPSP-13000","RSCP":"RSCP-14000","SSCP":"SSCP-07000","VRSP":"VRSP-17000"};
const serviceHours={en:'Saturday – Wednesday: 9:00 AM – 5:30 PM | Thursday: 9:00 AM – 2:00 PM | Friday: Closed',bn:'শনিবার – বুধবার: সকাল ৯:০০টা – বিকেল ৫:৩০টা | বৃহস্পতিবার: সকাল ৯:০০টা – দুপুর ২:০০টা | শুক্রবার: বন্ধ'};
function formatServicePhone(value){const n=clean(value);return /^\d{10}$/.test(n)?'0'+n:n}
function getServiceCenters(){const data=DB.sheets?.['17 Service Center']?.rows||[];return data.slice(1).filter(r=>clean(r[0])&&clean(r[1])).map(r=>({code:clean(r[0]),fullCode:serviceCenterFullCode[clean(r[0])]||clean(r[0]),name:clean(r[1]),address:clean(r[2]),locality:clean(r[3]),area:clean(r[4]),phone:formatServicePhone(r[5]),phone2:formatServicePhone(r[6]),email:clean(r[7]),bn:serviceCenterBn[clean(r[0])]||[clean(r[1]),clean(r[2])]}))}
function serviceCenterCard(c){
 const field=(label,value)=>value?'<div class="sc-field"><b>'+label+'</b><span>'+esc(value)+'</span></div>':'';
 const locationEn=c.locality+(c.area&&c.area!==c.locality?', '+c.area:'');
 const locationBn=c.bn[0].replace(' সার্ভিস সেন্টার','');
 const contactEn=(c.phone?'Primary Contact: '+c.phone:'')+(c.phone2?' | Secondary Contact: '+c.phone2:'')+(c.email?' | Email: '+c.email:'');
 const contactBn=(c.phone?'প্রধান নম্বর: '+c.phone:'')+(c.phone2?' | বিকল্প নম্বর: '+c.phone2:'')+(c.email?' | ইমেইল: '+c.email:'');
 return '<article class="sc-card"><div class="sc-card-head"><h3>'+esc(c.name)+' <span class="sc-head-bn">/ '+esc(c.bn[0])+'</span></h3><span class="sc-code">Short Code: '+esc(c.code)+'  |  Service Center Code: '+esc(c.fullCode)+'</span></div><div class="sc-languages"><section class="sc-language"><div class="sc-language-title"><span>EN</span><h4>English Information</h4></div>'+field('Service Center Name',c.name)+field('Address',c.address)+field('Location',locationEn)+field('Contact Information',contactEn)+field('Opening Hours',serviceHours.en)+'</section><section class="sc-language sc-language-bn"><div class="sc-language-title"><span>বাং</span><h4>বাংলা তথ্য</h4></div>'+field('সার্ভিস সেন্টারের নাম',c.bn[0])+field('ঠিকানা',c.bn[1])+field('অবস্থান',locationBn)+field('যোগাযোগ',contactBn)+field('খোলার সময়',serviceHours.bn)+'</section></div></article>';
}

function render(){
 if(view==='models'){
  const oldBrand=$('#brandFilter')?.value||'',oldProduct=$('#productFilter')?.value||'';modelCards();$('#count').textContent=filtered.length.toLocaleString()+' models';
  let brands=[...new Set(searchableModels().map(m=>clean(m.brand)).filter(Boolean))].sort(),products=[...new Set(searchableModels().map(m=>clean(m.product)).filter(Boolean))].sort();
  $('#filters').innerHTML=`<select id="brandFilter"><option value="">All brands</option>${brands.map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="productFilter"><option value="">All products</option>${products.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
  $('#brandFilter').value=oldBrand;$('#productFilter').value=oldProduct;
  $('#brandFilter').onchange=()=>{page=0;render()};$('#productFilter').onchange=()=>{page=0;render()};
 }else if(view==='warranty'){
  const q=clean($('#sectionSearch').value).toLowerCase();
  let recs=(DB.warrantyRecords||[]).filter(x=>[x.category,x.product,x.model,x.warranty].map(clean).join(' ').toLowerCase().includes(q));
  filtered=recs.map(x=>({sheet:'Model & Warranty',warrantyRecord:x,search:[x.category,x.product,x.model,x.warranty].join(' ')}));
  $('#count').textContent=filtered.length.toLocaleString()+' warranty records';$('#filters').innerHTML='';
 }else if(view==='centers'){
  const q=clean($('#sectionSearch').value).toLowerCase();
  filtered=getServiceCenters().filter(c=>[c.code,c.name,c.address,c.locality,c.area,c.phone,c.phone2,c.email,c.bn[0],c.bn[1]].join(' ').toLowerCase().includes(q)).map(center=>({center,search:''}));
  $('#count').textContent=filtered.length.toLocaleString()+' service centers';$('#filters').innerHTML='';
 }else{
  let q=clean($('#sectionSearch').value).toLowerCase();filtered=rows.filter(r=>r.search.toLowerCase().includes(q));$('#count').textContent=filtered.length.toLocaleString()+' records';$('#filters').innerHTML='';
 }
 const shown=filtered.slice(page*30,(page+1)*30);
 $('#results').innerHTML=view==='centers'?shown.map(r=>serviceCenterCard(r.center)).join(''):shown.map((r,i)=>{
  if(view==='models'){let m=r.model,name=(m.modelNameMatches||[]).map(x=>x.materialDescription).filter(Boolean).slice(0,2).join(' / ');return `<article class="resultcard"><div class="resulthead"><b class="model-name">${esc(name||m.marketingCode||m.sku||'Model record')}</b><span>${esc(m.brand||'Brand not listed')}</span></div><p>${esc([m.product,m.marketingCode,m.sku].filter(Boolean).join(' · '))}</p><div class="model-meta"><span>SKU: ${esc(m.sku||'Not Available')}</span><span>Material: ${esc(m.material||m.modelNameMatches?.[0]?.material||'Not Available')}</span><span>Warranty: ${esc(m.warranty||'Not Available')}</span></div><button class="textbtn" data-detail="${page*30+i}">View model & warranty details ↗</button></article>`}
  if(view==='warranty'){let w=r.warrantyRecord;return `<article class="resultcard"><div class="resulthead"><b class="model-name">${esc(w.model||'Model not listed')}</b><span>${esc(w.category||'')}</span></div><p>${esc(w.product||'Product details not available')}</p><div class="model-meta"><span>Warranty: ${esc(w.warranty||'Not Available')}</span></div><button class="textbtn" data-detail="${page*30+i}">View product & check warranty ↗</button></article>`}
  let vals=r.values.filter(x=>clean(x));return `<article class="resultcard"><div class="resulthead"><b>${esc(vals[1]||vals[0]||r.sheet)}</b><span>${esc(r.sheet)}</span></div><p>${esc(vals.slice(2).join(' · '))}</p><button class="textbtn" data-detail="${page*30+i}">View details ↗</button></article>`;
 }).join('')||'<div class="empty">No matching information found. Try another keyword.</div>';
 const pages=Math.ceil(filtered.length/30);$('#pagination').innerHTML=pages>1?`<button id="prev" ${page===0?'disabled':''}>← Previous</button><span>Page ${page+1} of ${pages}</span><button id="next" ${page>=pages-1?'disabled':''}>Next →</button>`:'';
 $('#prev')?.addEventListener('click',()=>{page--;render()});$('#next')?.addEventListener('click',()=>{page++;render()});
 $$('[data-detail]').forEach(b=>b.onclick=()=>showDetail(filtered[Number(b.dataset.detail)]));
}
function parseWarranty(text){
 let s=clean(text),out=[],re=/(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mos?)\s*([^,&;\n]*)/ig,m,lastEnd=0;
 while((m=re.exec(s))!==null){
  const before=s.slice(lastEnd,m.index).replace(/\b(warranty|guarantee)\b/ig,' ').replace(/[,&:;\-]+/g,' ').replace(/\s+/g,' ').trim();
  const after=clean(m[3]).replace(/\b(warranty|guarantee)\b/ig,' ').replace(/[,&:;\-]+/g,' ').replace(/\s+/g,' ').trim();
  let label=after||before||'Full Warranty';
  if(!label||/^(and|or)$/i.test(label))label='Full Warranty';
  if(label!=='Full Warranty'&&!/warranty$/i.test(label))label+=' Warranty';
  out.push({amount:Number(m[1]),unit:/month|mo/i.test(m[2])?'month':'year',label});
  lastEnd=re.lastIndex;
 }
 if(!out.length){let one=s.match(/(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mos?)/i);if(one)out.push({amount:Number(one[1]),unit:/month|mo/i.test(one[2])?'month':'year',label:'Full Warranty'})}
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
function datePanel(text){return `<div class="datebox"><label for="purchaseDate">Purchase date (DD-MM-YYYY)</label><div class="purchase-date-control"><input id="purchaseDate" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="dd-mm-yyyy" aria-label="Purchase date in day-month-year format"><button type="button" id="clearPurchaseDate" class="clear-date-btn" aria-label="Clear purchase date" title="Clear date">✕ Clear</button></div><div id="expiry">${warrantyHTML(text,'')}</div><div class="warranty-physical-note"><b>IMPORTANT WARRANTY NOTE | গুরুত্বপূর্ণ ওয়ারেন্টি নোট</b><p><strong>English:</strong> Warranty does not cover physical damage. Damage caused by accidental drops, impact, cracks, or breakage is not eligible for a warranty claim.</p><p><strong>বাংলা:</strong> পণ্যে কোনো ধরনের শারীরিক ক্ষতি—যেমন পড়ে গিয়ে ভেঙে যাওয়া, আঘাতের কারণে ক্ষতি, ফাটল বা ভাঙন—ঘটলে সেই ক্ষতির জন্য ওয়ারেন্টি সুবিধা প্রযোজ্য হবে না। এ ধরনের ক্ষতির ক্ষেত্রে ওয়ারেন্টি ক্লেইম গ্রহণযোগ্য নয়।</p></div></div>`}
function parsePurchaseDate(value){let m=clean(value).match(/^(\d{2})-(\d{2})-(\d{4})$/);if(!m)return null;let day=Number(m[1]),month=Number(m[2]),year=Number(m[3]),d=new Date(year,month-1,day);if(d.getFullYear()!==year||d.getMonth()!==month-1||d.getDate()!==day)return null;return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`}
function wireDate(text){
 const input=$('#purchaseDate');
 if(!input)return;
 const renderDate=()=>{
  const digits=input.value.replace(/\D/g,'').slice(0,8);
  const formatted=digits.length>4
   ?digits.slice(0,2)+'-'+digits.slice(2,4)+'-'+digits.slice(4)
   :digits.length>2?digits.slice(0,2)+'-'+digits.slice(2):digits;
  input.value=formatted;
  const iso=parsePurchaseDate(formatted);
  if(!digits){$('#expiry').innerHTML=warrantyHTML(text,'');return}
  $('#expiry').innerHTML=iso?warrantyHTML(text,iso):digits.length===8
   ?'<div class="no-warranty">Please enter a valid date in DD-MM-YYYY format (example: 18-12-2026).</div>'
   :'<div class="no-warranty">Continue typing: DD-MM-YYYY (example: 18-12-2026).</div>';
 };
 input.addEventListener('input',()=>{
  const position=input.selectionStart||0;
  const digitsBefore=input.value.slice(0,position).replace(/\D/g,'').length;
  renderDate();
  let caret=digitsBefore+(digitsBefore>4?2:digitsBefore>2?1:0);
  caret=Math.min(caret,input.value.length);
  input.setSelectionRange(caret,caret);
 });
 input.addEventListener('keydown',e=>{
  if(e.key!=='Backspace'&&e.key!=='Delete')return;
  const a=input.selectionStart??0,b=input.selectionEnd??0;
  if(a!==b)return;
  if(e.key==='Backspace'&&(a===3||a===6)){
   e.preventDefault();
   const digits=input.value.replace(/\D/g,'').split('');
   digits.splice(a===3?1:3,1);
   input.value=digits.join('');
   renderDate();
   const caret=a===3?1:4;
   input.setSelectionRange(caret,caret);
  }else if(e.key==='Delete'&&(a===2||a===5)){
   e.preventDefault();
   const digits=input.value.replace(/\D/g,'').split('');
   digits.splice(a===2?2:4,1);
   input.value=digits.join('');
   renderDate();
   input.setSelectionRange(a,a);
  }
 });
 $('#clearPurchaseDate')?.addEventListener('click',()=>{
  input.value='';
  $('#expiry').innerHTML=warrantyHTML(text,'');
  input.focus();
 });
}
 let finderAdminSession=false;
 function inlineEditorEscape(value){return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
 const inlineEditorEl=id=>document.getElementById(id);
async function addInlineAdminEdit(model,warranty,linkedWarranty){
  const panel=inlineEditorEl('modelPanel');if(!panel)return;
  const client=window.__singerInfoSupabase;if(!client){console.warn('Admin editor: Supabase client is not available on window.');return}
  const modelRef=model?.__dbRecordId?{id:model.__dbRecordId,type:'model'}:(finderRecordIds.get(model)||null);
  const warrantyRef=finderRecordIds.get(warranty)||finderRecordIds.get(linkedWarranty)||null;
  try{
   const {data:{user},error:userError}=await client.auth.getUser();if(userError||!user)return;
   const {data:allowed,error}=await client.rpc('is_current_user_admin');
   if(error||allowed!==true)return;
   const actions=panel.querySelector('.paneltop-actions');if(!actions)return;
   if(panel.querySelector('#inlineAdminEdit'))return;
   const button=document.createElement('button');button.type='button';button.id='inlineAdminEdit';button.className='copybtn inline-admin-edit';button.textContent='✎ Edit';button.title='Edit this model and its warranty';
   actions.insertBefore(button,actions.querySelector('#closePanel'));
   const warrantyObject=warrantyRef&&warrantyRef.type==='warranty'?(finderRecordIds.get(warranty)?.id===warrantyRef.id?warranty:linkedWarranty):null;
   button.addEventListener('click',()=>openInlineRecordEditor(model,warrantyObject,modelRef,warrantyRef));
  }catch(error){console.warn('Inline admin permission check failed.',error)}
 }

 function inlineEditorLabel(key){return String(key).replace(/([A-Z])/g,' $1').replace(/[_-]/g,' ').replace(/^./,c=>c.toUpperCase())}
 function renderInlineFieldGroup(groupId,title,payload){
  const entries=Object.entries(payload||{});
  const fields=entries.map(([key,value])=>{
   const complex=value!==null&&typeof value==='object';
   const bool=typeof value==='boolean';
   const type=bool?'boolean':complex?'json':typeof value==='number'?'number':'text';
   const shown=complex?JSON.stringify(value,null,2):String(value??'');
   return '<div class="inline-visual-field" data-field-row data-key="'+inlineEditorEscape(key)+'" data-kind="'+type+'"><label>'+inlineEditorEscape(inlineEditorLabel(key))+(complex?'<small>Structured value (JSON)</small>':'')+'</label>'+(bool?'<input data-value type="checkbox" '+(value?'checked':'')+'>':complex?'<textarea data-value rows="3" spellcheck="false">'+inlineEditorEscape(shown)+'</textarea>':'<input data-value type="'+type+'" value="'+inlineEditorEscape(shown)+'">')+'<button type="button" class="inline-remove-field" data-remove-field aria-label="Remove '+inlineEditorEscape(key)+'">Remove</button></div>';
  }).join('');
  return '<section class="inline-field-section"><div class="inline-field-section-head"><h4>'+title+'</h4><button type="button" data-add-field="'+groupId+'">＋ Add field</button></div><div class="inline-visual-fields" id="'+groupId+'">'+fields+'</div></section>';
 }
 function collectInlineFieldGroup(groupId){
  const result={};inlineEditorEl(groupId).querySelectorAll('[data-field-row]').forEach(row=>{
   const key=row.dataset.key,kind=row.dataset.kind,input=row.querySelector('[data-value]');if(!key||!input)return;
   if(kind==='boolean')result[key]=input.checked;
   else if(kind==='number')result[key]=input.value===''?null:Number(input.value);
   else if(kind==='json'){try{result[key]=JSON.parse(input.value)}catch(error){throw new Error('Invalid structured value in "'+key+'".')}}
   else result[key]=input.value;
  });return result;
 }
 function addInlineVisualField(groupId){
  const key=prompt('New field name:');if(!key||!key.trim())return;
  const fields=inlineEditorEl(groupId),existing=collectInlineFieldGroup(groupId);
  if(Object.prototype.hasOwnProperty.call(existing,key.trim())){alert('This field already exists.');return}
  existing[key.trim()]='';
  fields.innerHTML=Object.entries(existing).map(([k,v])=>{
   const type=typeof v==='boolean'?'boolean':v!==null&&typeof v==='object'?'json':typeof v==='number'?'number':'text';
   return '<div class="inline-visual-field" data-field-row data-key="'+inlineEditorEscape(k)+'" data-kind="'+type+'"><label>'+inlineEditorEscape(inlineEditorLabel(k))+'</label>'+(type==='boolean'?'<input data-value type="checkbox" '+(v?'checked':'')+'>':type==='json'?'<textarea data-value rows="3">'+inlineEditorEscape(JSON.stringify(v,null,2))+'</textarea>':'<input data-value type="'+type+'" value="'+inlineEditorEscape(v)+'">')+'<button type="button" class="inline-remove-field" data-remove-field>Remove</button></div>';
  }).join('');
 }
 async function fetchFinderRecords(client,type){
 const rows=[];let from=0;const batchSize=1000;
 while(true){
  const {data,error}=await client.from('app_records').select('id,payload').eq('record_type',type).order('id').range(from,from+batchSize-1);
  if(error)throw error;
  const batch=data||[];rows.push(...batch);
  if(batch.length<batchSize)break;
  from+=batchSize;
 }
 return rows;
}
function openInlineRecordEditor(model,warranty,modelRef,warrantyRef){
  let modal=inlineEditorEl('inlineRecordEditor');
  if(!modal){modal=document.createElement('div');modal.id='inlineRecordEditor';modal.className='admin-modal inline-editor-modal';modal.innerHTML='<section class="admin-dialog inline-record-editor"><div class="modal-head"><h3>Edit model & warranty</h3><button type="button" id="inlineEditorClose" aria-label="Close">×</button></div><p class="inline-editor-note">প্রতিটি তথ্য আলাদা বক্সে পরিবর্তন করুন। নতুন Field যোগ বা অপ্রয়োজনীয় Field Remove করতে পারবেন।</p><form id="inlineRecordEditorForm"><div id="inlineModelFields"></div><div id="inlineWarrantyFields"></div><p id="inlineEditorMessage" role="status"></p><div class="modal-actions"><button type="button" id="inlineEditorCancel">Cancel</button><button type="submit" id="inlineEditorSave">Save changes</button></div></form></section>';document.body.appendChild(modal)}
  const modelPayload={...(model||{})};delete modelPayload.__dbRecordId;
  const warrantyPayload=warranty||{model:model?.marketingCode||model?.searchKeyword||model?.sku||'',product:model?.product||'',category:'',warranty:''};
  inlineEditorEl('inlineModelFields').innerHTML=renderInlineFieldGroup('inlineModelFieldRows','Model Information',modelPayload);
  inlineEditorEl('inlineWarrantyFields').innerHTML=renderInlineFieldGroup('inlineWarrantyFieldRows','Warranty Information',warrantyPayload);
  inlineEditorEl('inlineEditorMessage').textContent='';modal.classList.remove('hidden');
  const close=()=>modal.classList.add('hidden');inlineEditorEl('inlineEditorClose').onclick=close;inlineEditorEl('inlineEditorCancel').onclick=close;
  inlineEditorEl('inlineRecordEditorForm').onclick=event=>{
   const add=event.target.closest('[data-add-field]');if(add){addInlineVisualField(add.dataset.addField);return}
   const remove=event.target.closest('[data-remove-field]');if(remove)remove.closest('[data-field-row]')?.remove();
  };
  inlineEditorEl('inlineRecordEditorForm').onsubmit=async event=>{
   event.preventDefault();const save=inlineEditorEl('inlineEditorSave'),message=inlineEditorEl('inlineEditorMessage');save.disabled=true;message.textContent='Checking Admin permission…';
   try{
    const client=window.__singerInfoSupabase;if(!client)throw new Error('Supabase client is unavailable. Refresh the page and sign in again.');
    const {data:{user}}=await client.auth.getUser();const {data:allowed,error:authError}=await client.rpc('is_current_user_admin');
    if(!user||authError||allowed!==true)throw new Error('Admin permission is required. Please sign in again.');
    const modelData=collectInlineFieldGroup('inlineModelFieldRows'),warrantyData=collectInlineFieldGroup('inlineWarrantyFieldRows');
    if(!modelData||!Object.keys(modelData).length)throw new Error('Model information cannot be empty.');
    if(!warrantyData||!Object.keys(warrantyData).length)throw new Error('Warranty information cannot be empty.');
    const modelKey=String(modelData.marketingCode||modelData.searchKeyword||modelData.sku||warrantyData.model||'').trim();
    if(!modelKey)throw new Error('A Marketing Code, Search Keyword, SKU or Model identifier is required to save warranty information.');
    const normalizeKey=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const key=normalizeKey(modelKey);
    modelData.marketingCode=modelData.marketingCode||modelKey;
    warrantyData.model=modelKey;
    warrantyData.product=warrantyData.product||modelData.product||'';

    // Resolve records by their stable model identifiers when the in-memory row
    // reference is missing (for example, a static/source-only finder result).
    let resolvedModelId=modelRef?.id||null;
    if(!resolvedModelId){
     const existingModels=await fetchFinderRecords(client,'model');
     const match=existingModels.find(row=>{
      const p=row.payload||{};
      return [p.marketingCode,p.searchKeyword,p.sku,p.material,...(p.modelNameMatches||[]).flatMap(x=>[x.marketingCode,x.material])]
       .some(value=>normalizeKey(value)===key);
     });
     resolvedModelId=match?.id||null;
    }
    if(resolvedModelId){
     const {data,error}=await client.from('app_records').update({payload:modelData,updated_at:new Date().toISOString()}).eq('id',resolvedModelId).eq('record_type','model').select('id').maybeSingle();
     if(error)throw error;
     if(!data)throw new Error('The matching model record could not be updated. Check Admin permissions.');
    }else{
     const {data,error}=await client.from('app_records').insert({
      record_type:'model',
      source_id:'inline-model-'+key,
      payload:modelData
     }).select('id').single();
     if(error)throw error;
     resolvedModelId=data.id;
    }

    let resolvedWarrantyId=warrantyRef?.type==='warranty'?warrantyRef.id:null;
    if(!resolvedWarrantyId){
     const existingWarranties=await fetchFinderRecords(client,'warranty');
     const match=existingWarranties.find(row=>normalizeKey(row.payload?.model)===key);
     resolvedWarrantyId=match?.id||null;
    }
    if(resolvedWarrantyId){
     const {data,error}=await client.from('app_records').update({payload:warrantyData,updated_at:new Date().toISOString()}).eq('id',resolvedWarrantyId).eq('record_type','warranty').select('id').maybeSingle();
     if(error)throw error;
     if(!data)throw new Error('The matching warranty record could not be updated. Check Admin permissions.');
    }else{
     const {error}=await client.from('app_records').insert({
      record_type:'warranty',
      source_id:'inline-warranty-'+key,
      payload:warrantyData
     });
     if(error)throw error;
    }
    close();await loadLiveFinderData();toast('Model and warranty saved');
   }catch(error){message.textContent=error.message||'Save failed.'}
   finally{save.disabled=false}
  };
 }

function showDetail(r){
 chosen=r;$('#modelPanel').classList.remove('hidden');
 if(r.model||r.warrantyRecord){
  let m=r.model||{},w=r.warrantyRecord||{},matches=m.modelNameMatches||[];
  let title=matches[0]?.materialDescription||w.model||m.marketingCode||m.sku||'Product details';
  let linkedModel=(DB.models||[]).find(x=>w.model&&(clean(x.marketingCode).toLowerCase()===clean(w.model).toLowerCase()||clean(x.searchKeyword).toLowerCase()===clean(w.model).toLowerCase()));
  if(!m.sku&&!m.marketingCode&&!m.searchKeyword&&linkedModel)m=linkedModel;
  const warrantyKeys=[m.marketingCode,m.searchKeyword,m.sku,m.material,...matches.flatMap(x=>[x.material,x.marketingCode])].map(v=>clean(v).toLowerCase().replace(/[^a-z0-9]/g,'')).filter(Boolean);
  let linkedWarranty=(DB.warrantyRecords||[]).find(x=>warrantyKeys.includes(clean(x.model).toLowerCase().replace(/[^a-z0-9]/g,'')));
  let warrantyText=w.warranty||m.warranty||linkedWarranty?.warranty||'';
  let details=[['SKU',m.sku],['Marketing Code',m.marketingCode],['Search Keyword',m.searchKeyword],['Brand',m.brand],['Product',m.product],['Category',w.category],['Model',w.model],['Material',matches.map(x=>x.material).filter(Boolean).join(', ')],['Model Description',matches.map(x=>x.materialDescription).filter(Boolean).join(' / ')]].filter(x=>clean(x[1]));
  $('#modelPanel').innerHTML=`<div class="paneltop"><div><small class="detail-eyebrow">WARRANTY DETAILS</small><h3>${esc(title)}</h3><p>${esc([m.brand||'',m.product||w.product||'',w.category||''].filter(Boolean).join(' · '))}</p></div><div class="paneltop-actions"><button id="closePanel" aria-label="Close warranty details" title="Close">×</button></div></div><div class="detailgrid">${details.map(x=>`<div class="detailrow"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}${!details.length?`<div class="detailrow"><b>Model</b><span>${esc(w.model||'Not Available')}</span></div>`:''}<div class="detailrow warranty-detailrow"><b>Warranty Coverage</b><span>${esc(warrantyText||'Not Available')}</span></div></div>${datePanel(warrantyText)}<div class="detail-actions"><button class="copybtn" id="copyModel">Copy product information</button></div>`;
  wireDate(warrantyText);
  addInlineAdminEdit(m,w,linkedWarranty);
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
 let matches=searchableModels().filter(m=>[m.sku,m.material,m.marketingCode,m.searchKeyword,m.product,m.brand,...(m.modelNameMatches||[]).flatMap(x=>[x.material,x.marketingCode,x.materialDescription])].map(clean).join(' ').toLowerCase().includes(q)).slice(0,10);
 box.innerHTML=matches.map((m,i)=>`<button class="suggestion" data-suggest="${i}"><b>${esc(m.modelNameMatches?.[0]?.materialDescription||m.marketingCode||m.sku)}</b><small>${esc([m.brand,m.product,m.marketingCode,m.sku].filter(Boolean).join(' · '))}</small></button>`).join('')||'<div class="empty">No matching models</div>';box.classList.remove('hidden');
 $$('[data-suggest]').forEach(b=>b.onclick=()=>{let m=matches[+b.dataset.suggest];setView('models');$('#sectionSearch').value=m.marketingCode||m.sku;render();let r=filtered.find(x=>clean(x.model?.marketingCode).toLowerCase()===clean(m.marketingCode).toLowerCase()&&clean(x.model?.material||x.model?.modelNameMatches?.[0]?.material).toLowerCase()===clean(m.material||m.modelNameMatches?.[0]?.material).toLowerCase());if(r)showDetail(r)});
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
 Promise.all([fetch('data/database.json?v=20261218-3').then(r=>{if(!r.ok)throw Error('Database could not load');return r.json()}),fetch('data/dqm.json?v=20261218-2').then(r=>{if(!r.ok)throw Error('DQM database could not load');return r.json()})]).then(([db,dqm])=>{
 DB=db;DQM=dqm;const savedView=location.hash.slice(1);setView(cfg[savedView]||savedView==='dashboard'||savedView==='dqm'?savedView:'dashboard');$('#modelCount').textContent=(DB.models||[]).length.toLocaleString()+' records';$('#warrantyCount').textContent=(DB.warrantyRecords||[]).length.toLocaleString()+' records';$('#centerCount').textContent=(DB.sheets['17 Service Center'].rows.length-1)+' locations';$('#dqmCountTile').textContent=dqmEntries().length.toLocaleString()+' records';window.dispatchEvent(new Event('finder-db-ready'));
 }).catch(e=>{console.error('Singer Info initialization failed:',e);$('#loadError').textContent='Database could not load: '+(e?.message||String(e))+' — Please check your connection and reload.';$('#loadError').classList.remove('hidden')});
}
$$('[data-nav]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.nav)));window.addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(v&&v!==view&&(cfg[v]||v==='dashboard'||v==='dqm'))setView(v)});$('#back').onclick=()=>setView('dashboard');$('#sectionSearch').oninput=()=>{page=0;chosen=null;$('#modelPanel').classList.add('hidden');render()};$('#clear').onclick=()=>{$('#sectionSearch').value='';page=0;chosen=null;$('#modelPanel').classList.add('hidden');render()};
$('#globalSearch').oninput=suggestions;$('#globalSearch').onkeydown=e=>{if(e.key==='Enter'){let q=clean(e.target.value);setView('models');$('#sectionSearch').value=q;render()}};$('#searchBtn').onclick=()=>$('#globalSearch').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
$('#menu').onclick=()=>$('#nav').classList.toggle('open');$('#dqmSearch').oninput=()=>{dqmPage=0;renderDqm()};$('#dqmCategory').onchange=()=>{dqmPage=0;renderDqm()};$('#dqmClear').onclick=()=>{$('#dqmSearch').value='';$('#dqmCategory').value='';dqmPage=0;renderDqm()};
document.addEventListener('click',e=>{if(!e.target.closest('.searchwrap'))$('#suggestions').classList.add('hidden')});init();


// --- Supabase-powered Admin and live model/warranty data ---
(()=>{
 const SUPABASE_URL='https://kyzfmsvrbioamtyydxeb.supabase.co';
 const SUPABASE_KEY='sb_publishable_Vi_JKaOXUVYkW55arv0DtQ_A55HiO1U';
 window.__singerInfoSupabase=window.supabase?.createClient(SUPABASE_URL,SUPABASE_KEY);
 const sb=window.__singerInfoSupabase;
 if(!sb){console.error('Supabase client did not load');return}
 const el=id=>document.getElementById(id);
 let adminPage=0,adminRows=[],adminTotal=0;
 const pageSize=25;
 const msg=(s,bad=false)=>{el('adminMessage').textContent=s;el('adminMessage').className=bad?'error':''};
 async function fetchAllFinderRecords(type){
  const rows=[];let from=0,batchSize=1000;
  while(true){
   const {data,error}=await sb.from('app_records').select('id,payload').eq('record_type',type).order('id').range(from,from+batchSize-1);
   if(error)throw error;
   const batch=data||[];rows.push(...batch);
   if(batch.length<batchSize)break;
   from+=batchSize;
  }
  return rows;
 }
 async function loadLiveFinderData(){
  try{
   const [models,warranties]=await Promise.all([fetchAllFinderRecords('model'),fetchAllFinderRecords('warranty')]);
   if(typeof DB!=='undefined'){
    DB.models=models.map(x=>{const p=x.payload||{};finderRecordIds.set(p,{id:x.id,type:'model'});return p});
    DB.warrantyRecords=warranties.map(x=>{const p=x.payload||{};finderRecordIds.set(p,{id:x.id,type:'warranty'});return p});
    el('modelCount').textContent=DB.models.length.toLocaleString()+' records';
    el('warrantyCount').textContent=DB.warrantyRecords.length.toLocaleString()+' records';
    if(view==='models'||view==='warranty')render();
   }
  }catch(e){console.warn('Live finder data unavailable; static database remains active.',e)}
 }
 async function showAdmin(){
  el('adminModal').classList.remove('hidden');el('adminEmail').value='';el('adminPassword').value='';msg('');
  const {data:{session}}=await sb.auth.getSession();
  if(session)await checkAdmin();
  else {el('adminLogin').classList.remove('hidden');el('adminPanel').classList.add('hidden')}
 }
 async function checkAdmin(){
  const {data,error}=await sb.rpc('is_current_user_admin');
  if(error||data!==true){await sb.auth.signOut();el('adminLogin').classList.remove('hidden');el('adminPanel').classList.add('hidden');msg('This account does not have Admin permission.',true);return}
  el('adminLogin').classList.add('hidden');el('adminPanel').classList.remove('hidden');
  finderAdminSession=true;
  const currentUser=(await sb.auth.getUser()).data.user;el('adminWelcome').textContent='Logged in as '+(currentUser.email||'Admin');el('adminDisplayName').value=currentUser.user_metadata?.display_name||'Admin';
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
 let editingRecord=null;
 function closeEdit(){el('adminEditModal').classList.add('hidden');editingRecord=null}
 async function editRecord(id){
  const row=adminRows.find(x=>x.id===id);if(!row)return;editingRecord=row;
  const payload=row.payload||{};el('adminEditTitle').textContent='Edit '+row.record_type+' · #'+row.id;
  el('adminEditFields').innerHTML=Object.entries(payload).map(([key,value],i)=>{
   const label=escapeHtml(key.replace(/([A-Z])/g,' $1').replace(/[_-]/g,' ').replace(/^./,c=>c.toUpperCase()));
   if(value!==null&&typeof value==='object')return '<label class="admin-edit-field admin-edit-wide">'+label+'<textarea data-field="'+i+'" rows="4">'+escapeHtml(JSON.stringify(value,null,2))+'</textarea><small>JSON array/object</small></label>';
   if(typeof value==='boolean')return '<label class="admin-edit-check"><input data-field="'+i+'" type="checkbox" '+(value?'checked':'')+'> '+label+'</label>';
   return '<label class="admin-edit-field">'+label+'<input data-field="'+i+'" type="'+(typeof value==='number'?'number':'text')+'" value="'+escapeHtml(value??'')+'"></label>';
  }).join('')||'<p>No fields found.</p>';
  el('adminEditMessage').textContent='';el('adminEditModal').classList.remove('hidden');
 }
 el('adminEditForm').onsubmit=async e=>{
  e.preventDefault();if(!editingRecord)return;const original=editingRecord.payload||{},payload={};
  Object.entries(original).forEach(([key,value],i)=>{const input=el('adminEditFields').querySelector('[data-field="'+i+'"]');if(!input)return;
   if(typeof value==='boolean')payload[key]=input.checked;
   else if(value!==null&&typeof value==='object'){try{payload[key]=JSON.parse(input.value)}catch(err){el('adminEditMessage').textContent='Invalid JSON in '+key;return}}
   else if(typeof value==='number')payload[key]=input.value===''?null:Number(input.value);
   else payload[key]=input.value;
  });
  const submit=e.submitter;if(submit)submit.disabled=true;
  const {error}=await sb.from('app_records').update({payload,updated_at:new Date().toISOString()}).eq('id',editingRecord.id);
  if(submit)submit.disabled=false;if(error){el('adminEditMessage').textContent=error.message;return}
  closeEdit();await loadAdminRecords();await loadLiveFinderData();
 };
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
 el('adminEditClose').onclick=closeEdit;el('adminEditCancel').onclick=closeEdit;
 el('adminAccountToggle').onclick=()=>el('adminAccountMenu').classList.toggle('hidden');
 el('adminProfileOpen').onclick=()=>{el('adminAccountMenu').classList.add('hidden');el('adminProfileModal').classList.remove('hidden');el('adminProfileMessage').textContent=''};
 el('adminProfileClose').onclick=()=>el('adminProfileModal').classList.add('hidden');el('adminProfileCancel').onclick=()=>el('adminProfileModal').classList.add('hidden');
 el('adminProfileForm').onsubmit=async e=>{e.preventDefault();const display_name=el('adminDisplayName').value.trim()||'Admin',password=el('adminNewPassword').value,update={data:{display_name}};if(password){if(password.length<8){el('adminProfileMessage').textContent='Password must be at least 8 characters.';return}update.password=password}const {error}=await sb.auth.updateUser(update);if(error){el('adminProfileMessage').textContent=error.message;return}el('adminProfileMessage').textContent='Profile updated successfully.';el('adminNewPassword').value='';el('adminWelcome').textContent='Logged in as '+display_name};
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
 window.addEventListener('finder-db-ready',loadLiveFinderData);
})();
