(() => {
'use strict'
const $=id=>document.getElementById(id), q=s=>document.querySelector(s)
const api=window.CRDWorkspaceAPI, mobile=matchMedia('(max-width:760px)')
const rail=$('rail'), header=q('.header-actions'), examples=$('examples')
const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+path+'"/></svg>'
const controls={
 'directory-toggle':['Danh sách','M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12'],
 'code-mode':['Mã CRD','M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16'],
 'templates-toggle':['Mẫu','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
 'explore-tool':['Khám phá','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M16 8l-3 6-5 2 3-6z'],
 'new':['Tạo mới','M12 4v16M4 12h16'],
 'open':['Mở tệp','M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8Z']
}
q('.explore-trigger').id='explore-tool'
for(const [id,[title,path]] of Object.entries(controls)){
 const element=$(id)
 element.innerHTML=icon(path)+'<span>'+title+'</span>'
 rail.append(element)
}
header.before(q('.searchbox'))
header.prepend(q('.export-menu'))
q('.save-list').append($('cloud-quick-save'),$('save'))
$('save').textContent='Tải tệp .crd'
q('.export-menu summary').innerHTML=icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')+'Xuất'
$('cloud-quick-save').textContent='Lưu lên đám mây'
$('projects-toggle').insertAdjacentHTML('afterbegin',icon('M3 6h7l2 2h9v12H3zM3 11h18'))
function updateSave(){
 $('save-current').textContent=api.cloudDocument?'Lưu đám mây':'Lưu trên máy'
}
for(const type of ['crd:cloud-open','crd:cloud-saved','crd:document','crd:local-saved'])window.addEventListener(type,updateSave)
updateSave()
$('save-current').onclick=()=>$(api.cloudDocument?'cloud-quick-save':'save-local').click()
document.addEventListener('click',e=>{
 for(const menu of [$('save-options'),q('.export-menu')]){
  if(!menu.contains(e.target)||e.target.closest('button'))menu.open=false
 }
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape')for(const menu of [$('save-options'),q('.export-menu')])menu.open=false
})
$('cloud-quick-save').insertAdjacentHTML('afterbegin',icon('M6 18a5 5 0 0 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9M12 21V11m-4 4 4-4 4 4'))
q('.preview-actions').append(q('.history'),$('layer-menu'),$('add-person'))
const tools=q('.arrange'), toolbar=q('.preview-heading'), wrap=q('.canvas-wrap')
tools.prepend($('move-cards'))
const placeTools=()=>{
 const compact=toolbar.clientWidth>1000&&!document.body.classList.contains('map-expanded')
 if(compact===wrap.classList.contains('compact-tools'))return
 wrap.classList.toggle('compact-tools',compact)
 if(compact)q('.preview-actions').before(tools)
 else q('.canvas-top').prepend(tools)
}
new ResizeObserver(placeTools).observe(toolbar)
placeTools()
q('.inspector').append($('graph-count'))
q('.canvas-wrap').append($('move-notice'))
q('.layer-pop').append(q('.route-choice'))
if(q('.recovery'))q('.preview').prepend(q('.recovery'))
$('templates').querySelector('header').after(q('.sample-label'))
// Keep search and exploration available when the map fills the window.
const searchBox=q('.searchbox'), explore=$('explore-tool')
new MutationObserver(()=>{
 const full=document.body.classList.contains('map-expanded')
 if(full===!!explore.closest('.preview-actions'))return
 if(full){
  q('.preview-actions').prepend(explore,searchBox)
 }else{
  $('new').before(explore)
  header.before(searchBox)
 }
}).observe(document.body,{attributeFilter:['class']})
searchBox.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&mobile.matches&&document.body.dataset.panel)show('')
},true)
searchBox.addEventListener('click',event=>{
 if(event.target.closest('[role=option]')&&mobile.matches)show('')
},true)
const panes={directory:'directory-toggle',code:'code-mode',templates:'templates-toggle'}
function show(view){
 document.body.dataset.panel=view
 for(const [key,id] of Object.entries(panes))$(id).setAttribute('aria-pressed',String(view===key))
 document.body.dataset.tab=view==='code'?'editor':'preview'
 if(view==='code'){
  const editor=$('code')
  editor.focus()
  if(editor.dataset.changedRow){
   editor.scrollTop=Math.max(0,(Number(editor.dataset.changedRow)-4)*parseFloat(getComputedStyle(editor).lineHeight))
   delete editor.dataset.changedRow
  }
 }
 if(mobile.matches&&view==='')$('fit').click()
}
for(const [key,id] of Object.entries(panes))$(id).onclick=()=>show(document.body.dataset.panel===key?'':key)
for(const close of document.querySelectorAll('.dismiss'))close.onclick=()=>show('')
$('show-editor').onclick=()=>show('code')
$('show-preview').onclick=()=>show('')
$('explore-tool').addEventListener('click',()=>{if(mobile.matches&&document.body.dataset.panel)show('')})
mobile.addEventListener('change',()=>show(mobile.matches?'':'directory'))
show(mobile.matches?'':'directory')
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!q('dialog[open]')&&!q(':popover-open')&&mobile.matches)show('')
})
const dialog=$('create-project'), name=dialog.querySelector('input')
$('new').onclick=()=>{name.value='';dialog.showModal()}
dialog.querySelector('button').onclick=()=>dialog.close()
dialog.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(!name.value.trim()){name.focus();return}
 if(!api.replace('diagram '+JSON.stringify(name.value.trim())+' {\n  characters {\n  }\n\n  organizations {\n  }\n\n  relationships {\n  }\n}\n'))return
 examples.selectedIndex=-1
 $('search').value=''
 dialog.close()
}
examples.size=examples.options.length
const filter=document.createElement('input')
filter.type='search'
filter.placeholder='Tìm mẫu…'
filter.setAttribute('aria-label','Tìm mẫu')
$('presets').append(filter)
filter.oninput=()=>{
 const normalize=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
 const term=normalize(filter.value.trim())
 for(const option of examples.options)option.hidden=!normalize(option.text).includes(term)
}
const issues=document.createElement('button')
issues.id='review-code'
issues.onclick=()=>show('code')
$('state').before(issues)
function review(){
 const total=$('diagnostics').querySelectorAll('button').length
 issues.hidden=!total
 issues.textContent='Kiểm tra mã ('+total+')'
}
new MutationObserver(review).observe($('diagnostics'),{childList:true,subtree:true})
review()
let org=false, model, visible=[], counts, selected, chosenRow
const rowCache=new Map(), terms=new Map()
let groups=[[],[]]
const roster=$('roster'),directoryFilter=$('directory-filter')
const normalizeTerm=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
directoryFilter.oninput=()=>list()
directoryFilter.onkeydown=e=>{if(e.key==='Enter')roster.querySelector('button')?.click()}

function highlight(id){
 if(selected===id)return
 selected=id
 chosenRow?.classList.remove('chosen')
 chosenRow=rowCache.get(id)
 chosenRow?.classList.add('chosen')
}
$('canvas').addEventListener('click',event=>highlight(event.target.closest('[data-node-id]')?.dataset.nodeId))
function list(){
 for(const [id,active] of [['people-filter',!org],['org-filter',org]])$(id).setAttribute('aria-pressed',String(active))
 $('create-entry').textContent=org?'＋ Thêm tổ chức':'＋ Thêm nhân vật'
 roster.replaceChildren()
 visible=groups[Number(org)]
 const term=normalizeTerm(directoryFilter.value.trim())
 if(term)visible=visible.filter(n=>terms.get(n.id).includes(term))
 if(!visible.length)roster.textContent=term?'Không tìm thấy kết quả':org?'Chưa có tổ chức':'Chưa có nhân vật'
 appendPage(0)
 roster.scrollTop=0
}
function appendPage(start){
 const fragment=document.createDocumentFragment()
 for(const node of visible.slice(start,start+80)){
  if(rowCache.has(node.id)){fragment.append(rowCache.get(node.id));continue}
  const row=document.createElement('button'), label=node.name||'Chưa rõ tên'
  rowCache.set(node.id,row)
  if(node.id===selected)chosenRow=row
  row.dataset.key=node.id
  row.classList.toggle('chosen',selected===node.id)
  const avatar=document.createElement('span'),title=document.createElement('strong'),count=document.createElement('small')
  avatar.textContent=org?'◇':label.split(/\s+/).map(w=>w[0]).filter(Boolean).slice(-2).join('').toUpperCase()
  const palette=['#dcefe9','#e5ecfa','#f8ecdc','#eee7f5']
  const index=Array.from(node.id).reduce((a,c)=>((a*31+c.codePointAt(0))>>>0),0)%4
  avatar.style.background=palette[index]
  avatar.style.color=['#116e63','#48618e','#865b32','#735b8a'][index]
  const portrait=api.current?.layout.all.get(node.id)?.portrait
  if(typeof portrait==='string'&&portrait.startsWith('data:image/')){
   const img=new Image();img.alt='';img.loading='lazy';img.decoding='async';img.src=portrait;avatar.replaceChildren(img)
  }
  title.textContent=label
  count.textContent=counts.get(node.id)||0
  row.title=label+' · '+count.textContent+' quan hệ'
  row.append(avatar,title,count)
  row.onclick=()=>{
   if(mobile.matches)show('')
   if(api.focus(node.id))highlight(node.id)
   else $('state').textContent='Thẻ đang ẩn. Mở nhóm trong mục Tổ chức và chi nhánh ở Mã CRD.'
  }
  fragment.append(row)
 }
 if(start+80<visible.length){
  const more=document.createElement('button')
  more.textContent='Xem thêm'
  more.onclick=()=>{more.remove();appendPage(start+80)}
  fragment.append(more)
 }
 roster.append(fragment)
}
$('people-filter').onclick=()=>{org=false;directoryFilter.value='';list()}
$('org-filter').onclick=()=>{org=true;directoryFilter.value='';list()}
$('create-entry').onclick=()=>$(org?'add-organization':'add-person').click()
const empty=document.createElement('button')
empty.id='first-person';empty.textContent='＋ Thêm nhân vật đầu tiên'
empty.onclick=()=>$('add-person').click()
empty.hidden=true;q('.canvas-wrap').append(empty)
function update(result){
 if(!result||result.model===model)return
 model=result.model
 groups=[[],[]]
 terms.clear();rowCache.clear();chosenRow=null
 for(const n of model.nodes){
  if(n.kind==='gap')continue
  groups[Number(n.kind==='organization'||n.kind==='branch')].push(n)
  terms.set(n.id,normalizeTerm([n.id,n.name,n.options?.alias,n.options?.real,n.options?.title].join(' ')))
 }
 const people=model.nodes.filter(n=>['character','unknown'].includes(n.kind)).length
 $('people-filter').textContent='Nhân vật · '+people
 $('org-filter').textContent='Tổ chức · '+model.nodes.filter(n=>['organization','branch'].includes(n.kind)).length
 counts=new Map()
 for(const e of model.edges)for(const id of [...e.from,...e.to])counts.set(id,(counts.get(id)||0)+1)
 empty.hidden=model.nodes.length>0
 list()
}
$('diagnostics').addEventListener('click',e=>{
 if(mobile.matches&&e.target.closest('button')?.textContent.includes('W03'))show('')
},true)
window.addEventListener('crd:document',()=>{selected=null;directoryFilter.value='';org=false;show(mobile.matches?'':'directory')})
window.addEventListener('crd:cloud-open',()=>{org=false;selected=null;directoryFilter.value='';show(mobile.matches?'':'directory')})
window.addEventListener('crd:built',e=>update(e.detail))
// Keep the canvas size stable while drilling down into a character's connections.
const detail=$('details'), home=detail.parentElement, profile=document.createElement('section')
profile.id='character-profile'
profile.innerHTML='<div class="profile-header"><strong>Quan hệ trực tiếp</strong><button aria-label="Đóng chi tiết">×</button></div>'
const contactFilter=document.createElement('input')
contactFilter.type='search'
contactFilter.placeholder='Lọc tên hoặc quan hệ…'
contactFilter.setAttribute('aria-label','Lọc tên hoặc quan hệ trực tiếp')
profile.append(contactFilter)
let currentStrip,contactKeys
contactFilter.oninput=()=>{
 const term=normalizeTerm(contactFilter.value.trim())
 if(!currentStrip)return
 if(!contactKeys)contactKeys=Array.from(currentStrip.children,button=>[button,normalizeTerm(button.textContent+' '+button.dataset.contact)])
 let count=0
 for(const [row,key] of contactKeys){
  const matched=key.includes(term)
  if(row.hidden===matched)row.hidden=!matched
  if(matched)count++
 }
 profile.querySelector('strong').textContent='Liên hệ trực tiếp · '+count
}
profile.querySelector('button').onclick=()=>$('scope-all').click()
$('directory').querySelector('footer').before(profile)
function placeDetail(){
 const hasCard=!!$('edit-person')
 const docked=hasCard&&!mobile.matches&&document.body.dataset.panel==='directory'&&!document.body.classList.contains('map-expanded')
 profile.hidden=!docked
 const dest=docked?profile:home
 if(docked){
  const strip=detail.querySelector('.connections')
  if(currentStrip!==strip){
   currentStrip=strip;contactKeys=null;contactFilter.value=''
  }
  const count=currentStrip?.childElementCount||0
  contactFilter.hidden=count<8
  profile.querySelector('strong').textContent=count?'Liên hệ trực tiếp · '+count:'Chi tiết nhân vật'
  profile.scrollTop=0
 }
 if(detail.parentElement!==dest)dest.append(detail)
 if(!hasCard){currentStrip=null;contactKeys=null;if(selected)highlight(null)}
}
new MutationObserver(placeDetail).observe(detail,{childList:true})
new MutationObserver(placeDetail).observe(document.body,{attributeFilter:['class','data-panel']})
placeDetail()
update(api.current)
// Fit after the rail and the directory have taken their final widths.
placeTools()
if(api.current)$('fit').click()
})()
