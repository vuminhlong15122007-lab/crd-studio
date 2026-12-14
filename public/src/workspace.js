(function(){'use strict';
const $=id=>document.getElementById(id),api=window.CRDWorkspaceAPI,storageKey='crd-studio-draft-v1';let model=null,ready=false,savedDraft=null,timer;
try{const raw=localStorage.getItem(storageKey);if(raw){const item=JSON.parse(raw);if(typeof item.source==='string'&&item.source!==api.source)savedDraft=item}}catch{}
let libraryName=''
window.addEventListener('crd:document',()=>{libraryName='';clearTimeout(timer)})
window.addEventListener('crd:cloud-open',()=>{libraryName='';clearTimeout(timer)})
window.addEventListener('crd:library-name',e=>{
 libraryName=e.detail||''
 refreshProject(api.source)
 if(libraryName&&!api.cloudDocument&&!api.dirty){
  clearTimeout(timer)
  if(ready)saveDraft(api.source)
  $('draft-state').textContent='Đã lưu trên thiết bị'
 }
})
function saveDraft(source){if(api.cloudDocument)return;try{localStorage.setItem(storageKey,JSON.stringify({source,updated:Date.now()}));$('draft-state').textContent=libraryName&&api.dirty?'Có thay đổi chưa lưu':'Đã lưu bản nháp'}catch{$('draft-state').textContent='Không thể lưu bản nháp'}}
function refreshProject(source){const m=source.match(/\bdiagram\s+"((?:\\.|[^"\\])*)"/);let title='Sơ đồ mới';if(m)try{title=JSON.parse('"'+m[1]+'"')}catch{}$('project-name').title=title;$('project-name').textContent=libraryName||title;document.title=(libraryName||title)+' · CRD Studio'}
window.addEventListener('crd:changed',event=>{refreshProject(event.detail);clearTimeout(timer);if(api.cloudDocument){$('draft-state').textContent=api.dirty?'Chưa lưu lên đám mây':'Đã mở từ đám mây';return}if(!ready)return;$('draft-state').textContent='Đang lưu bản nháp…';clearTimeout(timer);timer=setTimeout(()=>saveDraft(event.detail),600)});
window.addEventListener('crd:saved',()=>{$('draft-state').textContent='Đã lưu tệp';saveDraft(api.source);$('draft-state').textContent='Đã lưu tệp'});
const aliasesOf=node=>[node.options?.real,...(node.options?.alias||'').split('\n')].filter(Boolean)
const searchLabel=node=>(node.name||'Chưa rõ tên')+' ('+node.id+')'
const search=$('search'),results=$('lookup-results')
const normalizeSearch=value=>value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
let catalog=[],matches=[],active=0
function closeLookup(){
 results.hidden=true
 search.setAttribute('aria-expanded','false')
 search.removeAttribute('aria-activedescendant')
}
window.addEventListener('crd:built',event=>{
 const next=event.detail.model
 if(next===model)return
 if(model?.title!==next.title)search.value=''
 model=next
 closeLookup();search.setCustomValidity('')
 refreshProject(api.source)
 const nodes=model.nodes.filter(n=>n.kind==='character'||n.kind==='unknown')
 const unnamed=nodes.filter(n=>n.kind==='unknown').length
 $('graph-count').textContent=(nodes.length-unnamed)+' nhân vật'+(unnamed?' + '+unnamed+' chưa rõ tên':'')+' · '+model.edges.length+' quan hệ'
 const count=new Map()
 for(const e of model.edges)for(const id of [...e.from,...e.to])count.set(id,1+(count.get(id)||0))
 const list=document.createDocumentFragment()
 catalog=model.nodes.filter(n=>n.kind!=='gap').map(node=>{
  const label=searchLabel(node),aliases=aliasesOf(node)
  for(const value of [label,...aliases.map(a=>a+' ('+node.id+')')]){
   const option=document.createElement('option')
   option.value=value;option.dataset.id=node.id;list.append(option)
  }
  return {node,count:count.get(node.id)||0,keys:[node.id,node.name||'',label,...aliases,...aliases.map(a=>a+' ('+node.id+')')].map(normalizeSearch)}
 })
 catalog.sort((a,b)=>b.count-a.count)
 $('search-list').replaceChildren(list)
})
function highlightLookup(){
 for(const [i,el] of Array.from(results.children).entries())el.setAttribute('aria-selected',String(active===i))
 const row=results.children[active]
 if(row&&matches.length){search.setAttribute('aria-activedescendant',row.id);if(active)row.scrollIntoView({block:'nearest'});else if(results.scrollTop)results.scrollTop=0}
 else search.removeAttribute('aria-activedescendant')
}
function pick(i){
 const item=matches[i]
 if(!item)return
 if(!api.focus(item.node.id)){
  search.setCustomValidity('Thẻ đang nằm trong tổ chức đã thu gọn.')
  search.reportValidity();return
 }
 search.value=item.node.name||item.node.id
 closeLookup();search.setCustomValidity('')
}
function lookup(){
 search.setCustomValidity('')
 const q=normalizeSearch(search.value.trim())
 if(!q){matches=[];closeLookup();return}
 matches=[]
 const buckets=[[],[],[],[],[]]
 for(const entry of catalog){
  let rank=10
  for(const [index,key] of entry.keys.entries()){
   if(key===q)rank=Math.min(rank,index<3?0:1)
   else if(key.startsWith(q))rank=Math.min(rank,2)
   else if(key.includes(' '+q))rank=Math.min(rank,3)
   else if(key.includes(q))rank=Math.min(rank,4)
  }
  if(rank<10)buckets[rank].push(entry)
 }
 for(const group of buckets){
  for(const item of group){matches.push(item);if(matches.length===8)break}
  if(matches.length===8)break
 }
 active=0;results.replaceChildren()
 for(const [i,{node,count}] of matches.entries()){
  const row=document.createElement('div')
  row.id='lookup-'+i;row.setAttribute('role','option')
  const org=['organization','branch'].includes(node.kind)
  const portrait=api.current.layout.all.get(node.id)?.portrait
  const icon=document.createElement(portrait?'img':'span')
  if(portrait){icon.src=portrait;icon.alt=''}
  else icon.textContent=org?'◇':(node.name||'?').slice(0,1)
  const name=document.createElement('strong'),hint=document.createElement('small')
  name.textContent=node.name||'Chưa rõ tên'
  hint.textContent=(org?'Tổ chức · ':'')+node.id+' · '+count+' quan hệ'
  row.append(icon,name,hint)
  row.onmousedown=e=>e.preventDefault()
  row.onclick=()=>pick(i);results.append(row)
 }
 if(!matches.length)results.textContent='Không tìm thấy nhân vật hoặc tổ chức.'
 if(results.hidden)results.style.setProperty('--search-top',(search.getBoundingClientRect().bottom+10)+'px')
 results.hidden=false;search.setAttribute('aria-expanded','true');highlightLookup()
}
search.addEventListener('input',lookup)
search.addEventListener('focus',lookup)
search.addEventListener('blur',closeLookup)
search.addEventListener('keydown',e=>{
 if(e.isComposing)return
 if(e.key==='Escape'&&!results.hidden){e.preventDefault();e.stopPropagation();closeLookup();return}
 if(!['ArrowDown','ArrowUp','Enter'].includes(e.key)||!search.value.trim())return
 e.preventDefault()
 if(results.hidden)lookup()
 if(!matches.length)return
 if(e.key==='Enter')pick(active)
 else{active=(active+matches.length+(e.key==='ArrowDown'?1:-1))%matches.length;highlightLookup()}
})
$('new').onclick=()=>{if(api.replace('diagram "Sơ đồ mới" {\n  characters {\n  }\n\n  organizations {\n  }\n\n  relationships {\n  }\n}\n')){search.value='';saveDraft(api.source)}};document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='s'){e.preventDefault();$('save-current').click()}if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();api.build()}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();search.focus()}});
const splitter=$('splitter');function resize(clientX){const percent=Math.max(25,Math.min(48,(clientX-document.querySelector(".editor").getBoundingClientRect().left)/window.innerWidth*100));document.documentElement.style.setProperty('--editor-width',percent+'%')}splitter.addEventListener('pointerdown',e=>{splitter.setPointerCapture(e.pointerId);resize(e.clientX)});splitter.addEventListener('pointermove',e=>{if(splitter.hasPointerCapture(e.pointerId))resize(e.clientX)});splitter.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const current=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--editor-width'));document.documentElement.style.setProperty('--editor-width',Math.max(25,Math.min(48,current+(e.key==='ArrowLeft'?-2:2)))+'%')}});
if(savedDraft){const banner=document.createElement('div');banner.className='recovery';banner.setAttribute('role','status');const message=document.createElement('span');message.textContent='Có bản nháp từ lần làm việc trước.';const restore=document.createElement('button');restore.textContent='Khôi phục';restore.onclick=()=>{ready=true;if(api.replace(savedDraft.source)){banner.remove();saveDraft(api.source)}};const dismiss=document.createElement('button');dismiss.textContent='Bỏ qua';dismiss.onclick=()=>{ready=true;banner.remove();saveDraft(api.source)};banner.append(message,restore,dismiss);document.querySelector('.editor').prepend(banner)}else ready=true;
refreshProject(api.source);if(api.current)window.dispatchEvent(new CustomEvent('crd:built',{detail:api.current}));if(ready&&api.source)saveDraft(api.source)
})();

if(location.protocol==='https:'||(['127.0.0.1','localhost'].includes(location.hostname)&&location.protocol==='http:')){
 const manifest=document.createElement('link')
 manifest.rel='manifest'
 manifest.href='studio.webmanifest'
 document.head.append(manifest)
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
}
