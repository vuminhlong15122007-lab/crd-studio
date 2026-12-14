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
q('.export-menu .menu').prepend($('save'))
$('save').textContent='Tải tệp .crd'
q('.export-menu summary').innerHTML=icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')+'Xuất'
$('cloud-quick-save').insertAdjacentHTML('afterbegin',icon('M6 18a5 5 0 0 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9M12 21V11m-4 4 4-4 4 4'))
q('.preview-actions').append(q('.history'),$('layer-menu'),$('add-person'))
q('.arrange').prepend($('move-cards'))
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
 if(view==='code')$('code').focus()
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
let org=false, model, visible=[], counts, selected
const roster=$('roster')
function highlight(id){
 selected=id
 for(const row of roster.children)row.classList.toggle('chosen',row.dataset.key===id)
}
$('canvas').addEventListener('click',event=>highlight(event.target.closest('[data-node-id]')?.dataset.nodeId))
function list(){
 for(const [id,active] of [['people-filter',!org],['org-filter',org]])$(id).setAttribute('aria-pressed',String(active))
 $('create-entry').textContent=org?'＋ Thêm tổ chức':'＋ Thêm nhân vật'
 roster.replaceChildren()
 visible=(model?.nodes||[]).filter(n=>n.kind!=='gap'&&(['organization','branch'].includes(n.kind)===org))
 if(!visible.length)roster.textContent=org?'Chưa có tổ chức':'Chưa có nhân vật'
 appendPage(0)
 roster.scrollTop=0
}
function appendPage(start){
 const fragment=document.createDocumentFragment()
 for(const node of visible.slice(start,start+80)){
  const row=document.createElement('button'), label=node.name||'Chưa rõ tên'
  row.dataset.key=node.id
  const avatar=document.createElement('span'),title=document.createElement('strong'),count=document.createElement('small')
  avatar.textContent=org?'◇':label.split(/\s+/).map(w=>w[0]).filter(Boolean).slice(-2).join('').toUpperCase()
  const portrait=api.current?.layout.all.get(node.id)?.portrait
  if(typeof portrait==='string'&&portrait.startsWith('data:image/')){
   const img=new Image();img.alt='';img.src=portrait;avatar.replaceChildren(img)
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
$('people-filter').onclick=()=>{org=false;list()}
$('org-filter').onclick=()=>{org=true;list()}
$('create-entry').onclick=()=>$(org?'add-organization':'add-person').click()
const empty=document.createElement('button')
empty.id='first-person';empty.textContent='＋ Thêm nhân vật đầu tiên'
empty.onclick=()=>$('add-person').click()
empty.hidden=true;q('.canvas-wrap').append(empty)
function update(result){
 if(!result||result.model===model)return
 model=result.model
 counts=new Map()
 for(const e of model.edges)for(const id of [...e.from,...e.to])counts.set(id,(counts.get(id)||0)+1)
 empty.hidden=model.nodes.length>0
 list()
}
$('diagnostics').addEventListener('click',e=>{
 if(mobile.matches&&e.target.closest('button')?.textContent.includes('W03'))show('')
},true)
window.addEventListener('crd:document',()=>{org=false;show(mobile.matches?'':'directory')})
window.addEventListener('crd:built',e=>update(e.detail))
update(api.current)
})()
