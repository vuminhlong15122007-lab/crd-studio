(function(){'use strict';
const $=id=>document.getElementById(id),code=$('code'),lines=$('lines'),state=$('state'),canvas=$('canvas'),viewport=$('viewport'),diagnostics=$('diagnostics'),details=$('details');let current=null,validSource='',dirty=false,scale=1,x=0,y=0,timer,revision=0;const collapsed=new Set(),portraitCache=new Map();
const examples={...globalThis.CRD.examples,...globalThis.CRD.atlases}
const exampleNames=['Gia tộc họ Lâm','Hôn nhân và đa thai','Danh tính và sinh tử','Sư đồ và quan hệ xã hội','Tổ chức và quyền lực','Phân thân và hợp thể','Trường hợp cần xác nhận','Ví dụ tổng hợp','Giám sát, đồng hành và chủ tớ','La Tiểu Hắc Chiến Ký · 89 nhân vật','Mạng hình sao · 1.000 nhân vật','Bác và cháu · Mẹ chưa rõ tên','Bác và cháu · Trung gian chưa xác định','Inuyasha · 19 nhân vật','Inuyasha · 167 nhân vật · Trọn bộ TV','Thám tử lừng danh Conan · 145 nhân vật'];Object.keys(examples).forEach((key,i)=>$('examples').add(new Option(exampleNames[i]||key,key)));
const overview=document.createElement('div')
overview.className='overview'
overview.hidden=true
overview.innerHTML='<canvas width="360" height="224" aria-label="Toàn cảnh sơ đồ"></canvas><span></span>'
viewport.parentElement.append(overview)
const mini=overview.querySelector('canvas'),lens=overview.querySelector('span')
let miniSource,projection
function updateOverview(){
 const svg=canvas.querySelector('svg')
 if(!current||!svg||!scale)return
 const {width,height}=svg.viewBox.baseVal
 const w=viewport.clientWidth/scale,h=viewport.clientHeight/scale
 overview.hidden=current.layout.boxes.length<8||(w>=width-1&&h>=height-1)||viewport.clientWidth<360
 if(overview.hidden)return
 const ratio=Math.min(mini.width/width,mini.height/height)
 const left=(mini.width-width*ratio)/2,top=(mini.height-height*ratio)/2
 projection={ratio,left,top}
 if(miniSource!==current){
  miniSource=current
  const ctx=mini.getContext('2d')
  ctx.resetTransform()
  ctx.clearRect(0,0,mini.width,mini.height)
  ctx.setTransform(ratio,0,0,ratio,left,top)
  const m=svg.querySelector('g[transform]').transform.baseVal.consolidate().matrix
  ctx.translate(m.e,m.f)
  for(const b of current.layout.frames){
   ctx.fillStyle='#eae9d5';ctx.fillRect(b.x,b.y,b.w,b.h)
  }
  ctx.globalAlpha=.7
  ctx.lineWidth=Math.max(2,1.5/ratio)
  for(const route of current.layout.routes){
   ctx.strokeStyle=route.color
   ctx.beginPath()
   route.points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py))
   ctx.stroke()
  }
  ctx.globalAlpha=1
  ctx.fillStyle='#243f50'
  for(const box of current.layout.boxes)ctx.fillRect(box.x,box.y,box.w,Math.max(box.h,2/ratio))
 }
 const bounds=(a,max)=>Math.max(0,Math.min(max,a))
 const x1=bounds(left-x/scale*ratio,mini.width),y1=bounds(top-y/scale*ratio,mini.height)
 const x2=bounds(left+(w-x/scale)*ratio,mini.width),y2=bounds(top+(h-y/scale)*ratio,mini.height)
 Object.assign(lens.style,{left:x1/mini.width*100+'%',top:y1/mini.height*100+'%',width:(x2-x1)/mini.width*100+'%',height:(y2-y1)/mini.height*100+'%'})
}
function navigateOverview(e){
 const rect=mini.getBoundingClientRect(),{ratio,left,top}=projection
 x=viewport.clientWidth/2-((e.clientX-rect.left)*mini.width/rect.width-left)/ratio*scale
 y=viewport.clientHeight/2-((e.clientY-rect.top)*mini.height/rect.height-top)/ratio*scale
 transform()
}
mini.onpointerdown=e=>{mini.setPointerCapture(e.pointerId);navigateOverview(e)}
mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId))navigateOverview(e)}
function zoomBy(factor){
 const next=Math.min(4,Math.max(minScale,scale*factor))
 if(!scale)return fit()
 x=viewport.clientWidth/2-(viewport.clientWidth/2-x)*next/scale
 y=viewport.clientHeight/2-(viewport.clientHeight/2-y)*next/scale
 scale=next;transform()
}
// Supplement the full graph only in the empty margins at overview scale.
const sideIndex=document.createElement('aside'),sideKey=document.createElement('aside')
sideIndex.className='map-index map-left'
sideKey.className='map-index map-right'
sideIndex.hidden=sideKey.hidden=true
viewport.parentElement.append(sideIndex,sideKey)
let indexSource
function updateIndex(){
 const svg=canvas.querySelector('svg')
 if(!current||!svg)return
 const free=viewport.clientWidth-x-svg.viewBox.baseVal.width*scale
 const hide=current.plan?.dense&&scale<.17||scale>.38||!scale||viewport.clientHeight<300||viewport.parentElement.classList.contains('exploring')
 sideIndex.hidden=hide||x<244||!current.layout.frames.length
 sideKey.hidden=hide||free<244||!current.model.edges.length
 if((sideIndex.hidden&&sideKey.hidden)||indexSource===current)return
 indexSource=current
 function element(tag,text){
  const node=document.createElement(tag)
  node.textContent=text
  return node
 }
 const modules={M1:'Hôn nhân và tình cảm',M2:'Gia đình và giám hộ',M3:'Thực thể',M4:'Quan hệ xã hội',M5:'Sư môn và kết nghĩa',M6:'Tổ chức và quyền lực',M7:'Siêu nhiên và bản thể'}
 const totals=new Map(),roles=new Map()
 for(const edge of current.plan.edges){
  totals.set(edge.module,1+(totals.get(edge.module)||0))
  if(edge.kind!=='role')continue
  const target=edge.to[0]
  if(!roles.has(target))roles.set(target,new Set())
  roles.get(target).add(edge.from[0])
 }
 sideIndex.replaceChildren(element('h3','Tổ chức và chi nhánh'))
 for(const frame of current.layout.frames){
  const row=element('button',frame.name)
  row.type='button'
  if(frame.parent)row.className='branch-entry'
  const size=roles.get(frame.id)?.size||0
  const people=new Set(roles.get(frame.id))
  const children=current.layout.frames.filter(f=>f.parent===frame.id)
  for(const child of children)for(const id of roles.get(child.id)||[])people.add(id)
  row.append(element('small',children.length?people.size+' người · '+children.length+' chi nhánh':size+' người có vai trò trực tiếp'))
  row.onclick=()=>{
   const group=canvas.querySelector('g[transform]').transform.baseVal.getItem(0).matrix
   scale=Math.max(scale,Math.min(.85,viewport.clientWidth/(frame.w+128)))
   x=viewport.clientWidth/2-(frame.x+frame.w/2+group.e)*scale
   y=48-(frame.y+group.f)*scale
   transform()
  }
  sideIndex.append(row)
 }
 sideKey.replaceChildren(element('h3','Nhóm quan hệ'))
 for(const [key,name] of Object.entries(modules)){
  if(!totals.has(key))continue
  const row=element('div',name)
  const swatch=element('i','')
  swatch.style.background=CRD.colors[key]
  row.prepend(swatch)
  row.append(element('strong',totals.get(key)))
  sideKey.append(row)
 }
}


// Overview labels live outside the exported SVG, so their size stays readable.
const landmarks=document.createElement('div')
landmarks.className='landmarks'
viewport.append(landmarks)
landmarks.addEventListener("pointerdown",e=>e.stopPropagation())
const layerMenu=$('layer-menu'),layerList=$('layer-list'),labelsToggle=$('show-landmarks')
const moduleNames={M1:'Tình cảm',M2:'Gia đình',M4:'Xã hội',M5:'Sư môn',M6:'Tổ chức và quyền lực',M7:'Bản thể và năng lực'}
// The installed SVG stays stable while the user pans, zooms or selects a card.
// Manual bends can replace wires in place, so their new result also invalidates the index.
let indexedDiagram, indexedSvg, indexedNodes, indexedWires, indexedEdges, highlighted
function graphElements(){
 const svg=canvas.firstElementChild
 if(svg!==indexedSvg||current!==indexedDiagram){
  indexedDiagram=current
  indexedSvg=svg
  indexedNodes=null
  indexedWires=null
  indexedEdges=null
  highlighted=new Set(svg?.querySelectorAll('.selected,.related,.neighbor'))
 }
 return svg
}
function addToIndex(index,key,value){
 const group=index.get(key)
 if(group)group.push(value)
 else index.set(key,[value])
}
function nodeElements(id){
 const svg=graphElements()
 if(!indexedNodes){
  indexedNodes=new Map()
  for(const element of svg?.querySelectorAll('[data-node-id]')||[])addToIndex(indexedNodes,element.dataset.nodeId,element)
 }
 return indexedNodes.get(id)||[]
}
function wireElements(ids){
 const svg=graphElements()
 if(!indexedWires){
  indexedWires=new Map()
  for(const element of svg?.querySelectorAll('[data-edge-id],[data-edge-ids]')||[]){
   for(const id of (element.dataset.edgeIds||element.dataset.edgeId||'').split(/\s+/))if(id)addToIndex(indexedWires,id,element)
  }
 }
 const elements=new Set()
 for(const id of ids)for(const element of indexedWires.get(id)||[])elements.add(element)
 return elements
}
function edgeModels(ids){
 graphElements()
 if(!indexedEdges)indexedEdges=new Map(current.model.edges.map((edge,order)=>[edge.id,{edge,order}]))
 return [...new Set(ids)].map(id=>indexedEdges.get(id)).filter(Boolean).sort((a,b)=>a.order-b.order).map(item=>item.edge)
}
function highlightElement(element,kind){
 highlighted.add(element)
 element.classList.add(kind)
}
let activeLayer='',landmarkData=[],lastDiagram,landmarkFrame
function highlightLayer(key){
 clearSelection()
 activeLayer=key
 const ids=new Set(),people=new Set()
 for(const edge of current.model.edges)if(edge.module===key){
  ids.add(edge.id)
  for(const id of [...edge.from,...edge.to])people.add(id)
 }
 for(const el of canvas.querySelectorAll('[data-edge-id],[data-node-id]')){
  const match=people.has(el.dataset.nodeId)||(el.dataset.edgeIds||el.dataset.edgeId||'').split(/\s+/).some(id=>ids.has(id))
  el.classList.toggle('muted-layer',!!key&&!match)
 }
 for(const button of layerList.children)button.setAttribute('aria-pressed',String(button.dataset.key===key))
 $('layer-label').textContent=key||'Lớp'
 layerMenu.classList.toggle('filtered',!!key)
 layerMenu.open=false
 scheduleLandmarks()
}

let clusterIndex=[]
function indexStars(){
 const hubs=new Map()
 for(const card of current.layout.boxes){
  if(!card.cluster)continue
  const {hub,number}=card.cluster
  if(!hubs.has(hub))hubs.set(hub,{core:current.layout.all.get(hub),count:0,groups:new Map()})
  const star=hubs.get(hub)
  star.count++
  if(!star.groups.has(number))star.groups.set(number,{number,members:[],left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity})
  const g=star.groups.get(number)
  g.members.push(card)
  g.left=Math.min(g.left,card.x);g.right=Math.max(g.right,card.x+card.w)
  g.top=Math.min(g.top,card.y);g.bottom=Math.max(g.bottom,card.y+card.h)
 }
 clusterIndex=[...hubs.values()]
}
function showClusters(m,w,h){
 for(const {core,groups,count} of clusterIndex){
  const anchor=document.createElement('button')
  anchor.type='button';anchor.className='cluster-core'
  anchor.style.left=x+(core.x+core.w/2+m.e)*scale+'px'
  anchor.style.top=y+(core.y+core.h/2+m.f)*scale+'px'
  anchor.textContent=(core.name||core.id)+' · '+count+' liên kết'
  anchor.onclick=()=>window.CRDWorkspaceAPI.focus(core.id)
  landmarks.append(anchor)
  for(const g of [...groups.values()].sort((a,b)=>a.number-b.number)){
   const cx=(g.left+g.right)/2,cy=(g.top+g.bottom)/2
   const px=x+(cx+m.e)*scale,py=y+(cy+m.f)*scale
   const bw=Math.min(164,Math.max(18,(g.right-g.left+12)*scale))
   const bh=Math.min(74,Math.max(17,(g.bottom-g.top+32)*scale))
   if(px+bw/2<0||px-bw/2>w||py+bh/2<0||py-bh/2>h)continue
   const button=document.createElement('button')
   button.type='button';button.className='cluster-card'
   Object.assign(button.style,{left:px+'px',top:py+'px',width:bw+'px',height:bh+'px'})
   const title='Cụm '+String(g.number).padStart(2,'0')
   const names=g.members.map(b=>b.name||b.id)
   button.title=title+' · '+names.length+' người\n'+names.join(', ')
   button.setAttribute('aria-label',title+', '+names.length+' người, từ '+names[0]+' đến '+names.at(-1))
   const heading=document.createElement('strong')
   heading.textContent=bw<46||bh<35?String(g.number):title
   button.append(heading)
   if(bh>=35&&bw>=46){
    const detail=document.createElement('small')
    detail.textContent=names.length+' người'
    button.append(detail)
   }
   button.onclick=()=>{
    goToMapPoint(cx,cy,Math.max(.37,Math.min(1,(w-38)/(g.right-g.left+20),(h-98)/(g.bottom-g.top+40))))
    y-=32;transform()
    details.textContent=title+' · '+names.length+' nhân vật liên kết với '+(core.name||core.id)
   }
   landmarks.append(button)
  }
 }
}
function prepareAtlas(){
 if(!current||lastDiagram===current)return
 focusedId=null
 const same=lastDiagram?.model.title===current.model.title
 if(lastDiagram&&lastDiagram.model!==current.model)details.textContent='Chọn nhân vật hoặc đường nối để xem thông tin.'
 canvas.classList.remove('has-selection')
 lastDiagram=current
 indexStars()
 const degree=new Map(),counts=new Map()
 for(const edge of current.model.edges){
  counts.set(edge.module,(counts.get(edge.module)||0)+1)
  for(const id of [...edge.from,...edge.to])degree.set(id,(degree.get(id)||0)+1)

 }
 const byId=new Map(current.model.nodes.map(n=>[n.id,n]))
 const candidates=[...current.layout.frames,...current.layout.boxes].map(b=>{
  const node=byId.get(b.id),group=['organization','branch'].includes(node?.kind)
  return {box:b,group,title:node?.name,score:(group?5:0)+(degree.get(b.id)||0)}
 }).filter(d=>d.title&&d.score>=3).sort((a,b)=>b.score-a.score||a.box.id.localeCompare(b.box.id))
 landmarkData=candidates.slice(0,80)
 layerList.replaceChildren()
 for(const [key,name] of [['','Tất cả quan hệ'],...Object.entries(moduleNames)]){
  if(key&&!counts.has(key))continue
  const item=document.createElement('button'),dot=document.createElement('i'),count=document.createElement('span')
  dot.style.background=key?CRD.colors[key]:'#24463c'
  count.textContent=key?counts.get(key):current.model.edges.length
  item.type='button';item.dataset.key=key;item.append(dot,name,count)
  item.onclick=()=>highlightLayer(key)
  layerList.append(item)
 }
 highlightLayer(same&&counts.has(activeLayer)?activeLayer:'')
}
function scheduleLandmarks(){
 if(landmarkFrame)return
 landmarkFrame=requestAnimationFrame(drawLandmarks)
}
// Aggregate actual memberships only. Unassigned characters stay in a separate
// bucket. Multiple affiliations remain inspectable in their respective groups.
let showRaw=true
function groupOverview(w,h){
 if(showRaw)return false
 const frames=current.layout.frames
 if(!current.plan.dense||!frames.length||!atFit()||w<290||h<310||viewport.parentElement.classList.contains('exploring'))return false
 const groups=new Map(frames.map(f=>[f.id,{id:f.id,name:f.name,people:new Set(),links:new Map(),weight:0}]))
 const affiliations=new Map(frames.map(f=>[f.id,new Set([f.id])]))
 const people=current.model.nodes.filter(n=>n.kind==='character'||n.kind==='unknown')
 const byId=new Map(people.map(n=>[n.id,n]))
 const membership=e=>e.kind==='role'&&e.options.roles.some(role=>['member','leader','founder','former_member','undercover'].includes(role))
 for(const e of current.model.edges){
  if(!membership(e))continue
  const g=groups.get(e.to[0]),id=e.from[0]
  if(!g||!byId.has(id))continue
  g.people.add(id)
  if(!affiliations.has(id))affiliations.set(id,new Set())
  affiliations.get(id).add(g.id)
 }
 const other={id:'',name:'Chưa phân nhóm',people:new Set(),links:new Map(),weight:0}
 for(const n of people)if(!affiliations.has(n.id)){other.people.add(n.id);affiliations.set(n.id,new Set(['']))}
 if(other.people.size)groups.set('',other)
 if(groups.size<3||groups.size>25)return false
 const links=new Map()
 // Count each fact once per pair of distinct groups. A membership by itself
 // does not assert contact between the person's different employers.
 for(const edge of current.model.edges){
  if(membership(edge))continue
  const ids=[...new Set([...edge.from,...edge.to])]
  const seen=new Set()
  for(let i=0;i<ids.length;i++)for(const id of ids.slice(i+1)){
   for(const left of affiliations.get(ids[i])||[])for(const right of affiliations.get(id)||[]){
    if(left===right)continue
    const pair=[left,right].sort(),key=JSON.stringify(pair)
    if(seen.has(key))continue
    seen.add(key)
    const [a,b]=pair.map(k=>groups.get(k))
    if(!links.has(key))links.set(key,{a,b,count:0})
    const link=links.get(key)
    link.count++;a.weight++;b.weight++
    a.links.set(b,link.count);b.links.set(a,link.count)
   }
  }
 }
 const list=[...groups.values()].sort((a,b)=>b.weight-a.weight||b.people.size-a.people.size)
 const cols=Math.min(Math.max(2,Math.floor((w-12)/155)),Math.ceil(Math.sqrt(list.length*w/h*.67)))
 const rows=Math.ceil(list.length/cols),dx=(w-12)/cols,dy=Math.max(87,(h-92)/rows)
 const height=rows*dy+92
 const spots=Array.from({length:list.length},(_,i)=>{
  const row=Math.floor(i/cols),size=cols
  return {x:w/2+(i%cols-(size-1)/2)*dx,y:38+(row+.5)*dy}
 })
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 for(const g of list){
  const score=s=>[...g.links].reduce((n,[other,count])=>n+(other.spot?count*distance(s,other.spot):0),distance(s,{x:w/2,y:h/2})*.5)
  spots.sort((a,b)=>score(a)-score(b))
  g.spot=spots.shift()
 }
 // Pair swaps reduce weighted wire length without moving groups on each hover.
 const cost=()=>[...links.values()].reduce((n,l)=>n+Math.sqrt(l.count)*distance(l.a.spot,l.b.spot),0)
 let best=cost()
 for(let pass=0;pass<3;pass++)for(let i=0;i<list.length;i++)for(const b of list.slice(i+1)){
  const a=list[i],temp=a.spot;a.spot=b.spot;b.spot=temp
  const next=cost()
  if(next<best)best=next
  else{b.spot=a.spot;a.spot=temp}
 }
 const root=document.createElement('div')
 root.className='group-overview'
 const scroll=document.createElement('div')
 scroll.className='group-scroll'
 scroll.addEventListener('wheel',event=>{if(height>h+1&&!event.ctrlKey)event.stopPropagation()})
 scroll.append(root)
 root.style.height=(height-45)+'px'
 const title=document.createElement('strong')
 title.textContent=frames.length+' tổ chức · '+people.length+' nhân vật'
 const all=document.createElement('button')
 all.type='button';all.className='show-all';all.textContent='Xem mọi liên kết'
 all.onclick=()=>{showRaw=true;scheduleLandmarks()}
 const caption=document.createElement('small')
 caption.textContent='Nét đậm hơn biểu thị nhiều liên hệ hơn · Gồm cả cựu thành viên'
 root.append(title,all,caption)
 const wire=document.createElement('canvas'),ratio=Math.min(devicePixelRatio,2)
 wire.width=w*ratio;wire.height=(height-45)*ratio;wire.style.width=w+'px';wire.style.height=(height-45)+'px'
 root.append(wire)
 const ctx=wire.getContext('2d');ctx.scale(ratio,ratio)
 function paint(focus){
  ctx.clearRect(0,0,w,height)
  for(const {a,b,count} of links.values()){
   if(focus&&a!==focus&&b!==focus)continue
   ctx.strokeStyle=focus?'#146f61':'#658781';ctx.globalAlpha=focus ? .88 : .42
   ctx.lineWidth=Math.min(4,.9+Math.log2(count)*.55)
   const start=a.spot,end=b.spot
   const sx=Math.sign(end.x-start.x),sy=Math.sign(end.y-start.y)
   const offset=((list.indexOf(a)*7+list.indexOf(b)*3)%7-3)*1.7
   ctx.beginPath();ctx.moveTo(start.x,start.y)
   if(sx&&sy){
    // Route long runs along the gutters, outside intervening cards.
    const laneX=start.x+sx*dx/2+offset,laneY=end.y-sy*dy/2+offset
    ctx.lineTo(laneX,start.y);ctx.lineTo(laneX,laneY)
    ctx.lineTo(end.x,laneY)
   }else if(sx&&Math.abs(end.x-start.x)>dx*1.1){
    const lane=start.y+(start.y>height/2?-1:1)*dy/2+offset
    ctx.lineTo(start.x,lane);ctx.lineTo(end.x,lane)
   }else if(sy&&Math.abs(end.y-start.y)>dy*1.1){
    const lane=start.x+(start.x>w/2?-1:1)*dx/2+offset
    ctx.lineTo(lane,start.y);ctx.lineTo(lane,end.y)
   }
   ctx.lineTo(end.x,end.y);ctx.stroke()
  }
  for(const g of list){
   const count=focus?.links.get(g)
   g.button.classList.toggle('dim',!!focus&&g!==focus&&!count)
   g.info.textContent=count?count+' liên kết':g.people.size+' người liên quan'
  }
 }
 for(const g of list){
  const btn=g.button=document.createElement('button')
  btn.type='button';btn.className='group-jump'
  Object.assign(btn.style,{left:g.spot.x+'px',top:g.spot.y+'px',width:Math.min(178,dx-24)+'px'})
  const name=document.createElement('b'),info=g.info=document.createElement('small')
  name.textContent=g.name;btn.title=g.name
  const portrait=g.id&&[...g.people].map(id=>current.layout.all.get(id)?.portrait).find(Boolean)
  if(portrait&&dx>164){
   const img=document.createElement('img');img.src=portrait;img.alt='';btn.append(img)
  }
  btn.append(name,info)
  btn.onmouseenter=btn.onfocus=()=>paint(g)
  btn.onmouseleave=btn.onblur=()=>paint()
  btn.onclick=()=>{
   if(g.id)window.CRDWorkspaceAPI.focus(g.id)
   else{
    details.replaceChildren();detailLine('Chưa khai báo nhóm')
    showConnections([...g.people].map(id=>({id,label:''})))
   }
  }
  root.append(btn)
 }
 paint();landmarks.append(scroll)
 return true
}

// Off-screen neighbors are navigation shortcuts, never extra facts or SVG nodes.
let focusedId
function showNeighbors(w,h){
 if(!focusedId||scale<.32||w<470||h<320||!canvas.classList.contains('has-selection')||viewport.classList.contains('link-mode')||drag)return
 const center=current.layout.all.get(focusedId)
 if(!center)return
 const svg=canvas.querySelector('svg'),vb=svg.viewBox.baseVal
 const m=svg.querySelector('g[transform]').transform.baseVal.getItem(0).matrix
 const px=b=>x+(b.x+m.e-vb.x)*scale,py=b=>y+(b.y+m.f-vb.y)*scale
 const bounds=current.layout.boxes.map(b=>({x:px(b),y:py(b),w:b.w*scale,h:b.h*scale}))
 for(const route of current.layout.routes)for(const mark of route.marks){
  const half=(mark.halfWidth||14)+5
  bounds.push({x:px(mark)-half*scale,y:py(mark)-20*scale,w:2*half*scale,h:40*scale})
 }
 const rows=[[],[]],seen=new Set()
 for(const edge of incident(focusedId)){
  const ids=[...edge.from,...edge.to]
  for(const id of ids){
   const b=current.layout.all.get(id)
   if(!b||!b.name||id===focusedId||seen.has(id))continue
   seen.add(id)
   const left=px(b),top=py(b),right=left+b.w*scale,bottom=top+b.h*scale
   if(right>0&&left<w&&bottom>0&&top<h)continue
   const dx=(left+right-w)/2,dy=(top+bottom-h)/2
   rows[dx<0?0:1].push({id,name:b.name,dx,dy,edge})
  }
 }
 for(const [side,items] of rows.entries()){
  const width=Math.min(152,Math.floor(w*.22)),left=side?w-width-12:12
  const bottom=h-(side&&!overview.hidden?174:64)
  let y=14,shown=0
  for(const item of items.sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy))){
   while(y<bottom&&bounds.some(b=>b.x<left+width&&b.x+b.w>left&&b.y<y+50&&b.y+b.h>y))y+=18
   if(y>bottom-48||shown>=4)break
   const btn=document.createElement('button'),style=CRD.appearance(item.edge)
   btn.type='button';btn.className='neighbor-pin'
   Object.assign(btn.style,{left:left+'px',top:y+'px',width:width+'px',borderLeftColor:style.color})
   const name=document.createElement('b'),label=document.createElement('small')
   name.textContent=item.name
   label.textContent=connectionLabel(item.edge,focusedId,item.id)
   btn.append(name,label)
   shown++
   btn.title=label.textContent+' · Đi đến '+item.name
   btn.onclick=()=>{window.CRDWorkspaceAPI.focus(item.id);$('search').value=item.name}
   landmarks.append(btn)
   y+=56
  }
 }
}

function drawLandmarks(){
 landmarkFrame=0
 landmarks.replaceChildren()
 const w=viewport.clientWidth,h=viewport.clientHeight
 labelsToggle.parentElement.hidden=!clusterIndex.length&&!current?.plan?.dense&&!(w<640&&current?.layout.frames.length&&current.layout.boxes.length>=16)
 const summary=!!(clusterIndex.length&&scale&&scale<.22&&labelsToggle.checked&&!activeLayer)
 canvas.classList.toggle('cluster-summary',summary)
 if(summary)canvas.style.setProperty('--trunk-width',(1.4/scale)+'px')
 canvas.classList.toggle('map-scale',!!scale&&scale<.4)
 if(scale&&scale<.4){
  canvas.style.setProperty('--overview-line',Math.min(16,Math.max(2.5,.76/scale))+'px')
  canvas.style.setProperty('--overview-hit',Math.min(40,4/scale)+'px')
 }
 if(current&&labelsToggle.checked&&!activeLayer)showNeighbors(w,h)
 if(!current||!labelsToggle.checked||!scale||scale>.52||current.layout.boxes.length<16||w<200||h<150||activeLayer)return
 const m=canvas.querySelector('svg g[transform]')?.transform.baseVal.getItem(0)?.matrix
 if(!m)return
 if(summary){showClusters(m,w,h);return}
 if(clusterIndex.length||viewport.classList.contains('link-mode')||$('route-mode').getAttribute('aria-pressed')==='true')return
 if(groupOverview(w,h))return
 if(showRaw&&current.plan.dense&&atFit()){
  const back=document.createElement('button')
  back.className='back-groups';back.type='button';back.textContent='Xem theo nhóm'
  back.onclick=()=>{showRaw=false;scheduleLandmarks()}
  landmarks.append(back)
 }

 // Use empty side margins for navigation, never cover the drawing.
 if(current.plan?.dense&&w>=640&&scale<.17&&h>320){
  const right=w-x-canvas.querySelector('svg').viewBox.baseVal.width*scale
  for(const group of [false,true]){
   const margin=group?right:x
   if(margin<150)continue
   const panel=document.createElement('nav')
   panel.className='atlas-jump'
   panel.style[group?'right':'left']='10px'
   panel.style.width=Math.min(182,margin-20)+'px'
   const heading=document.createElement('strong')
   heading.textContent=group?'Tổ chức và nhóm':'Nhân vật trung tâm'
   panel.setAttribute('aria-label',heading.textContent)
   panel.append(heading)
   const items=landmarkData.filter(entry=>entry.group===group)
   if(group)panel.style.maxHeight=(h-95)+'px'
   for(const {box,title} of (group?items:items.slice(0,Math.min(10,Math.floor((h-110)/39))))){
    const button=document.createElement('button')
    button.type='button';button.title=title
    if(box.options?.portrait){
     const img=document.createElement('img')
     img.src=box.options.portrait;img.alt='';button.append(img)
    }
    const name=document.createElement('span');name.textContent=title;button.append(name)
    button.onclick=()=>window.CRDWorkspaceAPI.focus(box.id)
    panel.append(button)
   }
   if(items.length)landmarks.append(panel)
  }
 }
 if(y>86&&w<640&&current.layout.frames.length){
  const nav=document.createElement('div')
  nav.className='atlas-nav'
  const caption=document.createElement('strong')
  caption.textContent='Tổ chức và nhóm'
  nav.append(caption)
  const groupToggle=landmarks.querySelector('.back-groups')
  if(groupToggle)nav.append(groupToggle)
  const row=document.createElement('div')
  let startX,startScroll
  row.onpointerdown=e=>{startX=e.clientX;startScroll=row.scrollLeft}
  row.onpointermove=e=>{
   if(e.buttons&&Math.abs(e.clientX-startX)>5){
    row.setPointerCapture(e.pointerId);row.scrollLeft=startScroll+startX-e.clientX
   }
  }
  for(const b of current.layout.frames.filter(f=>!f.parent)){
   const item=document.createElement('button')
   item.textContent=b.name;item.type='button'
   item.onclick=()=>window.CRDWorkspaceAPI.focus(b.id,{select:false})
   row.append(item)
  }
  nav.append(row)
  if(row.children.length)landmarks.append(nav)
  const free=h-y-canvas.querySelector('svg').viewBox.baseVal.height*scale
  if(free>113){
   const quick=document.createElement('div')
   quick.className='quick-people'
   for(const {box,group,title} of landmarkData){
    if(group||!box.options?.portrait)continue
    const item=document.createElement('button'),img=document.createElement('img')
    img.src=box.options.portrait;img.alt=''
    item.type='button';item.append(img,title)
    item.onclick=()=>window.CRDWorkspaceAPI.focus(box.id)
    quick.append(item)
    if(quick.children.length>=Math.min(6,Math.floor(w/82)))break
   }
   landmarks.append(quick)
  }
  if(row.children.length)return
 }

}
labelsToggle.onchange=()=>{showRaw=true;scheduleLandmarks()}
const compactRoute=$('compact-thorough')
compactRoute.onchange=()=>{
 $('thorough').checked=compactRoute.checked
 layerMenu.open=false
 build()
}
layerMenu.ontoggle=()=>{compactRoute.checked=$('thorough').checked}
document.addEventListener('pointerdown',e=>{if(!layerMenu.contains(e.target))layerMenu.open=false},true)
window.addEventListener('crd:built',prepareAtlas)
canvas.addEventListener('dblclick',event=>{
 const card=event.target.closest('[data-node-id]')
 if(card)window.CRDWorkspaceAPI.focus(card.dataset.nodeId)
})

let transformFrame
function scheduleTransform(){
 if(!transformFrame)transformFrame=requestAnimationFrame(transform)
}
function transform(){cancelAnimationFrame(transformFrame);transformFrame=0;oldSize={w:viewport.clientWidth,h:viewport.clientHeight};scheduleLandmarks();updateOverview();updateIndex();canvas.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';$('zoom-label').textContent=(scale<.01?(scale*100).toFixed(2):Math.round(scale*100))+'%'}
function numbers(){const count=code.value.split('\n').length;if(lines.childNodes.length&&lines.dataset.count===String(count))return;lines.dataset.count=count;lines.textContent=Array.from({length:count},(_,i)=>i+1).join('\n');$('line-count').textContent=count+' dòng'}
function warnReplace(){return !dirty||confirm('Mã đang có thay đổi chưa lưu. Bạn muốn thay nội dung?')}
let cancelJob,buildWorker,validSettings,openingDocument=true
window.addEventListener('crd:document',()=>{openingDocument=true})
function backgroundBuild(source,options,portraits){
 return new Promise((resolve,reject)=>{
  const job=revision
  const worker=buildWorker??=new Worker('./src/compile.js')
  const finish=(result,error)=>{
   worker.onmessage=worker.onerror=null
   if(error){worker.terminate();buildWorker=null}
   cancelJob=null
   if(error)reject(new Error(error))
   else resolve(result)
  }
  cancelJob=()=>{
   // A warm worker keeps the last audited geometry across bursts of typing.
   if(options.reuse)worker.postMessage({cancel:job})
   else{worker.terminate();buildWorker=null}
   finish(null)
  }
  worker.onerror=event=>{event.preventDefault();finish(null,event.message||'Worker unavailable')}
  worker.onmessage=({data})=>{if(data.job===job)finish(data.result,data.error)}
  worker.postMessage({source,options,portraits,job})
 })
}

function goToMapPoint(px,py,nextScale){
 const m=canvas.querySelector('svg g[transform]')?.transform.baseVal.getItem(0)?.matrix
 if(!m)return
 scale=Math.max(minScale,Math.min(4,nextScale))
 x=viewport.clientWidth/2-(px+m.e)*scale
 y=viewport.clientHeight/2-(py+m.f)*scale
 transform()
}
function rememberView(){
 if(!current||!scale||!viewport.clientWidth||atFit()&&(current.layout.boxes.length<=7||!viewport.classList.contains('link-mode')))return
 const svg=canvas.querySelector('svg'),vb=svg.viewBox.baseVal,m=svg.querySelector('g[transform]')?.transform.baseVal.getItem(0)?.matrix
 if(!m||!viewport.classList.contains('link-mode')&&scale<=Math.min(viewport.clientWidth/vb.width,viewport.clientHeight/vb.height,1)*1.02)return
 const px=(viewport.clientWidth/2-x)/scale-m.e,py=(viewport.clientHeight/2-y)/scale-m.f
 let closest,distance=Infinity
 for(const b of current.layout.boxes){
  const dx=px-b.x-b.w/2,dy=py-b.y-b.h/2
  if(dx*dx+dy*dy<distance){distance=dx*dx+dy*dy;closest={id:b.id,dx,dy,scale}}
 }
 return closest
}
function restoreView(anchor){
 const raw=showRaw
 fit()
 if(current.layout.incremental)showRaw=raw
 if(!anchor)return
 const b=current.layout.all.get(anchor.id)
 if(b)goToMapPoint(b.x+b.w/2+anchor.dx,b.y+b.h/2+anchor.dy,anchor.scale)
}
let oldSize
new ResizeObserver(()=>{
 const w=viewport.clientWidth,h=viewport.clientHeight,vb=canvas.querySelector('svg')?.viewBox.baseVal
 if(!w||!h||!vb)return
 if(oldSize&&(oldSize.w!==w||oldSize.h!==h)){
  if(atFit()||scale<=Math.min(oldSize.w/vb.width,oldSize.h/vb.height,1)*1.02||!scale)fit()
  else{x+=(w-oldSize.w)/2;y+=(h-oldSize.h)/2;transform()}
 }
 oldSize={w,h}
}).observe(viewport)
function markCrossing(button){
 let i=0
 button.onclick=()=>{
  if(!current||validSource!==code.value)return
  const crossings=current.layout.audit.crossings
  if(!crossings.length)return
  switchTab('preview')
  const entry=crossings[i%crossings.length]
  goToMapPoint(entry.x,entry.y,Math.max(1,scale))
  graphElements()
  for(const element of highlighted)element.classList.remove('related','selected')
  for(const element of wireElements(entry.ids)){
   if(element.dataset.edgeId&&element.dataset.edgeIds)highlightElement(element,'related')
  }
  const pin=document.createElement('div');pin.className='crossing-pin'
  viewport.append(pin);setTimeout(()=>pin.remove(),1500)
  button.textContent='Giao cắt '+(i%crossings.length+1)+' / '+crossings.length+' · Xem tiếp'
  i++
 }
}

function renderDiagnostics(result,urls=[]){diagnostics.replaceChildren();for(const url of urls)if(portraitCache.get(url)===false){const warning=document.createElement('p');warning.textContent='W02 · Không giải mã được ảnh nhân vật. Sơ đồ giữ ô tên.';diagnostics.append(warning)}for(const d of result.diagnostics||[]){const button=document.createElement('button');button.type='button';button.textContent=(d.severity==='error'?'Lỗi ':'Cảnh báo ')+d.code+' · dòng '+d.line+' · cột '+d.column+' · '+d.message+' '+(d.hint||'');button.dataset.severity=d.severity;button.title=[d.excerpt,(d.ids||[]).join(', ')].join('\n');if(d.code==='W03'&&!d.failed){button.title=button.textContent;button.textContent=d.code+' · '+d.message.split(' · ')[0]+' · Xem vị trí'}button.onclick=()=>{const start=code.value.split('\n').slice(0,Math.max(0,d.line-1)).reduce((n,s)=>n+s.length+1,0);code.focus();code.setSelectionRange(start,start+(code.value.split('\n')[d.line-1]||'').length)};if(d.code==="W03"&&!d.failed)markCrossing(button);diagnostics.append(button)}}
// Avoid parsing megabytes of base64 as XML and cloning the entire SVG tree.
function parseDiagram(svg){
 const images=[]
 if(svg.length>250000)svg=svg.replace(/<image href="(data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)"/g,(_,url)=>{
  images.push(url)
  return '<image data-photo-index="'+(images.length-1)+'"'
 })
 const doc=new DOMParser().parseFromString(svg,'image/svg+xml')
 if(images.length)for(const image of doc.querySelectorAll('image[data-photo-index]')){
  image.setAttribute('href',images[Number(image.getAttribute('data-photo-index'))])
  image.removeAttribute('data-photo-index')
 }
 return doc
}
// A saved .crd can have manual offsets appended to an otherwise unchanged sample.
async function sampleGeometry(source){
 if(!CRD.sampleRoutes||!crypto.subtle||source.length<10000)return
 const base=source.replace(layoutRecord,'')
 if(base===examples[selectedExample])return routeSeeds.get(selectedExample)
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(base))
 const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
 const key=Object.keys(CRD.sampleRoutes).find(k=>CRD.sampleFiles[k]?.endsWith('-'+hash.slice(0,12)+'.txt'))
 if(!key)return
 let seed=routeSeeds.get(key)
 if(!seed){
  const response=await fetch(CRD.sampleRoutes[key])
  if(!response.ok)return
  seed=await response.json()
  if(seed.sourceHash===hash)routeSeeds.set(key,seed)
 }
 return seed?.sourceHash===hash?seed:undefined
}
async function build(){
 clearTimeout(timer);timer=null
 cancelJob?.()
 const version=++revision,source=code.value;
 if(document.fonts?.status==='loading')await document.fonts.ready;
 const urls=[...source.matchAll(/data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+/g)].map(m=>m[0]);
 await Promise.all([...new Set(urls)].map(async url=>{if(portraitCache.has(url))return;const valid=await new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(!!img.naturalWidth&&!!img.naturalHeight);img.onerror=()=>resolve(false);img.src=url});portraitCache.set(url,valid)}));
 if(version!==revision||source!==code.value)return;
 const measureContext=document.createElement('canvas').getContext('2d');const measureText=(text,size)=>{measureContext.font='700 '+size+'px system-ui';return measureContext.measureText(text).width};
 const settings=JSON.stringify([$('view').value,$('thorough').checked,[...collapsed]])
 const reuse=!importedLayout&&!!autoDiagram&&settings===validSettings&&source!==validSource
 let result;try{
 if(location.protocol!=='file:'&&typeof Worker!=='undefined'&&($('thorough').checked||source.split('\n').length>80)){
  state.textContent='Đang xếp sơ đồ lớn…'
  const options={reuse,view:$('view').value||undefined,thorough:$('thorough').checked,collapsed:[...collapsed]}
  try{
   if(!options.view&&!options.collapsed.length){
    let seed
    if(source===examples[selectedExample])seed=routeSeeds.get(selectedExample)
    else if(openingDocument||!reuse)seed=await sampleGeometry(source).catch(()=>null)
    if(version!==revision||source!==code.value)return
    if(!options.thorough||seed?.thorough)options.routeSeed=seed
   }
   result=await backgroundBuild(source,options,new Set(urls.filter(url=>portraitCache.get(url))))
   if(!result)return
   document.body.dataset.engine='worker'
  }catch{
   document.body.dataset.engine='main'
  }
 }
 if(!result)result=await CRD.compileAsync(source,{previous:reuse?autoDiagram:null,measureText,view:$('view').value||undefined,thorough:$('thorough').checked,collapsed:[...collapsed],portraitUsable:(a,b)=>portraitCache.get(a)===true||portraitCache.get(b)===true},()=>version===revision&&source===code.value,()=>{state.textContent='Đang so sánh các cách xếp…'});if(!result||version!==revision||source!==code.value)return}catch(e){state.textContent='Không thể dựng sơ đồ. '+e.message;return}if(result.svg&&!result.diagnostics.some(d=>d.failed||d.severity==='error')){result=initializePositions(result,source);result=window.CRDManual?.restore(result)??result}renderDiagnostics(result,urls);if((result.diagnostics||[]).some(d=>d.severity==='error'||d.failed)||!result.svg){state.textContent=current?'Mã có lỗi. Đang giữ bản dựng hợp lệ gần nhất.':'Mã có lỗi. Chưa có sơ đồ.';return}const doc=parseDiagram(result.svg);if(doc.querySelector('parsererror')){state.textContent='Không đọc được SVG đã dựng.';return}const anchor=current?.model.title===result.model.title?rememberView():null;canvas.replaceChildren(doc.documentElement);current=result;openingDocument=false;validSettings=settings;validSource=code.value;state.textContent='Đã dựng sơ đồ.'; $('graph-count').title=result.layout.audit.crossings.length+' giao cắt · '+(result.layout.audit.segments-result.layout.routes.length)+' góc gấp';renderFrames();restoreView(anchor);window.dispatchEvent(new CustomEvent('crd:built',{detail:result}))}
function renderFrames(){
 const container=$('frames');container.replaceChildren();
 for(const n of current.model.nodes.filter(n=>n.kind==='organization'||n.kind==='branch')){
  const label=document.createElement('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=collapsed.has(n.id);checkbox.onchange=()=>{checkbox.checked?collapsed.add(n.id):collapsed.delete(n.id);build()};label.append(checkbox,document.createTextNode(' '+n.name));container.append(label)
 }
}
function switchTab(tab){document.body.dataset.tab=tab;$('show-editor').setAttribute('aria-selected',String(tab==='editor'));$('show-preview').setAttribute('aria-selected',String(tab==='preview'));if(tab==='preview'&&window.matchMedia('(max-width:760px)').matches)fit()}switchTab(CRD.sampleFiles&&matchMedia('(max-width:760px)').matches?'preview':'editor');$('show-editor').onclick=()=>switchTab('editor');$('show-preview').onclick=()=>switchTab('preview');
const expand=$('expand-map')
function toggleMap(){
 const expanded=document.body.classList.toggle('map-expanded')
 const text=expanded?'Thu gọn bản đồ':'Mở rộng bản đồ'
 expand.setAttribute('aria-pressed',String(expanded))
 expand.setAttribute('aria-label',text)
 expand.title=text
 expand.textContent=expanded?'×':'⛶'


 if(expanded)viewport.focus()
 else expand.focus()
 fit()
}
expand.onclick=toggleMap

window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!$('person-dialog').open&&document.body.classList.contains('map-expanded')&&!event.defaultPrevented)toggleMap()
})
let minScale=.05
let fitted
function atFit(){
 return fitted&&scale===fitted.scale&&x===fitted.x&&y===fitted.y
}
// The printable SVG includes routing margins. Fit the actual drawing in the editor.
function smallView(svg,w,h){
 const l=current?.layout
 if(!l||l.boxes.length>7||l.frames.length||!l.boxes.length||!w||!h)return
 const m=svg.querySelector('g[transform]').transform.baseVal.getItem(0).matrix
 const xs=[],ys=[]
 for(const b of l.boxes){xs.push(b.x,b.x+b.w);ys.push(b.y,b.y+b.h)}
 for(const r of l.routes)for(const [px,py] of r.points){xs.push(px-16,px+16);ys.push(py-16,py+16)}
 const left=Math.min(...xs),top=Math.min(...ys)
 const width=Math.max(...xs)-left,height=Math.max(...ys)-top
 const legend=svg.querySelector('[data-legend]'),key=legend?.getBBox()
 const titles=[...svg.querySelectorAll(':scope > text')]
 const titleWidth=Math.max(...titles.map(t=>t.getBBox().width),0)
 const header=titles.length*36+10
 const variants=[false,true].map(stack=>{
  const bw=Math.max(titleWidth,stack?Math.max(width,key?.width||0):width+(key?key.width+40:0))
  const bh=header+(stack?height+(key?key.height+32:0):Math.max(height,key?.height||0))
  return {stack,bw,bh,k:Math.min((w-32)/bw,(h-76)/bh,1.25)}
 })
 const {stack,bw,bh,k}=variants.sort((a,b)=>b.k-a.k)[0]
 if(k<=0)return
 const ox=left-(stack?(bw-width)/2:0),oy=top-header
 if(key){
  const dx=stack?ox+(bw-key.width)/2:left+width+40
  const dy=stack?top+height+32:top
  legend.setAttribute('transform','translate('+(dx-key.x)+' '+(dy-key.y)+')')
 }
 titles.forEach((t,i)=>{
  t.setAttribute('text-anchor','start')
  t.setAttribute('x',ox+m.e)
  t.setAttribute('y',oy+m.f+26+i*36)
 })
 svg.style.overflow='visible'
 return {scale:k,x:(w-bw*k)/2-(ox+m.e)*k,y:(h-52-bh*k)/2-(oy+m.f)*k}
}
function fit(){
 showRaw=true
 if(canvas.classList.contains('has-selection')){
  clearSelection()
  details.textContent='Chọn nhân vật hoặc đường nối để xem thông tin.'
 }
 const svg=canvas.querySelector('svg')
 if(!svg)return
 const vb=svg.viewBox.baseVal,w=viewport.clientWidth,h=viewport.clientHeight
 if(!vb.width||!vb.height||!w||!h)return
 const reserve=current?.layout.boxes.length>=16&&h>300?48:0
 const small=smallView(svg,w,h)
 scale=small?.scale??Math.min(w/vb.width,(h-reserve)/vb.height,1)
 minScale=Math.min(.05,scale||.05)
 x=small?.x??(w-vb.width*scale)/2
 y=small?.y??(h-reserve-vb.height*scale)/2
 fitted={x,y,scale}
 transform()
}
code.addEventListener('input',()=>{const busy=!!cancelJob;cancelJob?.();dirty=true;numbers();window.dispatchEvent(new CustomEvent('crd:changed',{detail:code.value}));clearTimeout(timer);if($('auto').checked){
 // Dispatch large embedded portraits before the browser lays out long source lines.
 if(code.value.length>1000000&&buildWorker){
  const token=timer=setTimeout(build,65)
  queueMicrotask(()=>{if(timer===token)build()})
 }else timer=setTimeout(build,buildWorker&&!busy?12:45)
}});code.addEventListener('scroll',()=>lines.scrollTop=code.scrollTop);
const routeSeeds=new Map()
let sampleJob=0,selectedExample=''
async function openSample(key,initial=false){
 const select=$('examples')
 const job=++sampleJob
 if(!initial&&!warnReplace()){select.value=selectedExample;return}
 const source=code.value,version=revision
 select.value=key
 if(examples[key]===null){
  state.textContent='Đang tải '+select.selectedOptions[0].textContent+'…'
  try{
   const seedPath=CRD.sampleRoutes?.[key]
   const seed=seedPath?fetch(seedPath).then(r=>r.ok?r.json():null).catch(()=>null):null
   const response=await fetch(CRD.sampleFiles[key])
   if(!response.ok)throw Error()
   const text=await response.text()
   if(!text.trim().startsWith('diagram '))throw Error()
   examples[key]=text
   if(seed)routeSeeds.set(key,await seed)
  }catch{
   if(job!==sampleJob||code.value!==source||version!==revision)return
   state.textContent='Không tải được mẫu. Hãy kiểm tra kết nối và chọn lại.'
   select.value=selectedExample
   return
  }
  if(job!==sampleJob||code.value!==source||version!==revision)return
 }
 window.dispatchEvent(new Event('crd:document'))
 selectedExample=key
 code.value=examples[key]
 dirty=!initial
 numbers()
 if(!initial||CRD.sampleFiles?.[key])window.dispatchEvent(new CustomEvent('crd:changed',{detail:code.value}))
 build()
}
$('examples').onchange=()=>openSample($('examples').value);$('open').onclick=()=>$('file').click();$('file').onchange=()=>openDiagram($('file').files[0])
async function openDiagram(file){if(!file||!warnReplace())return;clearTimeout(timer);revision++;try{const bytes=await file.arrayBuffer();const decoded=new TextDecoder('utf-8',{fatal:true}).decode(bytes);window.dispatchEvent(new Event('crd:document'));code.value=decoded;dirty=false;numbers();window.dispatchEvent(new CustomEvent('crd:changed',{detail:code.value}));build()}catch(e){state.textContent='Không mở được tệp. '+e.message}$('file').value=''};
$('save').onclick=()=>{CRDExport.download('so-do.crd',code.value,'text/plain;charset=utf-8');dirty=false;window.dispatchEvent(new Event('crd:saved'))};$('build').onclick=build;$('view').onchange=build;$('thorough').onchange=()=>build();$('undo').onclick=()=>{code.focus();document.execCommand('undo')};$('redo').onclick=()=>{code.focus();document.execCommand('redo')};$('fit').onclick=fit;$('reset').onclick=()=>{scale=1;x=y=0;transform()};$('zoomin').onclick=()=>zoomBy(1.2);$('zoomout').onclick=()=>zoomBy(1/1.2);
function exportable(){if(!current||validSource!==code.value){state.textContent='Hãy dựng mã hợp lệ hiện tại trước khi xuất.';return false}return true}
$('svg').onclick=()=>{if(exportable())CRDExport.download('so-do.svg',current.svg,'image/svg+xml;charset=utf-8')};for(const n of [1,2])$('png'+n).onclick=()=>{if(exportable())CRDExport.png(current.svg,n).catch(e=>state.textContent=e.message)};$('print').onclick=()=>{if(exportable())window.print()};
viewport.addEventListener('wheel',e=>{e.preventDefault();if(drag||!scale)return;const rect=viewport.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top,next=Math.max(minScale,Math.min(4,scale*Math.exp(-e.deltaY*.001)));x=px-(px-x)*next/scale;y=py-(py-y)*next/scale;scale=next;scheduleTransform()},{passive:false});
// File drops use the same decoder and unsaved-work check as Open.
const hasFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files')
document.addEventListener('dragover',e=>{
 if(!hasFiles(e))return
 e.preventDefault()
 e.dataTransfer.dropEffect='copy'
 viewport.parentElement.classList.add('drop-file')
})
document.addEventListener('dragleave',e=>{
 if(!e.relatedTarget)viewport.parentElement.classList.remove('drop-file')
})
document.addEventListener('drop',e=>{
 viewport.parentElement.classList.remove('drop-file')
 if(!hasFiles(e))return
 e.preventDefault()
 const files=e.dataTransfer.files
 if(files.length!==1||!files[0].name.toLowerCase().endsWith('.crd'))return notifyMove('Hãy thả một tệp .crd.')
 openDiagram(files[0])
})
let importedLayout=null,cloudDocument=false,localProject=false
window.addEventListener('crd:library-name',event=>{localProject=!!event.detail&&!cloudDocument})
window.addEventListener('crd:document',()=>{localProject=false})
function markLayoutChanged(){
 if(!cloudDocument&&!localProject)return
 dirty=true
 $('draft-state').textContent=cloudDocument?'Chưa lưu lên đám mây':'Có thay đổi chưa lưu'
}
window.addEventListener('crd:document',()=>{cloudDocument=false;importedLayout=null})
let autoDiagram,positions=new Map(),positionKey,drag,noticeTimer,pendingEdit
const positionHistory=[]
function notifyMove(text){
 const el=$('move-notice')
 el.textContent=text;el.hidden=false;clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>el.hidden=true,3000)
}
function positionControls(){
 $('undo-position').disabled=!positionHistory.length
 $('auto-position').disabled=!positions.size
 viewport.classList.toggle('movable',$('move-cards').getAttribute('aria-pressed')==='true')
}
// Reserved comment records keep the semantic blocks compatible with older readers.
const layoutRecord=/\n# @crd\.(position|route) ([^\r\n]*)/g
let hasLayoutRecords=false
window.addEventListener('crd:document',()=>{hasLayoutRecords=false;delete code.dataset.changedRow})
code.addEventListener('input',()=>delete code.dataset.changedRow)
function readLayout(source,result){
 const positions=[],routes=[]
 let found=false
 for(const [,type,json] of source.matchAll(layoutRecord)){
  found=true
  const item=JSON.parse(json)
  if(!Array.isArray(item)||typeof item[0]!=='string')throw Error('Invalid layout record')
  if(type==='route')routes.push(item)
  else if(Array.isArray(item[1])&&item[1].length===2&&item[1].every(n=>Number.isFinite(n)&&Math.abs(n)<1e7)){
   if(result.layout.all.has(item[0]))positions.push(item)
  }else throw Error('Invalid position')
 }
 const cleared=hasLayoutRecords&&!found&&!importedLayout
 hasLayoutRecords=found
 return found||cleared?{positions,routes}:null
}
function syncLayoutSource(){
 if(!current||code.value!==validSource)return
 const routes=window.CRDManual?.snapshot(current)||[]
 const base=validSource.replace(layoutRecord,'')
 const footer=[...Array.from(positions,item=>'\n# @crd.position '+JSON.stringify(item)),
  ...routes.map(item=>'\n# @crd.route '+JSON.stringify(item))].join('')
 const source=base+footer
 if(source===validSource)return
 const row=base.split('\n').length
 // Only update the generated tail on ordinary drags. Never compile or reroute here.
 const ast=current.ast
 if(validSource.startsWith(base)&&ast.lines.length>=row){
  ast.lines.length=row
  ast.comments=ast.comments.filter(c=>c.line<=row)
  for(const raw of footer.split('\n').slice(1)){
   const line=ast.lines.length+1
   ast.lines.push({line,raw,tokens:[]})
   ast.comments.push({line,column:1,raw,text:raw.slice(1)})
  }
  ast.source=source
 }else current.ast=CRD.language(source).ast
 autoDiagram.ast=current.ast
 if(validSource.startsWith(base))code.setRangeText(footer,base.length,validSource.length,'preserve')
 else code.value=source
 validSource=source
 hasLayoutRecords=!!footer
 dirty=true
 numbers()
 code.dataset.changedRow=String(row+1)
 code.scrollTop=code.scrollHeight
 window.dispatchEvent(new CustomEvent('crd:changed',{detail:source}))
}
function initializePositions(result,source){
 stopDrag();$('move-notice').hidden=true
 const edited=pendingEdit?.source===source
 const previous=edited||cloudDocument&&!importedLayout?positions:null
 pendingEdit=null
 autoDiagram=result;positionHistory.length=0;positions=new Map()
 let hash=2166136261
 for(let i=0;i<source.length;i++)hash=Math.imul(hash^source.charCodeAt(i),16777619)
 positionKey=['crd-layout-v1',hash,source.length,result.layout.view,$('thorough').checked,...[...collapsed].sort()].join(':')
 try{
  const imported=readLayout(source,result)??(importedLayout?.source===source?importedLayout:null)
  if(imported)window.CRDManual?.loadSnapshot(result.model.title,imported.routes)
  const saved=imported?JSON.stringify(imported.positions):cloudDocument?null:localStorage.getItem(positionKey)

  if(saved&&saved!=='[]'){
   const offsets=new Map(JSON.parse(saved))
   result=CRD.positionDiagram(result,offsets)
   positions=result.correctedOffsets||offsets
   if(!cloudDocument&&result.correctedOffsets)localStorage.setItem(positionKey,JSON.stringify([...positions]))
  }else if(!imported&&previous?.size){
   const valid=new Map([...previous].filter(([id])=>result.layout.all.has(id)))
   if(valid.size){
    result=CRD.positionDiagram(result,valid)
    positions=result.correctedOffsets||valid
    try{if(!cloudDocument)localStorage.setItem(positionKey,JSON.stringify([...positions]))}catch{}
   }
  }
 }catch{notifyMove('Không thể khôi phục vị trí. Đã dùng bố cục tự động.')}
 positionControls()
 return result
}
function setPositions(next,remember=true){
 if(!current||validSource!==code.value)return notifyMove('Dựng mã hiện tại trước khi di chuyển.')
 try{
  let result=CRD.positionDiagram(autoDiagram,next)
  result=window.CRDManual?.restore(result)??result
  const doc=parseDiagram(result.svg)
  if(doc.querySelector('parsererror'))throw Error('Không thể vẽ lại sơ đồ.')
  if(remember){
   positionHistory.push(positions)
   if(positionHistory.length>40)positionHistory.shift()
  }else positionHistory.pop()
  positions=result.correctedOffsets||next;current=result;$('move-notice').hidden=true
  canvas.replaceChildren(doc.documentElement)
  smallView(canvas.querySelector('svg'),viewport.clientWidth,viewport.clientHeight)
  positionControls();transform()
  $('graph-count').title=result.layout.audit.crossings.length+' giao cắt'
  renderDiagnostics(result,[...validSource.matchAll(/data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+/g)].map(m=>m[0]))
  window.dispatchEvent(new CustomEvent('crd:built',{detail:result}))
  try{
   syncLayoutSource()
   markLayoutChanged()
   if(cloudDocument)return true
   if(positions.size)localStorage.setItem(positionKey,JSON.stringify([...positions]))
   else localStorage.removeItem(positionKey)
  }catch{notifyMove('Bố cục chỉ được giữ trong phiên này.')}
  return true
 }catch(error){notifyMove(error.message);return false}
}
$('move-cards').onclick=()=>{
 const button=$('move-cards')
 button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'))
 positionControls()
}
$('undo-position').onclick=()=>{if(positionHistory.length)setPositions(positionHistory.at(-1),false)}
$('auto-position').onclick=()=>{if(setPositions(new Map()))fit()}
function stopDrag(){
 if(!drag)return
 drag.node.removeAttribute('transform')
 drag.node.classList.remove('moving')
 drag.preview?.remove()
 viewport.classList.remove('moving-card')
 drag=null
}
function startDrag(e,node){
 if(!node?.dataset.nodeId||!current||validSource!==code.value||!viewport.classList.contains('movable'))return
 const box=current.layout.all.get(node.dataset.nodeId)
 if(!box||box.kind==='organization'||box.kind==='branch')return
 drag={node,box,bounds:CRD.siblingBounds(current.layout,box.id),pointer:e.pointerId,left:e.clientX,top:e.clientY,dx:0,dy:0}
}
function moveCard(e){
 const d=drag
 if(!d||d.pointer!==e.pointerId)return false
 const dx=e.clientX-d.left,dy=e.clientY-d.top
 if(!d.preview){
  if(Math.hypot(dx,dy)<5)return true
  viewport.setPointerCapture(e.pointerId)
  viewport.classList.add('moving-card')
  d.node.classList.add('moving')
  const make=name=>document.createElementNS('http://www.w3.org/2000/svg',name)
  d.preview=make('g');d.preview.style.pointerEvents='none'
  d.node.parentNode.insertBefore(d.preview,d.node)
  const b=d.box
  for(const r of current.layout.routes){
   for(const [px,py] of [r.points[0],r.points.at(-1)]){
    if(px<b.x||px>b.x+b.w||py<b.y||py>b.y+b.h)continue
    const line=make('line')
    line.setAttribute('x1',px);line.setAttribute('y1',py)
    line.setAttribute('stroke',r.color);line.setAttribute('stroke-width',2.5)
    line.setAttribute('stroke-dasharray','6 4')
    d.preview.append(line)
   }
  }
 }
 const proposed=Math.max(16,d.box.x+Math.round(dx/scale/8)*8)
 const limited=Math.max(d.bounds.min,Math.min(d.bounds.max,proposed))
 d.clamped=limited!==proposed
 d.dx=limited-d.box.x
 const proposedY=Math.max(16,d.box.y+Math.round(dy/scale/8)*8)
 const limitedY=Math.max(d.bounds.top,Math.min(d.bounds.bottom,proposedY))
 d.levelClamped=limitedY!==proposedY
 d.dy=limitedY-d.box.y
 d.node.setAttribute('transform','translate('+d.dx+' '+d.dy+')')
 for(const line of d.preview.children){
  line.setAttribute('x2',Number(line.getAttribute('x1'))+d.dx)
  line.setAttribute('y2',Number(line.getAttribute('y1'))+d.dy)
 }
 return true
}
function dropCard(e){
 if(drag?.pointer!==e.pointerId)return
 const {box,dx,dy,preview,clamped,levelClamped}=drag
 stopDrag()
 if(!preview||e.type!=='pointerup')return
 const message=levelClamped?'Đã giữ đúng thứ bậc trên dưới.':'Đã giữ người lớn tuổi hơn ở bên trái.'
 if(!dx&&!dy){if(clamped||levelClamped)notifyMove(message);return}
 const next=new Map(positions),base=autoDiagram.layout.all.get(box.id)
 const offset=[box.x+dx-base.x,box.y+dy-base.y]
 if(offset.some(Boolean))next.set(box.id,offset)
 else next.delete(box.id)
 if(setPositions(next)&&(clamped||levelClamped))notifyMove(message)
}
viewport.addEventListener('dragstart',e=>e.preventDefault())
viewport.addEventListener('lostpointercapture',e=>{if(e.target===viewport&&drag?.pointer===e.pointerId)stopDrag()})
viewport.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&drag){contacts.delete(drag.pointer);beginGesture();stopDrag();e.preventDefault();e.stopPropagation()}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&positionHistory.length){e.preventDefault();$('undo-position').click()}
})

const contacts=new Map();

let editLocalRoute;
(()=>{
const linkButton=$('connect-cards'),port=$('link-port'),wire=$('link-wire'),dialog=$('link-dialog')
const kindSelect=$('link-kind'),fields=$('link-fields'),rules=CRD.relationRules
const names={M1:'Tình cảm',M2:'Gia đình',M4:'Xã hội',M5:'Sư môn và kết nghĩa',M6:'Tổ chức và quyền lực',M7:'Bản thể và năng lực',
 role:'Vai trò',sibling:'Anh chị em',member:'Thành viên',founder:'Sáng lập',leader:'Đứng đầu',former_member:'Cựu thành viên',undercover:'Nội gián',superior:'Cấp trên',master:'Chủ tớ',supervise:'Giám sát',protect:'Bảo vệ',control:'Điều khiển',
 state:'Trạng thái',visibility:'Mức hiển thị',origin:'Hình thức',affection:'Tình cảm',older:'Người lớn tuổi hơn',kind:'Loại anh chị em',heir:'Chân truyền',via:'Quan hệ giữa cha mẹ',evidence:'Căn cứ',
 active:'Đang duy trì',ended:'Đã chấm dứt',severed:'Đoạn tuyệt',married:'Đã kết hôn',separated:'Ly thân',divorced:'Ly hôn',cancelled:'Đã hủy',secret:'Bí mật',public:'Công khai',arranged:'Sắp đặt',voluntary:'Tự nguyện',mutual:'Hai chiều',one_sided:'Một chiều',unknown:'Chưa rõ',full:'Cùng cha mẹ',half:'Cùng cha hoặc mẹ',adoptive:'Anh chị em nuôi',yes:'Có',no:'Không'}
function relationName(k){
 const r=rules[k]
 return k==='role'||k==='sibling'?names[k]:CRD.appearance({kind:k,module:r.module,options:r.defaults}).label
}
const person=n=>['character','unknown'].includes(n.kind)
let linking,hoverCard,first,second,original
let restoreMove=false
// The palette and editor use the same rule table and SVG renderer as the map.
const picker=$('symbol-picker'),pickButton=$('pick-symbol'),quick=$('quick-symbols')
let preset=null,armed=null,paletteTarget='canvas',saving=false
// Display a temporary orthogonal wire while the worker checks the full map.
// The draft never enters the model, exported SVG or saved manual geometry.
let queued=null,jobNumber=0
function inputDiagram(){
 if(queued?.ast.source===code.value)return queued
 return validSource===code.value?current:null
}
function previewConnection(edge){
 const a=current.layout.all.get(first.id),b=current.layout.all.get(second.id)
 const layer=canvas.querySelector('svg > g[transform]')
 if(!a||!b||!layer||!edge)return
 const ax=a.x+a.w/2,ay=a.y+a.h/2,bx=b.x+b.w/2,by=b.y+b.h/2
 const dx=Math.sign(bx-ax),dy=Math.sign(by-ay)
 let points
 if(Math.abs(bx-ax)-(a.w+b.w)/2>=Math.abs(by-ay)-(a.h+b.h)/2){
  const x1=ax+dx*a.w/2,x2=bx-dx*b.w/2,mid=(x1+x2)/2
  points=ay===by?[[x1,ay],[x2,by]]:[[x1,ay],[mid,ay],[mid,by],[x2,by]]
 }else{
  const y1=ay+dy*a.h/2,y2=by-dy*b.h/2,mid=(y1+y2)/2
  points=ax===bx?[[ax,y1],[bx,y2]]:[[ax,y1],[ax,mid],[bx,mid],[bx,y2]]
 }
 const draft=document.createElementNS('http://www.w3.org/2000/svg','g')
 draft.classList.add('pending-wire')
 draft.setAttribute('aria-hidden','true')
 const hatch=canvas.querySelector('pattern')?.id
 draft.innerHTML=CRD.routeMarkup([{ids:[edge.id],points}],[edge],hatch)[0]
 draft.firstElementChild.removeAttribute('tabindex')
 draft.firstElementChild.removeAttribute('data-edge-id')
 draft.firstElementChild.removeAttribute('data-edge-ids')
 layer.append(draft)
 return draft
}
function clearDrafts(){
 queued=null
 canvas.querySelectorAll('.pending-wire').forEach(el=>el.remove())
}
code.addEventListener('input',()=>{
 if(queued&&queued.ast.source!==code.value)clearDrafts()
})

const catalog=[]
for(const [kind,rule] of Object.entries(rules)){
 for(const role of kind==='role'?CRD.roleOrder:[null]){
  const label=role?names[role]:relationName(kind)
  const options={...rule.defaults,...(role?{roles:[role]}:{})}
  catalog.push({kind,role,label,module:rule.module,options})
 }
}
function symbolSvg(kind,options,width=126){
 const id='sample',edge={id,kind,module:rules[kind].module,from:['a'],to:['b'],options}
 const markup=CRD.routeMarkup([{ids:[id],points:[[6,22],[width-6,22]]}],[edge],'sample-hatch')[0]
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 '+width+' 44')
 svg.setAttribute('aria-hidden','true')
 svg.innerHTML=markup
 const group=svg.querySelector('g')
 group.removeAttribute('tabindex');group.removeAttribute('role')
 return svg
}
function resetArm(){
 armed?.classList.remove('link-target');armed=null
}
function setPreset(item){
 preset=item;resetArm()
 pickButton.replaceChildren()
 if(item)pickButton.append(symbolSvg(item.kind,item.options,104))
 pickButton.append(item?'▾':'⌄')
 pickButton.title=item?item.label+' · Đổi ký hiệu':'Chọn ký hiệu để nối nhanh'
 pickButton.setAttribute('aria-label',pickButton.title)
 linkButton.textContent=item?item.label:'Nối thẻ'
 linkButton.title=item?'Đang nối nhanh · Bấm để dừng':'Kéo nối hoặc chọn lần lượt hai thẻ'
 if(!viewport.classList.contains('link-mode'))linkMode(true)
 if(item)notifyMove(item.label+' · Chọn lần lượt hai thẻ hoặc kéo để nối. Esc để dừng.')
}
function chooseSymbol(item){
 picker.hidePopover()
 if(paletteTarget==='dialog'){
  if(kindSelect.value!==item.kind){kindSelect.value=item.kind;renderFields()}
  if(item.role){
   const box=fields.querySelector('input[value="'+item.role+'"]')
   if(box){box.checked=true;previewLink()}
  }
  resetDelete()
 }else setPreset(item)
}
const normalise=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
function drawChoices(){
 const term=normalise($('symbol-query').value.trim())
 const sections=new Map()
 quick.replaceChildren()
 for(const item of catalog){
  const {kind,role,label,module,options}=item
  if(paletteTarget==='dialog'){
   if(!Array.from(kindSelect.options).some(o=>o.value===kind))continue
   if(role&&!['control','supervise','protect'].includes(role)&&(!person(first)||person(second)!==['master','superior'].includes(role)))continue
  }
  if(term&&!normalise([label,kind,role,names[module]].join(' ')).includes(term))continue
  if(!sections.has(module)){
   const heading=document.createElement('strong'),grid=document.createElement('div')
   heading.textContent=names[module];heading.style.color=CRD.colors[module]
   grid.className='symbol-grid';quick.append(heading,grid);sections.set(module,grid)
  }
  const button=document.createElement('button')
  button.type='button';button.dataset.kind=kind
  if(role)button.dataset.role=role
  button.setAttribute('aria-pressed',String(paletteTarget==='dialog'?kindSelect.value===kind&&(!role||!!fields.querySelector('input[value="'+role+'"]:checked')):item===preset))
  button.append(symbolSvg(kind,options),label)
  button.onclick=()=>chooseSymbol(item)
  sections.get(module).append(button)
 }
 if(!sections.size)quick.textContent='Không tìm thấy ký hiệu phù hợp.'
 quick.scrollTop=0
}
function openPalette(target,button){
 paletteTarget=target
 if(picker.matches(':popover-open')){picker.hidePopover();return}
 // A modal editor makes outside controls inert.
 ;(target==='dialog'?dialog:document.body).append(picker)
 $('symbol-query').value=''
 $('ask-symbol').hidden=target==='dialog'
 drawChoices()
 picker.showPopover()
 const b=button.getBoundingClientRect()
 picker.style.left=Math.max(8,Math.min(innerWidth-picker.offsetWidth-8,b.left-24))+'px'
 picker.style.top=Math.max(8,Math.min(innerHeight-picker.offsetHeight-8,b.bottom+6))+'px'
 if(matchMedia('(pointer:fine)').matches)$('symbol-query').focus({preventScroll:true})
}
pickButton.onclick=()=>openPalette('canvas',pickButton)
$('link-sample').onclick=()=>openPalette('dialog',$('link-sample'))
$('symbol-query').oninput=drawChoices
$('symbol-query').onkeydown=e=>{
 if(e.key==='Enter'){e.preventDefault();quick.querySelector('button')?.click()}
}
$('ask-symbol').onclick=()=>chooseSymbol(null)
$('close-symbols').onclick=()=>picker.hidePopover()
function previewSymbol(k){
 const r=rules[k],options={...r.defaults}
 for(const key of Object.keys(r.fields)){
  const value=$(fieldId(key))?.value
  if(value)options[key]=value
 }
 if(k==='role')options.roles=Array.from(fields.querySelectorAll('input:checked'),n=>n.value)
 const button=$('link-sample')
 button.replaceChildren()
 if(k!=='role'||options.roles.length)button.append(symbolSvg(k,options,Math.max(170,(options.roles?.length||1)*48+60)))
 button.append('Chọn ký hiệu')
}

function linkMode(on){
 resetArm()
 if(on){
  if($('route-mode').getAttribute('aria-pressed')==='true')$('route-mode').click()
  restoreMove=$('move-cards').getAttribute('aria-pressed')==='true'
  $('move-cards').setAttribute('aria-pressed','false')
 }else if(viewport.classList.contains('link-mode')){
  $('move-cards').setAttribute('aria-pressed',String(restoreMove))
 }
 positionControls()
 linkButton.setAttribute('aria-pressed',String(on))
 viewport.classList.toggle('link-mode',on);scheduleLandmarks()
 if(on){port.hidden=true;notifyMove('Kéo từ thẻ nguồn sang thẻ đích để tạo quan hệ.')}
 else {
  $('move-notice').hidden=true
  preset=null;linkButton.textContent='Nối thẻ';pickButton.textContent='⌄'
  pickButton.title='Chọn ký hiệu để nối nhanh';pickButton.setAttribute('aria-label',pickButton.title)
  linkButton.title='Kéo nối hoặc chọn lần lượt hai thẻ'
 }
}
$('route-mode').addEventListener('click',()=>{if(viewport.classList.contains('link-mode'))linkMode(false);scheduleLandmarks()})
linkButton.onclick=()=>linkMode(!viewport.classList.contains('link-mode'))
$('move-cards').addEventListener('click',()=>{
 if(viewport.classList.contains('link-mode')){
  linkMode(false);$('move-cards').setAttribute('aria-pressed','true');positionControls()
 }
})
function stopLink(){
 if(!linking)return
 const {source,target,id}=linking
 linking=null;wire.setAttribute('hidden','')
 source.classList.remove('link-target');target?.classList.remove('link-target')
 if(viewport.hasPointerCapture(id))viewport.releasePointerCapture(id)
}
function beginLink(e,source){
 if(!source||e.button!==0||contacts.size||linking||saving&&!preset)return
 e.preventDefault();e.stopImmediatePropagation();port.hidden=true;$('move-notice').hidden=true
 if(!current||!inputDiagram())return notifyMove('Dựng lại mã hiện tại trước khi nối thẻ.')
 linking={source,id:e.pointerId,x:e.clientX,y:e.clientY}
 viewport.setPointerCapture(e.pointerId)
 source.classList.add('link-target')
 trackLink(e)
}
function trackLink(e){
 const {source,target}=linking,b=source.getBoundingClientRect(),px=e.clientX,py=e.clientY
 const next=document.elementFromPoint(px,py)?.closest('#canvas [data-node-id]')
 if(target!==next){
  if(target!==source)target?.classList.remove('link-target')
  next?.classList.add('link-target');linking.target=next
 }
 const cx=b.left+b.width/2,cy=b.top+b.height/2
 const t=1/Math.max(1,Math.abs(px-cx)*2/b.width,Math.abs(py-cy)*2/b.height)
 const x1=cx+(px-cx)*t,y1=cy+(py-cy)*t
 const horizontal=Math.abs(px-cx)>Math.abs(py-cy)
 const color=preset?CRD.appearance(preset).color:'#087962'
 wire.firstElementChild.setAttribute('stroke',color)
 wire.lastElementChild.setAttribute('fill',color)
 wire.firstElementChild.setAttribute('d','M'+x1+' '+y1+(horizontal?'H'+((x1+px)/2)+'V'+py+'H'+px:'V'+((y1+py)/2)+'H'+px+'V'+py))
 wire.lastElementChild.setAttribute('cx',px);wire.lastElementChild.setAttribute('cy',py)
 wire.removeAttribute('hidden')
}
port.onpointerdown=e=>beginLink(e,hoverCard)
viewport.addEventListener('pointerdown',e=>{
 port.hidden=true
 if(linking){e.stopImmediatePropagation();return}
 if(viewport.classList.contains('link-mode'))beginLink(e,e.target.closest('[data-node-id]'))
},true)
document.addEventListener('pointermove',e=>{
 if(linking){
  if(e.pointerId===linking.id)trackLink(e)
  e.stopImmediatePropagation();return
 }
 if(e.target===port)return
 hoverCard=e.target.closest('#canvas [data-node-id]')
 port.hidden=true
 if(!hoverCard||e.buttons||e.pointerType==='touch'||viewport.classList.contains('link-mode')||$('route-mode').getAttribute('aria-pressed')==='true'||dialog.open)return
 const b=hoverCard.getBoundingClientRect()
 const side=b.right+22<viewport.getBoundingClientRect().right?1:-1
 port.style.left=((side===1?b.right:b.left)+side*(b.width<42?9:0))+'px';port.style.top=(b.top+b.height/2)+'px';port.hidden=false
},true)
for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,e=>{
 if(!linking||linking.id!==e.pointerId)return
 e.stopImmediatePropagation()
 if(type==='pointerup')trackLink(e)
 const {source,target,x,y}=linking
 stopLink()
 if(type==='pointerup'&&target===source&&Math.hypot(x-e.clientX,y-e.clientY)<7&&viewport.classList.contains('link-mode')){
  if(armed&&armed!==source){
   const start=armed;resetArm();openLink(start.dataset.nodeId,source.dataset.nodeId)
  }else if(armed){resetArm();$('move-notice').hidden=true}
  else{
   armed=source;source.classList.add('link-target')
   notifyMove('Đã chọn '+(current.plan.nodes.get(source.dataset.nodeId)?.name||source.dataset.nodeId)+' · Chọn thẻ đích.')
  }
  return
 }
 resetArm()
 if(type==='pointerup'&&target&&source!==target&&source.isConnected){
  openLink(source.dataset.nodeId,target.dataset.nodeId)
 }
},true)
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||$('person-dialog').open)return
 if(picker.matches(':popover-open')){e.stopImmediatePropagation();e.preventDefault();picker.hidePopover();return}
 if(dialog.open){e.stopImmediatePropagation();dialog.close();e.preventDefault()}
 else if(linking||viewport.classList.contains('link-mode')){
  e.stopImmediatePropagation();e.preventDefault();stopLink();linkMode(false)
 }
},true)
window.addEventListener('blur',stopLink)
window.addEventListener('crd:built',()=>{port.hidden=true;stopLink();resetArm()})
window.addEventListener('wheel',()=>port.hidden=true,true)
function openLink(a,b){
 configureEditor(null)
 original=code.value
 first=current.model.nodes.find(n=>n.id===a);second=current.model.nodes.find(n=>n.id===b)
 if(!first||!second)return
 fillKinds(preset?.kind||'friend')
 if(preset&&kindSelect.value===preset.kind){
  if(preset.role){
   const box=fields.querySelector('input[value="'+preset.role+'"]')
   if(box)box.checked=true
   else{dialog.showModal();$('link-error').textContent='Vai trò không phù hợp với cặp thẻ này.';return}
  }
  if(!['child','birth','split','merge','reversible'].includes(rules[preset.kind].form)&&preset.kind!=='sibling'){
   const commit=()=>{
    writeRelation(false,true)
    if(!dialog.open&&$('link-error').textContent)dialog.showModal()
   }
   if(original.length<180000){commit();return}
   // Allow a paint before validating a portrait-heavy document.
   const start=first,end=second,brush=preset,source=original
   const draft=previewConnection({...brush,id:'preview',from:[a],to:[b]})
   requestAnimationFrame(()=>setTimeout(()=>{
    draft?.remove()
    if(first===start&&second===end&&preset===brush&&original===source&&!dialog.open&&!editing)commit()
   },0))
   return
  }
 }
 dialog.showModal()
 if(preset&&kindSelect.value!==preset.kind)$('link-error').textContent='Ký hiệu đã chọn không áp dụng được. Hãy chọn loại khác.'
}
function fillKinds(preferred){
 $('link-from').textContent=first.name||first.id;$('link-to').textContent=second.name||second.id
 kindSelect.replaceChildren()
 const groups={},gap=[first,second].some(n=>n.kind==='gap')
 for(const [k,r] of Object.entries(rules)){
  if(gap?!['bridge','sibling'].includes(k):k==='bridge')continue
  if(gap&&k==='sibling'&&![first,second].some(person))continue
  if(!gap&&(!person(first)||!person(second))&&!['role','ally','enemy','hostile','rival','benefactor','collaboration'].includes(k))continue
  if(!groups[r.module]){
   const group=document.createElement('optgroup');group.label=r.module+' · '+names[r.module]
   groups[r.module]=group;kindSelect.append(group)
  }
  groups[r.module].append(new Option(relationName(k)+' · '+k,k))
 }
 kindSelect.value=preferred
 if(!kindSelect.value)kindSelect.value=gap?'bridge':'role'
 renderFields()
}
const fieldId=key=>key==='kind'?'link-sibling-kind':'link-'+key
function field(key,title,control){
 const label=document.createElement('label')
 control.id=fieldId(key);label.append(title,control);fields.append(label)
 return control
}
function choices(key,title,items,blank){
 const select=field(key,title,document.createElement('select'))
 if(blank)select.add(new Option(blank,''))
 for(const [value,text] of items)select.add(new Option(text,value))
 return select
}
function renderFields(){
 fields.replaceChildren()
 const k=kindSelect.value,r=rules[k],form=r.form
 $('link-swap').hidden=['pair','birth'].includes(form)
 if(form==='role'){
  const group=document.createElement('fieldset')
  group.innerHTML='<legend>Vai trò · chọn một hoặc nhiều</legend>'
  for(const role of CRD.roleOrder){
   if(!['control','supervise','protect'].includes(role)&&(!person(first)||person(second)!==['master','superior'].includes(role)))continue
   const label=document.createElement('label'),input=document.createElement('input')
   input.type='checkbox';input.value=role;label.append(input,names[role]);group.append(label)
  }
  fields.append(group)
 }
 if(['birth','child','split','merge','reversible'].includes(form)){
  const people=current.model.nodes.filter(n=>person(n)&&n!==first&&n!==second).map(n=>[n.id,(n.name||n.id)+' · '+n.id])
  const extra=choices('extra',form==='child'?'Cha hoặc mẹ thứ hai':form==='merge'?'Nguồn hợp thể khác':'Nhân vật bổ sung',people,form==='child'?'Chưa chọn':null)
  extra.multiple=form!=='child'
 }
 for(const [key,spec] of Object.entries(r.fields)){
  if(key==='older'){choices(key,names[key],[first,second].map(n=>[n.id,n.name||n.id]),'Theo tuổi nếu đã biết');continue}
  if(key==='kind'&&k==='sibling'&&[first,second].some(n=>n.kind==='gap')){
   choices(key,names[key],[['unknown',names.unknown]]);continue
  }
  if(key==='via'){choices(key,names[key],[],'Tự xác định');continue}
  if(spec.values)choices(key,names[key],spec.values.map(v=>[v,names[v]||v]),r.defaults[key]?null:'Mặc định')
  else field(key,names[key],document.createElement('input'))
 }
 previewLink()
}
function previewLink(){
 const k=kindSelect.value,r=rules[k],a=first.id,b=second.id
 const extra=Array.from($('link-extra')?.selectedOptions||[],o=>o.value).filter(Boolean)
 const via=$('link-via')
 if(via){
  const selected=via.value;via.length=1
  for(const edge of current.model.edges){
   if(!(edge.kind==='coparent'||(rules[edge.kind]?.module==='M1'&&rules[edge.kind].form==='pair')))continue
   const pair=[...edge.from,...edge.to]
   if(pair.includes(a)&&pair.includes(extra[0]))via.add(new Option(relationName(edge.kind),edge.kind))
  }
  via.value=selected;if(via.selectedIndex<0)via.selectedIndex=0;via.disabled=via.length===1
 }
 const list=ids=>'('+ids.join(', ')+')'
 let args=a+' -> '+b
 switch(r.form){
  case 'pair':args=a+' '+b;break
  case 'birth':args=list([...new Set([a,b,...extra])]);break
  case 'merge':args=list([a,...extra])+' -> '+b;break
  case 'child':if(extra.length)args=list([a,...extra])+' -> '+b;break
  case 'split':case 'reversible':args=a+(r.form==='split'?' -> ':' <-> ')+list([b,...extra]);break
  case 'role':args+=' '+Array.from(fields.querySelectorAll(':checked')).filter(n=>n.type==='checkbox').map(n=>n.value).join(',');break
 }
 for(const [key,spec] of Object.entries(r.fields)){
  const value=$(fieldId(key)).value.trim()
  if(value&&value!==r.defaults[key])args+=' '+key+'='+(spec.type==='string'?JSON.stringify(value):value)
 }
 $('link-error').textContent=''
 previewSymbol(k)
 return $('link-code').textContent=k+' '+args
}
kindSelect.onchange=renderFields
fields.oninput=previewLink
$('link-swap').onclick=()=>{
 resetDelete()
 const savedState=$('link-state').value
 const old=Array.from(fields.querySelectorAll('input:checked'),n=>n.value)
 ;[first,second]=[second,first]
 if(kindSelect.value==='role'){
  renderFields()
  $('link-state').value=savedState
  for(const n of fields.querySelectorAll('input'))n.checked=old.includes(n.value)
 }
 $('link-from').textContent=first.name||first.id;$('link-to').textContent=second.name||second.id
 previewLink()
}
$('link-cancel').onclick=()=>dialog.close()

let editing=null,parsed
const listBox=$('link-list'),remove=$('link-delete')
function resetDelete(){
 remove.textContent='Xóa quan hệ'
 remove.dataset.confirm='no'
 $('link-confirm').hidden=true
}
function configureEditor(entry){
 editing=entry
 resetDelete()
 remove.hidden=!entry
 $('link-title').textContent=entry?'Chỉnh sửa quan hệ':'Tạo quan hệ'
 $('link-add').textContent=entry?'Lưu thay đổi':'Thêm quan hệ'
 dialog.classList.toggle('editing',!!entry)
 if(!entry){listBox.replaceChildren();return}
 for(const button of listBox.children)button.setAttribute('aria-pressed',String(+button.dataset.line===entry.line))
 const {kind,from,to,options}=entry
 const get=id=>current.model.nodes.find(n=>n.id===id)
 first=get(from[0]);second=get(to[0]||from[1]||from[0])
 fillKinds(kind)
 const extra=$('link-extra')
 if(extra){
  const ids=[...from,...to].filter(id=>id!==first.id&&id!==second.id)
  for(const option of extra.options)option.selected=ids.includes(option.value)
  if(!ids.length&&!extra.multiple)extra.value=''
 }
 for(const box of fields.querySelectorAll('input[type=checkbox]'))box.checked=options.roles?.includes(box.value)
 for(const key of Object.keys(rules[kind].fields)){
  if(options[key]!=null&&key!=='via')$(fieldId(key)).value=options[key]
 }
 previewLink()
 if(options.via){$('link-via').value=options.via;previewLink()}
}
editLocalRoute=openRoute
function openRoute(route){
 if(code.value!==validSource)return notifyMove('Hãy dựng lại sơ đồ trước khi sửa quan hệ.')
 original=code.value
 parsed=current
 const ids=new Set((route.dataset.edgeIds||route.dataset.edgeId).split(/\s+/))
 const lines=new Set(current.model.edges.filter(edge=>ids.has(edge.id)).flatMap(edge=>edge.lines))
 const entries=parsed.ast.statements.filter(s=>s.record==='edge'&&lines.has(s.line))
 if(!entries.length)return
 listBox.replaceChildren()
 const sourceRows=original.split('\n')
 for(const entry of entries){
  const button=document.createElement('button')
  button.type='button';button.dataset.line=entry.line
  const title=entry.options.roles?.map(role=>names[role]).join(' + ')||relationName(entry.kind)
  const label=document.createElement('strong'),detail=document.createElement('small')
  label.textContent=title+' · dòng '+entry.line
  detail.textContent=sourceRows[entry.line-1].slice(entry.column-1,entry.endColumn-1)
  button.append(label,detail)
  if(route.dataset.familyHint&&entry===entries[0]){const hint=document.createElement('span');hint.textContent=route.dataset.familyHint;button.append(hint)}
  button.onclick=()=>{if(editing!==entry)configureEditor(entry)}
  listBox.append(button)
 }
 configureEditor(entries[0])
 dialog.show()
 dialog.scrollTop=0
}
canvas.addEventListener('click',event=>{
 const route=event.target.closest('[data-edge-id]')
 if(route&&current&&!dialog.matches(':modal'))openRoute(route)
})
document.addEventListener('pointerdown',e=>{
 if(dialog.open&&editing&&!dialog.contains(e.target))dialog.close()
},true)
remove.onclick=()=>{
 if(remove.dataset.confirm==='yes'){writeRelation(true);return}
 remove.dataset.confirm='yes'
 remove.textContent='Xác nhận xóa'
 $('link-confirm').hidden=false
 $('link-confirm').textContent='Xóa dòng '+editing.line+'? '+original.split('\n')[editing.line-1].trim()
}
$('link-form').addEventListener('input',resetDelete)
$('link-form').onsubmit=e=>{e.preventDefault();writeRelation(false)}
function writeRelation(deleting,fast=false){
 const line=previewLink(),error=$('link-error')
 if(original!==code.value||!inputDiagram()){error.textContent='Mã đã thay đổi. Hãy đóng và nối lại.';return}
 if(!deleting){
  if(['merge','reversible'].includes(kindSelect.value)&&!$('link-extra').selectedOptions.length){
   error.textContent='Chọn thêm ít nhất một nhân vật.';return
  }
  if(kindSelect.value==='role'&&!fields.querySelector('input:checked')){error.textContent='Chọn ít nhất một vai trò.';return}
 }
 const before=editing?parsed:inputDiagram()
 const target=CRD.insertion(before.ast,'relationships')
 const row=editing?.line||target.row
 const rows=original.split('\n'),start=rows.slice(0,row-1).join('\n').length+1
 let offset=start,end=start,insert=target.prefix+line+'\n'
 if(editing){
  offset+=editing.column-1
  end+=editing.endColumn-1
  insert=deleting?'':line
  if(deleting&&!rows[row-1].slice(editing.endColumn-1).trim()){
   offset=start;end=start+rows[row-1].length+1
  }
 }
 const candidate=original.slice(0,offset)+insert+original.slice(end)
 if(original===candidate){dialog.close();return}
 const result=CRD.language(candidate)
 const countDuplicates=doc=>doc.diagnostics.filter(d=>d.code==='W01').length
 const issue=result.diagnostics.find(d=>d.severity==='error')
 if(issue){error.textContent=issue.message;return}
 if(!deleting&&countDuplicates(result)>countDuplicates(before)){
  error.textContent='Quan hệ hoặc vai trò này đã được khai báo.';return
 }
 if(dialog.open)dialog.close()
 if(!fast)linkMode(false)
 const job=++jobNumber
 saving=true
 queued=result
 if(!deleting)previewConnection(result.model.edges.find(edge=>edge.lines.includes(row)))
 const work=applySourceChange(offset,end,insert,row)
 if(fast)viewport.focus({preventScroll:true})
 work.finally(()=>{
  if(jobNumber===job){saving=false;clearDrafts()}
 }).then(()=>{
  if(validSource!==candidate||!current)return
  const updated=deleting?[]:current.model.edges.filter(edge=>edge.lines.includes(row))
  if(updated.length)showObject(null,updated)
  else details.textContent='Chọn nhân vật hoặc đường nối để xem thông tin.'
 })
 notifyMove(deleting?'Đã xóa quan hệ.':editing?'Đã cập nhật quan hệ.':'Đã thêm '+relationName(kindSelect.value).toLowerCase()+' vào mã CRD.')
}

})();

const sectionNav=$('section-nav'),convert=$('convert-blocks')
window.addEventListener('crd:built',({detail})=>{
 const structured=!!detail.ast?.blocks.characters
 sectionNav.hidden=!structured
 convert.hidden=structured
})
sectionNav.onclick=event=>{
 const section=event.target.dataset.section
 if(!section)return
 const {ast}=code.value===validSource?current:CRD.language(code.value)
 const block=ast.blocks[section]
 if(!block)return
 const offset=ast.lines.slice(0,block.line-1).reduce((n,l)=>n+l.raw.length+1,0)+block.column-1
 code.focus({preventScroll:true})
 code.setSelectionRange(offset,offset+section.length)
 code.scrollLeft=0
 code.scrollTop=(block.line-1)*parseFloat(getComputedStyle(code).lineHeight)
}
convert.onclick=()=>{
 try{
  const source=CRD.toBlocks(code.value)
  if(source!==code.value)applySourceChange(0,code.value.length,source,1)
 }catch(error){state.textContent=error.message}
}
function applySourceChange(offset,end,insert,row){
 const original=code.value
 code.focus({preventScroll:true});code.setSelectionRange(offset,end)
 if(document.activeElement===code)document.execCommand(insert?'insertText':'delete',false,insert)
 if(code.value===original){
  code.setRangeText(insert,offset,end,'end');code.dispatchEvent(new Event('input',{bubbles:true}))
 }
 code.scrollTop=Math.max(0,(row-4)*parseFloat(getComputedStyle(code).lineHeight))
 code.dataset.changedRow=String(row)
 const source=code.value
 pendingEdit={source}
 return build().then(()=>{
  if(validSource===source&&code.value===source&&hasLayoutRecords){
   syncLayoutSource()
   code.dataset.changedRow=String(row)
  }
 })
}
const personDialog=$('person-dialog')
const personKind=$('person-kind')
const personKinds={character:'nhân vật',unknown:'người chưa rõ danh tính',gap:'thế hệ chưa rõ',organization:'tổ chức',branch:'chi nhánh'}
const frameKind=kind=>kind==='organization'||kind==='branch'
let personStart,personDoc,personEntry,personPortrait,automaticId,photoRevision=0
function displayPortrait(data){
 personPortrait=data
 const preview=$('person-preview')
 preview.hidden=$('person-clear').hidden=!data
 if(data)preview.src=data
 else preview.removeAttribute('src')
}
function renderPersonKind(){
 const kind=personKind.value,label=personKinds[kind],named=kind==='character'||frameKind(kind)
 $('person-heading').textContent=(personEntry?'Chỉnh sửa ':'Thêm ')+label
 $('person-save').textContent=personEntry?'Lưu thay đổi':'Thêm '+label
 $('person-name-label').textContent='Tên '+label
 $('person-name').placeholder=kind==='character'?'Ví dụ, La Tiểu Hắc':''
 $('person-name').required=named
 $('person-name-field').hidden=!named
 $('person-photo').hidden=kind!=='character'
 $('person-age-field').hidden=kind!=='character'
 $('person-title-field').hidden=kind!=='character'
 $('person-gender-field').hidden=kind!=='unknown'
 $('person-parent-field').hidden=kind!=='branch'
 const parent=$('person-parent')
 parent.required=kind==='branch'
 if(kind!=='branch')return
 const nodes=personDoc.model.nodes
 const byId=new Map(nodes.map(node=>[node.id,node]))
 const selected=parent.value||personEntry?.parent||''
 parent.replaceChildren(new Option('Chọn khung cha',''))
 for(const node of nodes.filter(node=>frameKind(node.kind))){
  let ancestor=node
  while(ancestor&&ancestor.id!==personEntry?.id)ancestor=byId.get(ancestor.parent)
  if(!ancestor)parent.add(new Option(node.name+' ('+node.id+')',node.id))
 }
 parent.value=selected
 if(parent.selectedIndex<0)parent.value=''
 if(parent.options.length===1)$('person-error').textContent='Thêm tổ chức trước khi thêm chi nhánh.'
}
function openPerson(node,kind='character'){
 const doc=CRD.language(code.value)
 if(doc.diagnostics.some(d=>d.severity==='error')||node&&validSource!==code.value)return notifyMove('Hãy sửa lỗi và dựng lại mã trước khi chỉnh thẻ.')
 personStart=code.value
 personDoc=doc
 personEntry=node?doc.ast.statements.find(s=>s.record==='node'&&s.id===node.id):null
 automaticId=!node
 $('person-form').reset()
 personKind.value=personEntry?.kind||kind
 $('person-kind-field').hidden=!!node
 $('person-delete').hidden=!node
 $('person-name').value=personEntry?.name||''
 $('person-id').value=personEntry?.id||''
 $('person-id').readOnly=!!node
 $('person-title').value=personEntry?.options.title||''
 $('person-age').value=personEntry?.options.age??''
 $('person-gender').value=personEntry?.options.gender||''
 $('person-parent').replaceChildren()
 $('person-error').textContent=''
 renderPersonKind()
 displayPortrait(personEntry?.options.portrait)
 personDialog.showModal()
}
$('add-person').onclick=()=>openPerson(null)
$('add-organization').onclick=()=>openPerson(null,'organization')
personKind.onchange=()=>{
 $('person-error').textContent=''
 renderPersonKind()
}
$('person-name').oninput=e=>{
 if(!automaticId)return
 let base=e.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')
 if(!base&&e.target.value.trim())base=personKind.value
 if(/^\d/.test(base))base='n_'+base
 const ids=new Set(personDoc.model.nodes.map(n=>n.id))
 let id=base,n=2
 while(ids.has(id))id=base+'_'+n++
 $('person-id').value=id
}
$('person-id').oninput=()=>automaticId=false
$('person-cancel').onclick=()=>personDialog.close()
personDialog.onclose=()=>{photoRevision++;$('person-save').disabled=false}
$('person-clear').onclick=()=>{photoRevision++;displayPortrait(null);$('person-file').value='';$('person-save').disabled=false}
$('person-file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 const token=++photoRevision
 $('person-save').disabled=true
 $('person-error').textContent=''
 try{
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error()
  const picture=await createImageBitmap(file)
  if(token!==photoRevision){picture.close();return}
  const thumb=document.createElement('canvas'),size=Math.min(256,picture.width,picture.height)
  thumb.width=thumb.height=size
  const sourceSize=Math.min(picture.width,picture.height)
  thumb.getContext('2d').drawImage(picture,(picture.width-sourceSize)/2,(picture.height-sourceSize)/2,sourceSize,sourceSize,0,0,size,size)
  picture.close();displayPortrait(thumb.toDataURL('image/webp',.9))
 }catch{if(token===photoRevision)$('person-error').textContent='Chọn ảnh PNG, JPEG hoặc WebP hợp lệ.'}
 finally{if(token===photoRevision)$('person-save').disabled=false}
}
$('person-form').onsubmit=async e=>{
 e.preventDefault()
 const error=$('person-error'),id=$('person-id').value.trim(),name=$('person-name').value.trim(),kind=personKind.value
 if(($('person-name').required&&!name)||!/^[A-Za-z_][A-Za-z0-9_]*$/.test(id)){error.textContent='Nhập mã gồm chữ cái không dấu, chữ số hoặc dấu gạch dưới. Mã không bắt đầu bằng số.';return}
 if(personStart!==code.value){error.textContent='Mã đã thay đổi. Hãy mở lại bảng.';return}
 const options={...personEntry?.options}
 if(kind==='character')Object.assign(options,{title:$('person-title').value.trim(),age:$('person-age').value,portrait:personPortrait})
 if(kind==='unknown')options.gender=$('person-gender').value.trim()
 let line=kind+' '+id
 if($('person-name').required)line+=' '+JSON.stringify(name)
 if(kind==='branch')line+=' in '+$('person-parent').value
 for(const [key,value] of Object.entries(options))if(value!==undefined&&value!==''&&value!==null)line+=' '+key+'='+(key==='age'?Number(value):JSON.stringify(value))
 const point=personEntry?null:CRD.insertion(personDoc.ast,frameKind(kind)?'organizations':'characters')
 const row=personEntry?.line||point.row
 const start=personStart.split('\n',row-1).join('\n').length+1
 const offset=start+(personEntry?personEntry.column-1:0),end=start+(personEntry?personEntry.endColumn-1:0)
 if(point)line=point.prefix+line+'\n'
 const candidate=personStart.slice(0,offset)+line+personStart.slice(end)
 const issue=CRD.language(candidate).diagnostics.find(d=>d.severity==='error')
 if(issue){error.textContent=issue.message;return}
 personDialog.close()
 if(candidate!==personStart)await applySourceChange(offset,end,line,row)
 if(validSource===candidate)window.CRDWorkspaceAPI.focus(id)
}
$('person-delete').onclick=async ()=>{
 if(!personEntry)return
 const error=$('person-error')
 if(personStart!==code.value){error.textContent='Mã đã thay đổi. Hãy mở lại bảng.';return}
 const {id,name,line}=personEntry
 if(personDoc.model.nodes.some(node=>node.parent===id)){
  error.textContent='Hãy chuyển hoặc xóa các chi nhánh con trước khi xóa thẻ này.'
  return
 }
 const affected=personDoc.ast.statements.filter(entry=>
  entry===personEntry||entry.record==='status'&&entry.id===id||
  entry.record==='edge'&&[...entry.from,...entry.to].includes(id))
 const rows=personStart.split('\n'),byLine=new Map(affected.map(entry=>[entry.line,entry]))
 const first=affected[0].line,last=affected.at(-1).line
 const offset=rows.slice(0,first-1).join('\n').length+1
 const end=rows.slice(0,last).join('\n').length+1
 const kept=[]
 for(let row=first;row<=last;row++){
  const statement=byLine.get(row),source=rows[row-1]
  if(!statement){kept.push(source);continue}
  const comment=source.slice(statement.endColumn-1).trimStart()
  if(comment)kept.push(source.slice(0,statement.column-1)+comment)
 }
 const insert=kept.length?kept.join('\n')+'\n':''
 const candidate=personStart.slice(0,offset)+insert+personStart.slice(end)
 const issue=CRD.language(candidate).diagnostics.find(d=>d.severity==='error')
 if(issue){error.textContent=issue.message;return}
 const count=affected.filter(entry=>entry.record==='edge').length
 if(!confirm('Xóa '+(name||id)+(count?' và '+count+' khai báo quan hệ liên quan':'')+'?'))return
 personDialog.close()
 await applySourceChange(offset,end,insert,line)
 if(validSource===candidate)showObject(null,[])
}

let gesture
function pointerCenter(){
 const [a,b]=contacts.values(),bounds=viewport.getBoundingClientRect()
 return {px:(a.x+(b?.x??a.x))/2-bounds.left,py:(a.y+(b?.y??a.y))/2-bounds.top,
  distance:b?Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)):1}
}
function beginGesture(){
 if(!contacts.size){gesture=null;return}
 const point=pointerCenter()
 gesture={...point,scale,originX:(point.px-x)/scale,originY:(point.py-y)/scale}
}
viewport.onpointerdown=e=>{
 if(e.button!==0||!scale)return
 const node=e.target.closest('[data-node-id],[data-edge-id],[data-id]')
 if(contacts.size)stopDrag()
 else startDrag(e,node)
 if(drag&&e.pointerType!=='touch'){e.preventDefault();viewport.focus({preventScroll:true})}
 contacts.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(!node||contacts.size>=2)for(const id of contacts.keys())viewport.setPointerCapture(id)
 beginGesture()
}
viewport.onpointermove=e=>{
 if(moveCard(e)){contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});return}
 if(!gesture||!contacts.has(e.pointerId))return
 contacts.set(e.pointerId,{x:e.clientX,y:e.clientY})
 const point=pointerCenter()
 if(!viewport.hasPointerCapture(e.pointerId)){
  if(Math.hypot(point.px-gesture.px,point.py-gesture.py)<6)return
  viewport.setPointerCapture(e.pointerId)
 }
 scale=Math.max(minScale,Math.min(4,gesture.scale*point.distance/gesture.distance))
 x=point.px-gesture.originX*scale
 y=point.py-gesture.originY*scale
 scheduleTransform()
}
viewport.onpointerup=viewport.onpointercancel=e=>{
 dropCard(e)
 if(contacts.delete(e.pointerId))beginGesture()
}
viewport.addEventListener('keydown',event=>{
 if(event.ctrlKey||event.metaKey||event.altKey)return
 if(event.target!==viewport&&['Enter',' '].includes(event.key)){event.preventDefault();event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));return}
 const move=event.shiftKey?160:48
 switch(event.key){
  case '+':case '=':zoomBy(1.2);break
  case '-':zoomBy(1/1.2);break
  case '0':fit();break
  case 'ArrowLeft':x+=move;break
  case 'ArrowRight':x-=move;break
  case 'ArrowUp':y+=move;break
  case 'ArrowDown':y-=move;break
  default:return
 }
 event.preventDefault()
 transform()
})
const names={title:'Danh hiệu',real:'Tên thật',alias:'Biệt danh',guise:'Thân phận',gender:'Giới tính',species:'Chủng loài',job:'Nghề nghiệp',age:'Tuổi',portrait:'Ảnh',state:'Trạng thái',heir:'Chân truyền',kind:'Loại',older:'Người lớn tuổi hơn',via:'Điểm nối',evidence:'Căn cứ',visibility:'Hiển thị',roles:'Vai trò',endedRoles:'Vai trò đã kết thúc',order:'Thứ tự'};
const values={active:'Còn hiệu lực',ended:'Đã kết thúc',severed:'Đã đoạn tuyệt',cancelled:'Đã hủy',separated:'Ly thân',divorced:'Ly hôn',dead:'Đã chết',alive:'Còn sống',unknown:'Chưa xác định',full:'Cùng cha mẹ',half:'Cùng cha hoặc mẹ',adoptive:'Nuôi',yes:'Có',no:'Không',member:'Thành viên',founder:'Người sáng lập',leader:'Người lãnh đạo',former_member:'Cựu thành viên',undercover:'Nằm vùng',superior:'Cấp trên',master:'Chủ tớ',supervise:'Giám sát',protect:'Bảo hộ',control:'Kiểm soát'};
function valueText(value){if(Array.isArray(value))return value.map(valueText).join(', ');return values[value]||String(value)}
function detailLine(text){const p=document.createElement('p');p.textContent=text;details.append(p)}
function connectionLabel(edge,person,other){
 const style=CRD.appearance(edge)
 const arrow=style.endArrow&&!style.startArrow&&edge.kind!=='teach'?(edge.from.includes(person)?' →':' ←'):''
 const parent=edge.to.includes(person)
 if(edge.to.length&&(parent?edge.to:edge.from).includes(other)){
  if(!parent&&['biological','adoptive','outside'].includes(edge.kind))return 'Cùng là phụ huynh'
  return 'Cùng tham gia · '+style.label
 }
 const gender=current.plan.nodes.get(other)?.options?.gender?.toLowerCase()
 const prefix=({nam:'Cha',male:'Cha','nữ':'Mẹ',female:'Mẹ'})[gender]||'Cha/mẹ'
 let label=edge.kind==='role'?valueText(edge.options.roles):style.label
 if(parent&&['biological','outside','adoptive'].includes(edge.kind))label=prefix+(edge.kind==='adoptive'?' nuôi':' ruột')
 if(edge.kind==='teach')label=parent?'Sư phụ':'Đệ tử'
 const ended=edge.options.state==='ended'||edge.options.state==='severed'
 return (ended?'Đã kết thúc · ':'')+label+arrow
}
function showConnections(items){
 const strip=document.createElement('div')
 strip.className='connections'
 for(const {id,label,color} of items){
  const n=current.plan.nodes.get(id)
  if(!n||!current.layout.all.has(id))continue
  const button=document.createElement('button')
  button.type='button'
  if(label){
   const dot=document.createElement('i'),relation=document.createElement('small')
   dot.style.setProperty('--edge',color)
   relation.textContent=label
   button.append(dot,relation)
  }
  button.dataset.contact=id
  button.append(n.name||n.id)
  button.onclick=()=>{
   if(window.CRDWorkspaceAPI.focus(id))$('search').value=n.name||id
  }
  strip.append(button)
 }
 strip.onwheel=e=>{
  if(strip.scrollWidth>strip.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){
   strip.scrollLeft+=e.deltaY;e.preventDefault()
  }
 }
 if(strip.childElementCount)details.insertBefore(strip,details.querySelector('p')?.nextSibling||null)
}
// A derived view: never replace the document, worker baseline or manual coordinates.
const localMap=document.createElement('dialog')
localMap.id='local-map'
localMap.setAttribute('aria-labelledby','local-title')
localMap.innerHTML='<div class="local-bar"><nav class="map-scope" aria-label="Phạm vi quan hệ"><button id="local-close" aria-pressed="false">Toàn bản đồ</button><button aria-pressed="true" disabled>Cục bộ</button></nav><div><strong id="local-title"></strong><small id="local-count"></small></div><button id="local-back">Quay lại</button><button id="local-minus" aria-label="Thu nhỏ">−</button><button id="local-fit">Vừa khung</button><button id="local-plus" aria-label="Phóng to">+</button></div><div class="local-content"><div id="local-view"></div><aside id="local-list" aria-label="Quan hệ trực tiếp"></aside></div>'
document.body.append(localMap)
const localView=$('local-view'),localList=$('local-list'),trail=[]
let localZoom=1,choosingLocal=false
const searchHint=$('search').placeholder
function markScope(active){
 $('scope-local').setAttribute('aria-pressed',String(active))
 $('scope-all').setAttribute('aria-pressed',String(!active))
}
function armLocal(on){
 choosingLocal=on
 markScope(on)
 $('search').placeholder=on?'Chọn thẻ hoặc tìm tên…':searchHint
 if(on){
  notifyMove('Chọn một thẻ hoặc tìm tên để xem quan hệ cục bộ.')
  $('search').focus();$('search').select()
 }else $('move-notice').hidden=true
}
$('scope-local').onclick=()=>{
 if(viewport.classList.contains('link-mode'))$('connect-cards').click()
 if(viewport.classList.contains('route-mode'))$('route-mode').click()
 if(focusedId&&current?.plan.nodes.has(focusedId))drawLocal(focusedId)
 else armLocal(true)
}
$('scope-all').onclick=()=>{
 showRaw=true;scheduleLandmarks()
 armLocal(false)
 if(localMap.open)localMap.close()
 if(current?.plan.dense){if(activeLayer)highlightLayer('');fit()}
 if(focusedId){clearSelection();details.textContent='Chọn nhân vật hoặc đường nối để xem thông tin.'}
}
window.addEventListener('keydown',e=>{
 if(choosingLocal&&e.key==='Escape'){armLocal(false);e.preventDefault();e.stopImmediatePropagation()}
},true)
for(const key of ['connect-cards','pick-symbol','route-mode','add-person'])$(key).addEventListener('click',()=>{if(choosingLocal)armLocal(false)},true)
// Cache only derived views for the current document, with a bounded card budget.
const localCache=new Map()
let localIndex,localCards=0
function incident(id){
 if(!localIndex){
  localIndex=new Map()
  for(const edge of current.model.edges)for(const key of new Set([...edge.from,...edge.to])){
   if(!localIndex.has(key))localIndex.set(key,[])
   localIndex.get(key).push(edge)
  }
 }
 return localIndex.get(id)||[]
}
function presentLocal(id,entry){
 const {svg,buttons,title,count}=entry
 if(choosingLocal)armLocal(false)
 markScope(true)
 localView.replaceChildren(svg)
 localList.replaceChildren(...buttons)
 localList.scrollTop=0
 $('local-title').textContent=title
 $('local-count').textContent=count
 if(trail.at(-1)!==id)trail.push(id)
 $('local-back').hidden=trail.length<2
 if(!localMap.open)localMap.showModal()
 sizeLocal()
}
function sizeLocal(factor=0){
 const svg=localView.querySelector('svg')
 if(!svg)return
 const {width,height}=svg.viewBox.baseVal
 const fit=Math.min((localView.clientWidth-12)/width,(localView.clientHeight-12)/height,1.3)
 const next=factor?Math.max(fit,Math.min(3,localZoom*factor)):fit
 const x=Math.min(width/2,localView.clientWidth/2/localZoom)+localView.scrollLeft/localZoom
 const y=Math.min(height/2,localView.clientHeight/2/localZoom)+localView.scrollTop/localZoom
 svg.style.width=width*next+'px';svg.style.height=height*next+'px'
 localView.scrollLeft=x*next-localView.clientWidth/2;localView.scrollTop=y*next-localView.clientHeight/2
 localZoom=next
}
// Preserve the family spine. Pack independent contacts in vertical wings
// and let the normal router handle arrows, multi-role lanes and junctions.
function localWings(layout,plan,id,links){
 if(links.size<4||links.size>100||plan.contained.size||layout.boxes.some(b=>b.cluster)||layout.frames.some(f=>f.parent))return false
 const hub=layout.all.get(id)
 if(!hub||layout.frames.includes(hub))return false
 const wings=[[],[]],core=[hub]
 for(const [other,facts] of links){
  const b=layout.all.get(other)
  if(!b)return false
  if(facts.some(e=>e.from.length+e.to.length!==2||(e.module==='M2'&&e.kind!=='guardian')||['teach','marriage'].includes(e.kind)))core.push(b)
  else wings[0].length<=wings[1].length?wings[0].push(b):wings[1].push(b)
 }
 if(wings[0].length<2)return false
 const keep=new Set(core.map(b=>b.id))
 const central=CRD.plan({nodes:core.map(b=>plan.nodes.get(b.id)),edges:plan.edges.filter(e=>[...e.from,...e.to].every(k=>keep.has(k))),options:{}},{view:plan.view})
 const spine=CRD.place(central,{strategy:1,spacing:1})
 for(const b of core){
  const pos=spine.all.get(b.id)
  if(!pos)return false
  b.x=pos.x;b.y=pos.y
 }
 const left=Math.min(...core.map(b=>b.x)),top=Math.min(...core.map(b=>b.y))
 const width=Math.max(...core.map(b=>b.x+b.w))-left
 const height=Math.max(...core.map(b=>b.y+b.h))-top
 const gap=32
 const total=Math.max(height,...wings.map(side=>side.reduce((h,b)=>h+b.h+gap,0)))
 const lane=160+12*wings[0].length
 const x=96+Math.max(...wings[0].map(b=>b.w))+lane
 const y=96+Math.max(0,Math.min(total-height,total/2-(hub.y-top+hub.h/2)))
 for(const b of core){b.x+=x-left;b.y+=Math.round(y)-top}
 wings.forEach((side,i)=>{
  let row=96+Math.floor((total-side.reduce((h,b)=>h+b.h+gap,0)+gap)/2)
  for(const b of side){
   b.x=i?x+width+lane:x-lane-b.w
   b.y=row;row+=b.h+gap
  }
 })
 layout.width=Math.max(...[...layout.all.values()].map(b=>b.x+b.w))+96
 layout.height=total+192
 return true
}
function drawLocal(id){
 const root=current.plan.nodes.get(id)
 if(!root)return
 const cached=localCache.get(id)
 if(cached){
  localCache.delete(id);localCache.set(id,cached)
  for(const el of cached.svg.querySelectorAll('.local-muted'))el.classList.remove('local-muted')
  return presentLocal(id,cached)
 }
 const edges=incident(id)
 const ids=new Set([id]),links=new Map()
 for(const e of edges)for(const other of new Set([...e.from,...e.to])){
  ids.add(other)
  if(other===id)continue
  if(!links.has(other))links.set(other,[])
  links.get(other).push(e)
 }
 const nodes=Array.from(ids,key=>current.plan.nodes.get(key)).filter(Boolean).sort((a,b)=>a.line-b.line).map(n=>({...n,parent:ids.has(n.parent)?n.parent:null}))
 const model={...current.model,nodes,edges,title:root.name||root.id}
 // A star hub already owns every fact. Keep the audited tree and its cluster rails.
 const wholeStar=edges.length===current.model.edges.length&&nodes.length===current.model.nodes.length&&
  current.layout.boxes.some(box=>box.cluster?.hub===id)
 const plan=wholeStar?current.plan:CRD.plan(model,{view:'standard'})
 let best=wholeStar?current.layout:null,score=Infinity
 for(const strategy of wholeStar?[]:[11,1,9]){
  const layout=CRD.place(plan,{strategy,spacing:1})
  layout.view=plan.view
  const wings=strategy===11&&localWings(layout,plan,id,links)
  let warnings=0
  CRD.route(plan,layout,()=>warnings++)
  const check=CRD.audit(layout,plan)
  const cost=(check.errors.length+warnings)*10000+check.crossings.length+(wings?0:30)
  if(cost<score){best=layout;score=cost}
  if((!check.errors.length&&!warnings&&(wings||!check.crossings.length))||nodes.length>120)break
 }
 let svg
 // Unfiltered stars already have a complete rendered tree. Copy the diagram
 // only, without overview overlays, selection state or document-specific defs.
 const tree=wholeStar&&canvas.querySelector('svg > g[transform]')
 if(tree&&!tree.querySelector('[fill^="url("],.pending-wire')&&tree.querySelectorAll('[data-node-id]').length===nodes.length){
  svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 '+(best.width+48)+' '+(best.height+48))
  svg.setAttribute('aria-label',model.title)
  svg.setAttribute('font-family',tree.ownerSVGElement.getAttribute('font-family'))
  const copy=tree.cloneNode(true)
  copy.setAttribute('transform','translate(24 24)')
  copy.querySelector('[data-legend]')?.remove()
  for(const el of copy.querySelectorAll('.selected,.neighbor,.related,.muted-layer,.link-target'))el.classList.remove('selected','neighbor','related','muted-layer','link-target')
  svg.append(copy)
 }else{
  const doc=new DOMParser().parseFromString(CRD.svg(model,best,{view:plan.view,compact:true}),'image/svg+xml')
  svg=document.adoptNode(doc.documentElement)
 }
 for(const card of svg.querySelectorAll('[data-node-id]')){
  if(card.dataset.nodeId===id)card.classList.add('local-root')
 }
 const buttons=[]
 const wires=Array.from(svg.querySelectorAll('[data-edge-id]'),el=>[el,(el.dataset.edgeIds||el.dataset.edgeId).split(/\s+/)])
 const cards=Array.from(svg.querySelectorAll('[data-node-id]'))
 const hint=document.createElement('p')
 hint.textContent=links.size?'Chọn thẻ để đổi nhân vật trung tâm.':'Chưa có quan hệ trực tiếp.'
 buttons.push(hint)
 for(const [other,facts] of links){
  const node=current.plan.nodes.get(other)
  const btn=document.createElement('button')
  btn.dataset.focusId=other
  btn.textContent=node?.name||other
  for(const edge of facts){
   const label=document.createElement('small')
   label.style.color=CRD.appearance(edge).color
   label.textContent=connectionLabel(edge,id,other)
   btn.append(label)
  }
  const matching=new Set(facts.map(edge=>edge.id))
  const highlight=on=>{
   for(const [el,ids] of wires){
    el.classList.toggle('local-muted',on&&!ids.some(key=>matching.has(key)))
   }
   for(const el of cards)el.classList.toggle('local-muted',on&&![id,other].includes(el.dataset.nodeId))
  }
  btn.onpointerenter=btn.onfocus=()=>highlight(true)
  btn.onpointerleave=btn.onblur=()=>highlight(false)
  btn.onclick=()=>drawLocal(other)
  buttons.push(btn)
 }
 const entry={svg,buttons,title:model.title,count:edges.length+' quan hệ trực tiếp · '+links.size+' thẻ liên quan'}
 if(buttons.length<=240||wholeStar&&buttons.length<=1000){
  localCache.set(id,entry);localCards+=buttons.length
  while(localCards>1240||localCache.size>12){
   const oldest=localCache.keys().next().value
   localCards-=localCache.get(oldest).buttons.length
   localCache.delete(oldest)
  }
 }
 presentLocal(id,entry)
}
$('local-back').onclick=()=>{trail.pop();drawLocal(trail.at(-1))}
$('local-close').onclick=()=>localMap.close()
$('local-fit').onclick=()=>sizeLocal()
$('local-plus').onclick=()=>sizeLocal(1.4)
$('local-minus').onclick=()=>sizeLocal(1/1.4)
localMap.addEventListener('close',()=>{if(localMap.open)return;markScope(false);trail.length=0;localView.replaceChildren();localList.replaceChildren()})
localMap.addEventListener('keydown',e=>{
 e.stopPropagation()
 if(e.key==='Enter'||e.key===' '){
  const el=e.target.closest('[data-node-id],[data-edge-id]')
  if(el){e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
 }
})
localView.onclick=e=>{
 const card=e.target.closest('[data-node-id]'),route=e.target.closest('[data-edge-id]')
 if(card&&card.dataset.nodeId!==trail.at(-1))drawLocal(card.dataset.nodeId)
 else if(route){localMap.close();editLocalRoute(route)}
}
new ResizeObserver(()=>{if(localMap.open)sizeLocal()}).observe(localView)
window.addEventListener('crd:built',()=>{localCache.clear();localCards=0;localIndex=null;if(localMap.open)localMap.close()})
function clearSelection(){
 focusedId=null;scheduleLandmarks()
 canvas.classList.remove('has-selection')
 graphElements()
 for(const element of highlighted)element.classList.remove('selected','related','neighbor')
 highlighted.clear()
}

function showObject(node,edges){details.scrollTop=0;details.replaceChildren();const byId=current.plan.nodes;const endpoint=id=>{const n=byId.get(id);return n?.name?n.name+' ('+id+')':id};
 if(node&&Object.hasOwn(personKinds,node.kind)){
  const edit=document.createElement('button')
  edit.id='edit-person';edit.textContent='Sửa thẻ';edit.onclick=()=>openPerson(node)
  const solo=document.createElement('button')
  solo.id='show-local';solo.textContent='Xem riêng';solo.title='Vẽ lại các quan hệ trực tiếp'
  solo.onclick=()=>drawLocal(node.id)
  details.append(solo,edit)
 }
 if(node){detailLine((node.name||'Chưa rõ tên')+' ('+node.id+') · dòng '+node.line);if(node.status&&node.status!=='unknown')detailLine('Trạng thái · '+valueText(node.status));for(const [key,value] of Object.entries(node.options||{}))detailLine((names[key]||key)+' · '+(key==='portrait'?'Ảnh nhúng':valueText(value)))}
 for(const edge of edges){const appearance=CRD.appearance(edge);const from=edge.from.map(endpoint).join(', '),to=edge.to.map(endpoint).join(', ');const direction=appearance.startArrow&&appearance.endArrow?' ↔ ':appearance.endArrow?' → ':' — ';const relation=edge.to.length?from+direction+to:from;detailLine((appearance.label||'Quan hệ')+' · '+relation+' · dòng '+(edge.lines?.join(', ')||edge.line));for(const [key,value] of Object.entries(edge.options||{}))detailLine((names[key]||key)+' · '+valueText(value))}
 if(!node&&!edges.length)detailLine('Không tìm thấy dữ kiện.')
}
canvas.onclick=e=>{const target=e.target.closest('[data-node-id],[data-edge-id],[data-id]');if(!target||!current)return;const id=target.dataset.edgeId||target.dataset.nodeId||target.dataset.id;const node=current.plan.nodes.get(id);if(choosingLocal&&node){drawLocal(id);return}const selectedIds=(target.dataset.edgeIds||target.dataset.edgeId||'').split(/\s+/).filter(Boolean);const edges=selectedIds.length?edgeModels(selectedIds):[];showObject(node,edges);
 if(node?.kind==='unknown'&&target.querySelector('title'))detailLine(target.querySelector('title').textContent)
 clearSelection();highlightElement(target,'selected')
 if(node){
  focusedId=id
  const neighbors=new Set(),items=[]
  const relations=incident(id)
  for(const e of relations){
   const ids=[...e.from,...e.to]
   const style=CRD.appearance(e)
   for(const other of new Set(ids))if(other!==id){
    neighbors.add(other)
    items.push({id:other,label:connectionLabel(e,id,other),color:style.color})
   }
  }
  if(current.layout.boxes.length>=16&&items.length){
   canvas.classList.add('has-selection')
   for(const neighbor of neighbors)for(const element of nodeElements(neighbor))highlightElement(element,'neighbor')
  }
  for(const element of wireElements(relations.map(edge=>edge.id)))highlightElement(element,'related')
  showConnections(items)
 }
};
function applyManualLayout(result,installed=false){
 if(!current||result.model!==current.model||code.value!==validSource||result.layout.audit.errors.length)return false
 if(!installed){
  const doc=parseDiagram(result.svg)
  if(doc.querySelector('parsererror'))return false
  canvas.replaceChildren(doc.documentElement)
  smallView(canvas.querySelector('svg'),viewport.clientWidth,viewport.clientHeight)
 }
 current=result
 markLayoutChanged()
 $('graph-count').title=result.layout.audit.crossings.length+' giao cắt'
 renderDiagnostics(result)
 transform()
 window.dispatchEvent(new CustomEvent('crd:built',{detail:result}))
 return true
}
function snapshot(){
 const source=code.value
 const matching=current&&source===validSource
 return {format:1,source,view:$('view').value,thorough:$('thorough').checked,collapsed:[...collapsed],
  positions:matching?[...positions]:[],routes:matching?window.CRDManual?.snapshot(current)||[]:[]}
}
async function openSnapshot(data,{local=false}={}){
 if(data?.format!==1||typeof data.source!=='string'||data.source.length>16000000)throw Error('Định dạng dự án không hợp lệ.')
 if(!warnReplace())return false
 clearTimeout(timer);sampleJob++;pendingEdit=null
 const point=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7)
 const offsets=Array.isArray(data.positions)?data.positions.filter(v=>Array.isArray(v)&&typeof v[0]==='string'&&point(v[1])):[]
 const incoming={source:data.source,positions:offsets,routes:data.routes}
 if(local)window.dispatchEvent(new Event('crd:document'))
 cloudDocument=!local
 importedLayout=incoming
 collapsed.clear()
 if(Array.isArray(data.collapsed))for(const key of data.collapsed)if(typeof key==='string')collapsed.add(key)
 $('view').value=Array.from($('view').options).some(o=>o.value===data.view)?data.view:''
 $('thorough').checked=data.thorough===true
 $('compact-thorough').checked=$('thorough').checked
 selectedExample='';$('examples').value=''
 code.value=data.source;dirty=false;numbers()
 if(!local)window.dispatchEvent(new Event('crd:cloud-open'))
 window.dispatchEvent(new CustomEvent('crd:changed',{detail:code.value}))
 try{await build();return incoming===importedLayout&&code.value===data.source}
 finally{if(importedLayout===incoming)importedLayout=null}
}
window.CRDWorkspaceAPI={syncLayoutSource,snapshot,openSnapshot,markLocalSaved(data){if(data.source!==code.value)return;cloudDocument=false;dirty=false;window.dispatchEvent(new Event('crd:local-saved'));$('draft-state').textContent='Đã lưu trên thiết bị'},get cloudDocument(){return cloudDocument},markSaved(data){cloudDocument=true;window.dispatchEvent(new Event('crd:cloud-saved'));if(data.source===code.value){dirty=false;$('draft-state').textContent='Đã lưu lên đám mây'}},applyManualLayout,get current(){return current},get source(){return code.value},get dirty(){return dirty},replace(source,markDirty=true){if(!warnReplace())return false;clearTimeout(timer);window.dispatchEvent(new Event('crd:document'));code.value=source;dirty=markDirty;numbers();build();window.dispatchEvent(new CustomEvent('crd:changed',{detail:source}));return true},focus(id,{select=true}={}){if(choosingLocal&&select&&current?.plan.nodes.has(id)){drawLocal(id);return true}const target=nodeElements(id)[0];if(!target)return false;switchTab('preview');if(select)target.dispatchEvent(new MouseEvent('click',{bubbles:true}));if(select&&atFit()&&scale>=.82&&current.layout.boxes.length<=7)return true;const box=target.getBBox(),vb=canvas.querySelector('svg').viewBox.baseVal;const matrix=target.getCTM();const center=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(matrix);
 const frame=current.layout.frames.some(f=>f.id===id)
 const height=viewport.clientHeight-(frame&&viewport.clientHeight>300?60:0)
 scale=frame?Math.min(1.1,(viewport.clientWidth-32)/box.width,(height-32)/box.height):Math.min(1.1,Math.max(scale,.88),(viewport.clientWidth-32)/box.width)
 x=viewport.clientWidth/2-(center.x-vb.x)*scale
 y=height/2-(center.y-vb.y)*scale
 transform()
 if(frame)overview.hidden=true
 if(atFit()&&current.plan.dense)showRaw=true
 return true},build};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});const requested=new URLSearchParams(location.search).get('example');const first=requested&&Object.hasOwn(examples,requested)?requested:Object.keys(examples)[0];if(first)openSample(first,true);else numbers();
})();
