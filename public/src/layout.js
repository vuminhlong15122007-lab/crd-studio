/* CRD 1.0. World coordinates are CSS pixels, before title and legend. */
(function(C){
'use strict'
const by=(xs,key)=>{
 const groups=new Map()
 for(const item of xs){
  const k=key(item)
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(item)
 }
 return groups
}
const order=(a,b)=>a<b?-1:a>b?1:0
const child=e=>['biological','adoptive','outside','uncertain'].includes(e.kind)
const fusion=e=>['split','merge','reversible'].includes(e.kind)
const pair=ids=>JSON.stringify(ids.slice().sort())
const center=b=>b.x+b.w/2
const middle=b=>b.y+b.h/2
const unit=16, snap=n=>Math.round(n/unit)*unit,ceil=n=>Math.ceil(n/unit)*unit
const dist=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])
const neighborhoodProfiles={
 15:{gap:80,aspect:2},
 16:{gap:96,aspect:1.45,crossingPenalty:480},
 17:{gap:96,aspect:2},
 18:{gap:64,aspect:1.45,crossingPenalty:360},
 19:{gap:64,aspect:1.45,crossingPenalty:480},
 20:{gap:128,aspect:2,crossingPenalty:360},
 21:{gap:96,aspect:1.5,crossingPenalty:960},
 22:{gap:128,aspect:2,crossingPenalty:960,passes:2},
 23:{gap:80,aspect:1.6,passes:3},
 24:{gap:112,aspect:2,passes:3},
 25:{gap:128,aspect:2,passes:2},
 26:{gap:96,aspect:1.45,passes:2},
 27:{gap:80,aspect:1.6,passes:3},
 28:{gap:128,aspect:1.75,passes:3},
 29:{gap:96,aspect:1.25,passes:2}
}
const orientation=(ax,ay,bx,by,cx,cy)=>(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
// A cousin link is redundant only when both distinct parent branches are visible.
function cousinEvidence(edges,children){
 const proofs=new Map()
 const cousins=edges.filter(e=>e.kind==='cousin'&&e.options.state!=='ended')
 if(!cousins.length)return proofs
 const parents=new Map(),siblings=new Map()
 for(const e of children){
  if(!['biological','outside'].includes(e.kind)||e.options.state==='ended')continue
  const id=e.to[0]
  if(!parents.has(id))parents.set(id,new Map())
  for(const parent of e.from)parents.get(id).set(parent,e.id)
 }
 for(const e of edges)if(e.kind==='sibling'&&['full','half'].includes(e.options.kind)&&e.options.state!=='ended'){
  siblings.set(pair([...e.from,...e.to]),e.id)
 }
 for(const edge of cousins){
  const a=parents.get(edge.from[0]),b=parents.get(edge.to[0])
  if(!a||!b||[...a.keys()].some(p=>b.has(p)))continue
  branches:for(const [p,left] of a)for(const [q,right] of b){
   const sibling=siblings.get(pair([p,q]))
   if(sibling){proofs.set(edge.id,[left,sibling,right]);break branches}
   for(const [ancestor,up] of parents.get(p)||[]){
    const down=parents.get(q)?.get(ancestor)
    if(down){proofs.set(edge.id,[left,up,down,right]);break branches}
   }
  }
 }
 return proofs
}
function plan(model,options={}){
 const nodes=new Map(model.nodes.map(n=>[n.id,n]))
 const frames=model.nodes.filter(n=>['organization','branch'].includes(n.kind))
 const frameIDs=new Set(frames.map(n=>n.id))
 const closed=new Set(options.collapsed||[]),hidden=new Set()
 for(const n of frames){
  let p=n.parent
  while(p){if(closed.has(p)){hidden.add(n.id);break}p=nodes.get(p)?.parent}
 }
 const edges=model.edges.filter(e=>![...e.from,...e.to].some(id=>hidden.has(id)))
 const children=edges.filter(child),births=edges.filter(e=>e.kind==='birth')
 const teachers=edges.filter(e=>e.kind==='teach')
 const transform=edges.filter(fusion)
 const families=[]
 const sameParents=by(children,e=>JSON.stringify([pair(e.from),e.anchor||'']))
 for(const group of sameParents.values()){
  const first=group[0],parents=first.from.slice().sort()
  const anchor=edges.find(e=>e.id===first.anchor)
  const anchorKind=anchor?.kind||(group.some(e=>e.kind!=='uncertain')?'coparent':'neutral')
  families.push({parents,anchor,anchorKind,children:group,types:[...by(group,e=>e.kind+(e.options.state==='ended'?'.ended':'')).values()]})
 }
 const mixedFamily=nodes.size>=12&&nodes.size<=300&&families.length>0&&families.length*4<nodes.size&&
  edges.length>=nodes.size&&edges.filter(e=>e.module==='M4'||e.module==='M7').length>=nodes.size/3
 const network=mixedFamily||nodes.size>=45&&nodes.size<=300&&teachers.length>=3&&families.length*8<nodes.size
 const contained=new Map()
 for(const [id,list] of by(model.edges.filter(e=>e.kind==='role'&&frameIDs.has(e.to[0])),e=>e.from[0])){
  if(list.length===1&&list[0].options.state!=='ended'&&list[0].options.roles.join()==='member'&&!closed.has(list[0].to[0])&&!hidden.has(list[0].to[0])
    &&!edges.some(e=>(child(e)||e.module==='M1'||e.kind==='sibling'||e.kind==='cousin'||network&&e.kind==='teach'||e.kind==='bridge')&&[...e.from,...e.to].includes(id)))contained.set(id,list[0])
 }
 const memberships=by(teachers.filter(e=>!['ended','severed'].includes(e.options.state)),e=>e.to[0])
 const knownParentage=by(children.filter(e=>e.kind!=='uncertain'&&e.options.state!=='ended'),e=>e.to[0])
 const cousinProofs=cousinEvidence(edges,children)
 const inferred=edges.filter(e=>{
  const [a]=e.from,[b]=e.to
  if(e.options.state==='ended')return false
  if(e.kind==='cousin')return cousinProofs.has(e.id)
  if(e.kind==='schoolmate')return memberships.get(a)?.some(t=>memberships.get(b)?.some(u=>t.from[0]===u.from[0]))
  if(e.kind==='sibling'&&e.options.kind==='adoptive'){
   return knownParentage.get(a)?.some(left=>knownParentage.get(b)?.some(right=>
    (left.kind==='adoptive'||right.kind==='adoptive')&&left.from.some(id=>right.from.includes(id))))
  }
  return false
 })
 const singles=edges.filter(e=>!inferred.includes(e)).filter(e=>!child(e)&&!fusion(e)&&!['birth','teach'].includes(e.kind)&&!families.some(f=>f.anchor===e)&&contained.get(e.from[0])!==e)
 const groups=by(singles,e=>{
  if(e.module==='M6')return JSON.stringify(['M6',e.from,e.to])
  if(e.module==='M7'&&!['common_origin','identity','symbiosis','pact','lifelink'].includes(e.kind))return JSON.stringify(['M7',e.from,e.to])
  return e.id
 })
 return {network,mixedFamily,dense:mixedFamily&&edges.length>180,nodes,frames:frames.filter(n=>!hidden.has(n.id)),closed,hidden,contained,inferred,cousinProofs,edges:edges.filter(e=>!inferred.includes(e)),families,births,teachers,transform,groups:[...groups.values()],view:options.view||model.options.view||'standard'}
}
C.plan=plan
// A star is a routing tree, not a new social group. Only leaves with
// identical line style and direction can share a trunk.
function packStar(core,leaves,p,metrics){
 const edges=new Map()
 for(const group of p.groups){
  if(group.length!==1)continue
  const e=group[0]
  if(e.from[0]===core.id)edges.set(e.to[0],e)
  else if(e.to[0]===core.id)edges.set(e.from[0],e)
 }
 if(leaves.some(b=>!edges.has(b.id)))return
 const compare=new Intl.Collator('en',{numeric:true})
 const groups=by(leaves.sort((a,b)=>compare.compare(a.id,b.id)),b=>{
  const e=edges.get(b.id),a=C.appearance(e)
  const reverse=e.from[0]!==core.id
  return JSON.stringify([a.color,!!a.dash,!!a.double,reverse?!!a.endArrow:!!a.startArrow,reverse?!!a.startArrow:!!a.endArrow])
 })
 const cardWidth=Math.max(...leaves.map(b=>b.w)),cardHeight=Math.max(...leaves.map(b=>b.h))
 const cell=cardWidth+48
 const maxMark=Math.max(...leaves.map(b=>C.appearance(edges.get(b.id)).marks.reduce((s,m)=>s+Math.max(16,m.halfWidth||14)*2+12,0)))
 const stem=ceil(Math.max(96,maxMark+36)),step=cardHeight+stem+32
 const cols=4,capacity=20,blockWidth=cols*cell+96
 const across=Math.max(1,Math.round(Math.sqrt(leaves.length*(5*step+112)*1.45/(capacity*blockWidth))/2))
 const rows=[]
 let number=0
 for(const [key,list] of groups){
  let count=Math.ceil(list.length/(capacity*2*across))
  if(count>=3&&count%2)count++
  const perRow=Math.ceil(list.length/count)
  for(let i=0;i<list.length;i+=perRow){
   const members=list.slice(i,i+perRow)
   const blocks=Math.ceil(members.length/capacity),perBlock=Math.ceil(members.length/Math.min(2*across,blocks+(blocks%2&&members.length>16?1:0)))
   rows.push({key,members,perBlock,height:Math.ceil(perBlock/cols)*step+112})
  }
 }
 core.w=Math.max(ceil(metrics(core).w/2)*2,ceil((groups.size+2)*16))
 const half=Math.max(core.w/2+64,across*blockWidth+groups.size*32)
 const heights=[0,0],tracks=[new Map(),new Map()]
 for(const row of rows){
  const side=heights[0]<=heights[1]?0:1
  row.side=side;row.distance=heights[side]+80;heights[side]+=row.height
  if(!tracks[side].has(row.key))tracks[side].set(row.key,tracks[side].size)
 }
 core.x=half-core.w/2;core.y=heights[0]+32;core.rank=0
 const sortedRows=rows.slice().sort((a,b)=>(a.side-b.side)||(a.side?a.distance-b.distance:b.distance-a.distance))
 const taken=new Map()
 for(const {side,key,members,perBlock,distance} of sortedRows){
  const sign=side?1:-1
  const track=16*(tracks[side].get(key)-(tracks[side].size-1)/2)
  const rail=(side?core.y+core.h:core.y)+sign*distance
  for(let i=0;i<members.length;i+=perBlock){
   const index=i/perBlock,total=Math.ceil(members.length/perBlock)
   const start=taken.get(key)||0
   const part=groups.get(key).slice(start,start+Math.min(perBlock,members.length-i))
   taken.set(key,start+part.length)
   const slot=index-Math.ceil(total/2)+.5
   const branch=half+slot*blockWidth+Math.sign(slot)*groups.size*32
   number++
   part.forEach((b,j)=>{
    const row=side?Math.floor(j/cols):Math.ceil(part.length/cols)-1-Math.floor(j/cols),col=j%cols
    const axis=branch+(col-1.5)*cell
    const split=rail+sign*(64+row*step)
    b.x=axis-b.w/2;b.y=split+sign*stem-(side?0:b.h);b.rank=0
    b.cluster={hub:core.id,number,sign,track,dx:branch-half,dy:rail-core.y,split:split-core.y}
   })
  }
 }
 return {w:half*2,h:heights[0]+heights[1]+core.h+64,items:[core,...leaves]}
}
// Emit one segment for each shared part of the tree. Its IDs are exactly
// the leaves downstream of that segment, including on intermediate tiers.
C.routeClusters=function(plan,layout,record,markPositions,handled){
 const trees=new Map()
 for(const group of plan.groups){
  const e=group[0],from=layout.all.get(e.from[0]),to=layout.all.get(e.to[0])
  const leaf=from?.cluster?from:to?.cluster?to:null
  if(!leaf)continue
  const c=leaf.cluster,core=layout.all.get(c.hub),style=C.appearance(e)
  const key=JSON.stringify([c.hub,c.sign,c.track])
  if(!trees.has(key))trees.set(key,[])
  trees.get(key).push({leaf,core,c,style,e,inbound:leaf===from})
  handled.add(group)
 }
 for(const items of trees.values()){
  const {core,c:{sign,track},style,inbound}=items[0],cx=center(core),tx=cx+track
  const root=[tx,sign>0?core.y+core.h:core.y]
  const railLevels=new Set(items.map(t=>core.y+t.c.dy))
  const shared=(rows,start,end,atCore=false)=>{
   if(start[0]===end[0]&&start[1]===end[1])return
   const arrow=atCore&&(inbound?style.endArrow:style.startArrow)
   record(rows.map(t=>t.e),inbound?[end,start]:[start,end],{
    color:style.color,double:style.double,dash:style.dash,marks:[],clusterTrunk:true,clusterArm:start[1]===end[1]&&!railLevels.has(start[1]),clusterTree:JSON.stringify([core.id,sign,track]),
    startArrow:!!arrow&&!inbound,endArrow:!!arrow&&inbound
   })
  }
  // Split at each tap so highlighting a leaf only follows its own path.
  function chain(rows,key,start,alongX,first,visit){
   let last=start,remaining=rows
   const buckets=[...by(rows,key)].sort(([a],[b])=>Math.abs(a-start[alongX?0:1])-Math.abs(b-start[alongX?0:1]))
   for(const [at,bucket] of buckets){
    const point=alongX?[at,start[1]]:[start[0],at]
    shared(remaining,last,point,first)
    first=false;last=point
    remaining=remaining.filter(t=>key(t)!==at)
    visit(bucket,point)
   }
  }
  function arms(rows,key,start,visit){
   for(const direction of [-1,1]){
    chain(rows.filter(t=>Math.sign(key(t)-start[0])===direction),key,start,true,false,visit)
   }
  }
  chain(items,t=>core.y+t.c.dy,root,false,true,(band,tap)=>{
   arms(band,t=>cx+t.c.dx,tap,(cluster,branch)=>{
    chain(cluster,t=>core.y+t.c.split,branch,false,false,(line,junction)=>{
     arms(line,t=>center(t.leaf),junction,([item],point)=>{
      const {leaf,e,style:a,inbound:reverse}=item
      const points=[point,[point[0],sign>0?leaf.y:leaf.y+leaf.h]]
      if(reverse)points.reverse()
      const marks=markPositions(points,a.marks,false)
      if(!marks)throw Error('Không đủ chỗ cho ký hiệu trên nhánh. Hãy thả thẻ xa trục hơn.')
      record([e],points,{...a,clusterDrop:true,clusterTree:JSON.stringify([core.id,sign,track]),marks,
       startArrow:reverse&&a.startArrow,endArrow:!reverse&&a.endArrow})
     })
    })
   })
  })
 }
}
function place(p,options){
 const frames=[],boxes=[],all=new Map(),measure=options.measureText
 const metrics=n=>C.nodeMetrics(n,p.view,options)
 const byParent=by(p.frames,f=>f.parent||'')
 const frameIDs=new Set(p.frames.map(f=>f.id))
 const people=[...p.nodes.values()].filter(n=>!p.hidden.has(n.id)&&!frameIDs.has(n.id))
 for(const n of people){
  const b={...n,...metrics(n),x:0,y:0}
  boxes.push(b);all.set(n.id,b)
 }
 const extra=new Map()
 for(const e of p.edges)for(const id of [...e.from,...e.to])extra.set(id,1+(extra.get(id)||0))
 for(const b of boxes)b.w=Math.max(ceil(b.w/2)*2,ceil((extra.get(b.id)||0)*6+64)*2)
 const free=boxes.filter(b=>!p.contained.has(b.id))
 const freeIDs=new Set(free.map(b=>b.id))
 const rank=new Map(free.map(b=>[b.id,0])),neighbors=new Map(free.map(b=>[b.id,new Set()]))
 const constraints=[],peer=[],soft=[]
 for(const e of p.edges){
  for(const a of e.from)for(const b of e.to){
   if(!freeIDs.has(a)||!freeIDs.has(b))continue
   neighbors.get(a).add(b);neighbors.get(b).add(a)
   if(child(e)||e.kind==='bridge')constraints.push([a,b])
   else if(e.kind==='teach'||fusion(e))soft.push([a,b])
   else if((e.module==='M1'&&(!p.mixedFamily||e.kind==='marriage'))||e.kind==='coparent'||e.kind==='sibling'||e.kind==='cousin')peer.push([a,b])
  }
  if(child(e)&&e.from.length===2&&e.from.every(id=>freeIDs.has(id)))peer.push(e.from)
 }
 const parent=new Map(free.map(b=>[b.id,b.id]))
 function root(a){while(parent.get(a)!==a)a=parent.get(a);return a}
 function levels(arcs){
  const sums=new Map(),out=new Map(),height=new Map()
  for(const a of parent.keys()){const k=root(a);sums.set(k,0);out.set(k,[]);height.set(k,0)}
  for(const [a,b] of arcs){
   const u=root(a),v=root(b);if(u===v)return null
   sums.set(v,sums.get(v)+1);out.get(u).push(v)
  }
  const queue=[...sums.keys()].filter(a=>!sums.get(a))
  for(const a of queue)for(const b of out.get(a)){
   height.set(b,Math.max(height.get(b),height.get(a)+1))
   sums.set(b,sums.get(b)-1);if(!sums.get(b))queue.push(b)
  }
  return queue.length===sums.size?height:null
 }
 let arcs=constraints.slice()
 if(!levels(arcs)){arcs=[];for(const e of constraints)if(levels([...arcs,e]))arcs.push(e)}
 // Siblings from a confirmed parent group, particularly multiple births,
 // share a generation before lower-priority teaching links are considered.
 const familyPeers=[]
 for(const ids of [
  ...p.births.map(e=>e.from),
  ...p.families.map(f=>f.children.filter(e=>e.kind!=='uncertain').map(e=>e.to[0]))
 ]){
  const list=[...new Set(ids)].filter(id=>freeIDs.has(id))
  for(let i=1;i<list.length;i++)familyPeers.push([list[0],list[i]])
 }
 peer.unshift(...familyPeers)
 for(const [a,b] of peer){
  const u=root(a),v=root(b)
  if(u!==v){parent.set(v,u);if(!levels(arcs))parent.set(v,v)}
 }
 for(const e of soft)if(levels([...arcs,e]))arcs.push(e)
 const height=levels(arcs)
 for(const id of rank.keys())rank.set(id,height.get(root(id)))
 const siblingOrder=[]
 const childrenByParent=new Map()
 for(const f of p.families)for(const child of f.children){
  if(child.kind==='uncertain')continue
  for(const parent of f.parents){
   if(!childrenByParent.has(parent))childrenByParent.set(parent,new Set())
   childrenByParent.get(parent).add(child.to[0])
  }
 }
 const childGroups=[...childrenByParent.values()].map(ids=>[...ids])
 for(const e of [...p.edges,...p.inferred]){
  if(e.kind!=='sibling'&&e.kind!=='cousin')continue
  const ids=[e.from[0],e.to[0]]
  childGroups.push(ids)
  if(e.options.older)siblingOrder.push([e.options.older,ids.find(id=>id!==e.options.older)])
 }
 for(const group of childGroups)for(const peers of by(group,id=>rank.get(id)).values()){
  const known=peers.filter(id=>Number.isInteger(all.get(id)?.options.age)).sort((a,b)=>all.get(b).options.age-all.get(a).options.age||order(a,b))
  // Equal known ages share a level in the ordering, so both still precede
  // younger siblings.
  const ages=[...by(known,id=>all.get(id).options.age).values()]
  for(let j=1;j<ages.length;j++)for(const older of ages[j-1])for(const younger of ages[j])siblingOrder.push([older,younger])
 }
 const birthByChild=new Map()
 for(const birth of p.births)for(const id of birth.from)birthByChild.set(id,birth.id)
 function honorBirthAndSeniority(row){
  // A multiple-birth block also has an internal order when explicitly given.
  const blocks=[...by(row,id=>birthByChild.get(id)||id).values()]
  for(const block of blocks)if(block.length>1){
   const pending=new Set(block)
   for(let i=0;i<block.length;i++){
    const next=[...pending].find(id=>!siblingOrder.some(([a,b])=>b===id&&pending.has(a)))
    if(next===undefined)break
    block[i]=next;pending.delete(next)
   }
  }
  const blockOf=new Map(blocks.flatMap((block,i)=>block.map(id=>[id,i])))
  const outgoing=blocks.map(()=>new Set()),incoming=blocks.map(()=>0)
  for(const [older,younger] of siblingOrder){
   const a=blockOf.get(older),b=blockOf.get(younger)
   if(a===undefined||b===undefined||a===b||outgoing[a].has(b))continue
   outgoing[a].add(b);incoming[b]++
  }
  const queue=new Set(blocks.keys()),result=[]
  while(queue.size){
   const next=[...queue].find(i=>incoming[i]===0)
   if(next===undefined)return blocks.flat()
   queue.delete(next)
   result.push(...blocks[next])
   for(const follower of outgoing[next])incoming[follower]--
  }
  return result
 }
 const constrained=new Set([...arcs,...peer].flat())
 for(const id of freeIDs)if(!constrained.has(id)){
  const adjacent=[...neighbors.get(id)].filter(a=>constrained.has(a))
  if(adjacent.length)rank.set(id,rank.get(adjacent[0]))
 }
 const compact=p.network&&options.strategy!==0
 const structural=new Map([...freeIDs].map(id=>[id,new Set()]))
 for(const [a,b] of [...arcs,...peer]){
  structural.get(a).add(b);structural.get(b).add(a)
 }
 for(const [id,links] of neighbors)for(const b of links)
  if(compact ? (!(options.strategy===23||options.strategy===24||options.strategy>=27)&&!constrained.has(id)&&!constrained.has(b) ||
    options.strategy<13 && (neighbors.get(id).size===1&&!constrained.has(id)||neighbors.get(b).size===1&&!constrained.has(b)))
    : (!constrained.has(id)||!constrained.has(b))){
   structural.get(id).add(b);structural.get(b).add(id)
  }
 const components=[]
 const seen=new Set()
 for(const id of [...rank.keys()].sort()){
  if(seen.has(id))continue
  const ids=[id];seen.add(id)
  for(const a of ids)for(const b of structural.get(a))if(!seen.has(b)){seen.add(b);ids.push(b)}
  components.push(ids)
 }
 const channelMode=options.strategy===9||options.strategy===10
 const frameTeacher=p.teachers.some(e=>p.contained.has(e.from[0]))
 const roleDirections=new Set(p.edges.filter(e=>e.kind==='role').map(e=>JSON.stringify([e.from[0],e.to[0]])))
 const packs=[]
 for(const ids of components){
  const rows=[...by(ids,id=>rank.get(id)).entries()].sort((a,b)=>a[0]-b[0]).map(e=>e[1].sort())
  // Plan a peer-only component as a continuous walk. Alternate the
  // direction of rows to keep the final link of each row short.
  // Ranks inherited from different neighbors are hints, not a generation
  // constraint. Keep a large peer-only component on the folded walk.
  if((rows.length===1||compact)&&ids.length>=8&&ids.every(id=>!constrained.has(id))){
   const hub=ids.find(id=>structural.get(id).size===ids.length-1)
   if(hub&&ids.every(id=>id===hub||structural.get(id).size===1&&extra.get(id)===1)){
    const core=all.get(hub),leaves=ids.filter(id=>id!==hub).sort(order).map(id=>all.get(id))
    if(leaves.length>=40){
     const star=packStar(core,leaves,p,metrics)
     if(star){packs.push(star);continue}
    }
    const cols=Math.ceil(leaves.length/2)
    const dx=Math.max(...leaves.map(b=>b.w))+96
    const h=Math.max(...leaves.map(b=>b.h)),gap=192+16*Math.ceil(cols/2)
    const width=Math.max(cols*dx,core.w+64)
    core.x=(width-core.w)/2;core.y=h+gap;core.rank=0
    leaves.forEach((b,i)=>{
     const above=i<cols,n=above?cols:leaves.length-cols,k=i%cols
     b.x=(width-b.w)/2+(k-(n-1)/2)*dx
     b.y=above?h-b.h:core.y+core.h+gap
     b.rank=0
     b.fan={hub,above,offset:16*(k-(n-1)/2),lane:Math.min(k,n-1-k)}
    })
    packs.push({w:width,h:2*(gap+h)+core.h,items:[core,...leaves]})
    continue
   }
   const degree=id=>structural.get(id).size
   const byDegree=(a,b)=>degree(a)-degree(b)||order(a,b)
   const sequence=ids.slice().sort(byDegree),todo=new Set(sequence),walk=[]
   let next=sequence[0],head=0
   while(todo.size){
    if(!next){
     while(!todo.has(sequence[head]))head++
     next=sequence[head]
    }
    walk.push(next);todo.delete(next)
    next=[...structural.get(next)].filter(id=>todo.has(id)).sort(byDegree)[0]
   }
   const items=walk.map(id=>all.get(id))
   const w=Math.max(...items.map(b=>b.w)),h=Math.max(...items.map(b=>b.h))
   const dx=w+ceil(144*(options.spacing||1)),dy=h+ceil(144*(options.spacing||1))
   const cols=Math.min(items.length,Math.ceil(Math.sqrt(items.length*dy*1.5/dx)))
   items.forEach((b,i)=>{
    const row=Math.floor(i/cols),col=i%cols
    b.x=(row%2?cols-1-col:col)*dx+(w-b.w)/2
    b.y=row*dy+(h-b.h)/2
    b.rank=rank.get(b.id)
   })
   // Swap only free peers. Minimize length on the actual grid, using only
   // incident edges for each comparison. Keep the walk for other profiles.
   if(compact&&options.strategy>=15&&items.length<=300&&items.some(b=>structural.get(b.id).size>2)){
    const local=new Map(items.map(b=>[b.id,[...structural.get(b.id)].map(id=>all.get(id))]))
    function delta(a,b){
     let sum=0
     for(const neighbor of local.get(a.id)){
      if(neighbor===b)continue
      sum+=Math.abs(center(b)-center(neighbor))+Math.abs(middle(b)-middle(neighbor))
      sum-=Math.abs(center(a)-center(neighbor))+Math.abs(middle(a)-middle(neighbor))
     }
     return sum
    }
    for(let pass=0;pass<5;pass++){
     let improved=false
     for(const a of items){
      let best=0,other
      for(const b of items){
       if(a===b)continue
       const change=delta(a,b)+delta(b,a)
       if(change<best){other=b;best=change}
      }
      if(other){
       const ax=a.x,ay=a.y
       a.x=other.x+(other.w-a.w)/2;a.y=other.y+(other.h-a.h)/2
       other.x=ax+(a.w-other.w)/2;other.y=ay+(a.h-other.h)/2
       improved=true
      }
     }
     if(!improved)break
    }
   }
   packs.push({w:(cols-1)*dx+w,h:(Math.ceil(items.length/cols)-1)*dy+h,items})
   continue
  }
  const pos=new Map()
  const update=r=>r.forEach((id,i)=>pos.set(id,i-(r.length-1)/2))
  rows.forEach(update)
  const partners=new Map(ids.map(id=>[id,new Set()]))
  for(const [a,b] of peer)if(partners.has(a)){partners.get(a).add(b);partners.get(b).add(a)}
  for(const birth of p.births)for(const a of birth.from)for(const b of birth.from)if(a!==b&&partners.has(a))partners.get(a).add(b)
  for(let turn=0;turn<4;turn++)for(const row of turn%2?rows.slice().reverse():rows){
   const score=id=>{
    const xs=[...structural.get(id)].filter(j=>rank.get(j)!==rank.get(id)).map(j=>pos.get(j)).sort((a,b)=>a-b)
    return xs.length?(xs[Math.floor(xs.length/2)]+xs[Math.floor((xs.length-1)/2)])/2:0
   }
   const sorted=row.slice().sort((a,b)=>score(a)-score(b)||partners.get(a).size-partners.get(b).size||order(a,b))
   const remaining=new Set(sorted);row.length=0
   while(remaining.size){
    let next=[...remaining].find(id=>partners.get(row.at(-1))?.has(id))||remaining.values().next().value
    row.push(next);remaining.delete(next)
   }
   const cost=()=>row.reduce((n,id,i)=>n+Math.abs(score(id)-i+(row.length-1)/2)+[...structural.get(id)].reduce((s,j)=>s+(row.includes(j)?Math.abs(row.indexOf(j)-i)*2:0),0)+[...partners.get(id)].reduce((s,j)=>s+Math.max(0,Math.abs(row.indexOf(j)-i)-1)*12,0),0)
   if(row.length<=45)for(let i=1;i<row.length;i++){
    const before=cost();[row[i],row[i-1]]=[row[i-1],row[i]]
    if(cost()>=before)[row[i],row[i-1]]=[row[i-1],row[i]]
   }
   update(row)
  }
  // Prefer source first only for an unconstrained, unambiguous pair.
  if(ids.length===2&&rows.length===1&&ids.every(id=>!constrained.has(id))){
   const [left,right]=rows[0]
   if(roleDirections.has(JSON.stringify([right,left]))&&!roleDirections.has(JSON.stringify([left,right])))rows[0].reverse()
  }
  // A multiple birth is a consecutive block within a parent group. Sort
  // whole blocks, then move their parents together in corresponding order.
  if(channelMode)for(let j=1;j<rows.length;j++){
   const last=rows[j-1],row=rows[j],remaining=new Set(row)
   const local=p.families.filter(f=>f.parents.every(id=>last.includes(id))&&f.children.every(e=>remaining.has(e.to[0])))
   local.sort((a,b)=>Math.min(...a.parents.map(id=>last.indexOf(id)))-Math.min(...b.parents.map(id=>last.indexOf(id))))
   const sequence=[],previous=[],unplaced=new Set(last)
   for(const f of local){
    for(const id of f.parents)if(unplaced.delete(id))previous.push(id)
    for(const es of f.types){
     const own=es.map(e=>e.to[0])
     for(const birth of p.births)if(birth.from.every(id=>own.includes(id)))for(const id of birth.from)if(remaining.delete(id))sequence.push(id)
     for(const id of own)if(remaining.delete(id))sequence.push(id)
    }
   }
   if(local.length){
    row.splice(0,row.length,...sequence,...remaining)
    if(j===1)last.splice(0,last.length,...previous,...unplaced)
   }
  }
  if(options.variant!==undefined){
   const variant=options.variant
   if(variant<rows.length){
    rows[variant].reverse()
   }else{
    // Generate neighboring orders without detaching multiple births.
    const groups=new Map()
    for(const b of p.births)for(const id of b.from)groups.set(id,b.id)
    const row=rows[(variant-rows.length)%rows.length]
    const blocks=[...by(row,id=>groups.get(id)||id).values()]
    const change=Math.floor((variant-rows.length)/rows.length)
    if(blocks.length>1){
     const index=change%blocks.length
     const target=(index+1+Math.floor(change/blocks.length))%blocks.length
     const [block]=blocks.splice(index,1)
     blocks.splice(target,0,block)
     row.splice(0,row.length,...blocks.flat())
    }
   }
  }
  const component=new Set(ids)
  const hasSeniority=siblingOrder.some(([older,younger])=>component.has(older)&&component.has(younger))
  if(hasSeniority||ids.some(id=>birthByChild.has(id))){
   for(const row of rows)row.splice(0,row.length,...honorBirthAndSeniority(row))
  }
  // Keep a spouse beside their partner, without reversing siblings or splitting a birth.
  if(p.mixedFamily){
   for(const row of rows){
    const couples=p.edges.filter(e=>e.kind==='marriage'&&row.includes(e.from[0])&&row.includes(e.to[0]))
    for(const e of couples){
     const a=e.from[0],b=e.to[0]
     if(Math.abs(row.indexOf(a)-row.indexOf(b))<=1)continue
     const choices=[]
     for(const [move,anchor] of [[b,a],[a,b]]){
      if(birthByChild.has(move)||birthByChild.has(anchor))continue
      for(const offset of [1,0]){
       const trial=row.filter(id=>id!==move)
       trial.splice(trial.indexOf(anchor)+offset,0,move)
       if(siblingOrder.some(([x,y])=>trial.includes(x)&&trial.includes(y)&&trial.indexOf(x)>trial.indexOf(y)))continue
       const cost=couples.reduce((sum,c)=>sum+Math.abs(trial.indexOf(c.from[0])-trial.indexOf(c.to[0]))*row.length,0)
        +siblingOrder.reduce((n,[x,y])=>n+(trial.includes(x)&&trial.includes(y)?trial.indexOf(y)-trial.indexOf(x):0),0)
       choices.push({trial,cost})
      }
     }
     if(choices.length)row.splice(0,row.length,...choices.sort((x,y)=>x.cost-y.cost)[0].trial)
    }
   }
  }
  // Orient a couple toward children from other unions on the same generation.
  if(p.mixedFamily)for(let i=1;i<rows.length;i++){
   const parents=rows[i-1],children=rows[i]
   if(parents.length!==2||parents.some(id=>birthByChild.has(id))||siblingOrder.some(pair=>pair.every(id=>parents.includes(id))))continue
   const side=id=>p.families.filter(f=>f.parents.length===1&&f.parents[0]===id)
    .flatMap(f=>f.children.map(e=>children.indexOf(e.to[0]))).filter(j=>j>=0)
    .reduce((sum,j)=>sum+j-(children.length-1)/2,0)
   if(side(parents[0])>side(parents[1]))parents.reverse()
  }
  const simpleFamily=ids.length<=4&&rows.length===2&&rows[1].length===1&&
   p.edges.filter(e=>e.to.includes(rows[1][0])&&(child(e)||e.kind==='bridge')).length===1&&
   !p.teachers.length&&!p.births.length&&options.variant===undefined
  const gap=ceil((p.dense?208:simpleFamily?96:options.strategy?128:160)*(options.spacing||1))
  // Pair a parent row and its children in the same interval. Shared teachers
  // then reach the whole sibling set from the margin, never from its interior.
  if(channelMode&&rows.length===2){
   const [upper,lower]=rows
   const units=p.families.filter(f=>f.parents.every(id=>upper.includes(id))&&f.children.every(e=>lower.includes(e.to[0])))
   const sources=units.flatMap(f=>f.parents)
   const targets=units.flatMap(f=>f.children.map(e=>e.to[0]))
   const owner=new Map(units.flatMap(f=>[...f.parents,...f.children.map(e=>e.to[0])].map(id=>[id,f])))
   const orderAcrossUnits=hasSeniority&&siblingOrder.some(([a,b])=>component.has(a)&&component.has(b)&&owner.get(a)!==owner.get(b))
   if(units.length&&!orderAcrossUnits&&sources.length===new Set(sources).size&&targets.length===new Set(targets).size){
    const size=list=>list.reduce((w,id)=>w+all.get(id).w+gap,0)-gap
    const h0=ceil(Math.max(...upper.map(id=>all.get(id).h))/2)*2
    const h1=ceil(Math.max(...lower.map(id=>all.get(id).h))/2)*2
    const y1=h0+ceil(512*(options.spacing||1))
    function rowAt(items,x,y,h){
     for(const id of items){
      const b=all.get(id)
      b.x=x;b.y=y+(h-b.h)/2;b.rank=rank.get(id)
      x+=b.w+gap
     }
    }
    let x=0
    units.sort((a,b)=>lower.indexOf(a.children[0].to[0])-lower.indexOf(b.children[0].to[0]))
    // Walk the graph between family units. A shared mentor is already
    // represented by a rail, so it should not dominate the sibling order.
    if(units.length>2){
     const links=new Map(),todo=new Set(units)
     for(const f of units){
      links.set(f,new Set())
     }
     for(const [id,f] of owner)for(const other of neighbors.get(id)){
      const g=owner.get(other)
      if(g&&f!==g&&!p.teachers.some(e=>e.from[0]===id&&e.to[0]===other||e.to[0]===id&&e.from[0]===other))links.get(f).add(g)
     }
     const degree=f=>links.get(f).size
     let next=units.slice().sort((a,b)=>degree(a)-degree(b))[0]
     units.length=0
     while(todo.size){
      todo.delete(next);units.push(next)
      next=[...links.get(next)].filter(g=>todo.has(g)).sort((a,b)=>degree(a)-degree(b))[0]||todo.values().next().value
     }
    }
    // Place each free mentor next to the household with the most pupils.
    // The parents stay centered over their own children.
    const mentors=new Map(),assigned=new Set()
    if(options.adjacentMentors){
     const household=new Map()
     for(const unit of units)for(const e of unit.children)household.set(e.to[0],unit)
     for(const id of upper){
      if(sources.includes(id))continue
      const votes=new Map()
      for(const edge of p.teachers)if(edge.from[0]===id){
       const unit=household.get(edge.to[0])
       if(unit)votes.set(unit,(votes.get(unit)||0)+1)
      }
      const best=[...votes].sort((a,b)=>b[1]-a[1])[0]?.[0]
      if(!best)continue
      if(!mentors.has(best))mentors.set(best,[])
      mentors.get(best).push(id)
      assigned.add(id)
     }
    }
    for(const f of units){
     const parents=upper.filter(id=>f.parents.includes(id))
     const kids=lower.filter(id=>f.children.some(e=>e.to[0]===id))
     const width=Math.max(size(parents),size(kids))
     rowAt(parents,x+snap((width-size(parents))/2),0,h0)
     rowAt(kids,x+snap((width-size(kids))/2),y1,h1)
     x+=width+gap
     const local=mentors.get(f)
     if(local){
      rowAt(local,x,0,h0)
      x+=size(local)+gap
     }
    }
    const above=upper.filter(id=>!sources.includes(id)&&!assigned.has(id)),below=lower.filter(id=>!targets.includes(id))
    rowAt(above,x,0,h0);rowAt(below,x,y1,h1)
    packs.push({w:x+Math.max(size(above),size(below)),h:y1+h1,items:ids.map(id=>all.get(id)),hasSeniority})
    continue
   }
  }
  const widths=rows.map(row=>row.reduce((n,id)=>n+all.get(id).w+gap,0)-gap)
  const w=Math.max(...widths)
  let y=0
  rows.forEach((row,i)=>{
   const h=ceil(Math.max(...row.map(id=>all.get(id).h))/2)*2
   let x=snap((w-widths[i])/2)
   // Keep a single child directly beneath its unnamed parent, not the sibling pair.
   if(i>0&&row.length===1){
    const parents=p.edges.filter(e=>(child(e)||e.kind==='bridge')&&e.to[0]===row[0]).flatMap(e=>e.from)
    const parent=all.get(parents[0])
    if(parents.length===1&&['unknown','gap'].includes(parent?.kind)&&rows[i-1].includes(parent.id)){
     x=Math.max(0,Math.min(w-widths[i],parent.x+(parent.w-widths[i])/2))
    }
   }
   if(channelMode&&i+1<rows.length&&rows[i+1].length>=row.length&&row.length>1){
    const below=new Map()
    let nextX=snap((w-widths[i+1])/2)
    for(const id of rows[i+1]){
     below.set(id,nextX+all.get(id).w/2)
     nextX+=all.get(id).w+gap
    }
    let bound=0
    const offsets=new Map()
    for(const id of row){
     const family=p.families.find(f=>f.parents.includes(id)&&f.children.every(e=>below.has(e.to[0])))
     if(!family||family.parents.length!==2)continue
     const children=family.children.map(e=>below.get(e.to[0]))
     const mid=snap((Math.min(...children)+Math.max(...children))/2)
     const first=row.indexOf(id)<row.indexOf(family.parents.find(a=>a!==id))
     offsets.set(id,first?mid-gap/2-all.get(id).w:mid+gap/2)
    }
    if(row.every(id=>{
     const left=offsets.get(id)
     if(left===undefined||left<bound)return false
     bound=left+all.get(id).w+gap
     return bound-gap<=w
    })){
     for(const id of row){
      const b=all.get(id)
      b.x=offsets.get(id);b.y=y+(h-b.h)/2;b.rank=rank.get(id)
     }
     y+=h+ceil(512*(options.spacing||1))
     return
    }
   }
   for(const id of row){
    const b=all.get(id)
    b.x=x;b.y=y+(h-b.h)/2;b.rank=rank.get(id)
    x+=b.w+gap
   }
   y+=h+(i===rows.length-1?0:ceil((p.dense?352:simpleFamily?176:channelMode?512:frameTeacher?432:options.strategy?240:288)*(options.spacing||1)))
  })
  packs.push({w,h:y,items:ids.map(id=>all.get(id)),hasSeniority})
 }
 function frameTree(n){
  const f={...n,x:0,y:0,collapsed:p.closed.has(n.id)}
  frames.push(f);all.set(n.id,f)
  const items=[f]
  const members=boxes.filter(b=>p.contained.get(b.id)?.to[0]===n.id)
  const children=(byParent.get(n.id)||[]).map(frameTree)
  const internal=members.some(b=>p.edges.some(e=>e.from.includes(b.id)&&e.to.some(id=>members.some(m=>m.id===id))))
  const inset=internal?64:24,header=48,branchGap=32
  const cardGap=internal?96:32
  const count=members.length,external=Math.max(0,(extra.get(f.id)||0)-count)
  const label=ceil((measure?measure(n.name,16):Array.from(n.name).length*12)+32)
  const minWidth=Math.max(144,label,ceil(external*24),...children.map(c=>c.w+2*inset))
  const grid=(cols)=>{
   const widths=Array(cols).fill(0),heights=[]
   for(let i=0;i<count;i++){
    const b=members[i],row=Math.floor(i/cols)
    widths[i%cols]=Math.max(widths[i%cols],b.w)
    heights[row]=Math.max(heights[row]||0,b.h)
   }
   const extent=sizes=>sizes.reduce((a,b)=>a+b,0)+Math.max(0,sizes.length-1)*cardGap
   return {cols,widths,heights,w:extent(widths),h:extent(heights)}
  }
  // Try compact card grids and wider rows that fit adjacent branches.
  const base=Math.max(1,Math.ceil(Math.sqrt(count)))
  const candidates=new Set([base,Math.max(1,base-1),Math.min(base+1,Math.max(1,count))])
  const ordered=children.slice().sort((a,b)=>b.h-a.h||b.w-a.w)
  const widest=children.map(c=>c.w).sort((a,b)=>b-a)
  const spans=[minWidth]
  if(widest.length>1){
   spans.push(widest[0]+widest[1]+branchGap+2*inset,2*widest[0]+branchGap+2*inset)
   spans.push(ceil(Math.sqrt(children.reduce((a,c)=>a+(c.w+branchGap)*(c.h+branchGap),0)))+2*inset)
  }
  let best
  for(const cols of candidates){
   const g=grid(cols)
   for(const width of new Set(spans.map(w=>ceil(Math.max(w,g.w+2*inset,minWidth))))){
    // Store the first available y for each strip, including a routing lane.
    const skyline=new Array(Math.floor((width-2*inset+branchGap)/unit)).fill(0)
    const placements=[]
    let depth=0
    for(const tree of ordered){
     const span=Math.ceil((tree.w+branchGap)/unit)
     let top=Infinity,left=0
     for(let i=0;i+span<=skyline.length;i++){
      let y=0
      for(let j=i;j<i+span&&y<top;j++)y=Math.max(y,skyline[j])
      if(y<top){top=y;left=i}
      if(!top)break
     }
     skyline.fill(top+tree.h+branchGap,left,left+span)
     placements.push({tree,left:left*unit,top})
     depth=Math.max(depth,top+tree.h)
    }
    const body=g.h+depth+(count&&depth?branchGap:0)
    const height=Math.max(body?ceil(header+body+inset):64,ceil(external*10)+48)
    const score=width*height+.32*(width-height)**2
    if(!best||score<best.score)best={g,width,height,placements,score}
   }
  }
  const {g,width,height,placements}=best
  f.w=width;f.h=height

  let y=header
  for(let row=0;row<g.heights.length;row++){
   let x=inset
   for(let col=0;col<g.cols;col++){
    const b=members[row*g.cols+col]
    if(!b)break
    b.roleIds=[p.contained.get(b.id).id]
    b.x=x+(g.widths[col]-b.w)/2;b.y=y+(g.heights[row]-b.h)/2
    items.push(b);x+=g.widths[col]+cardGap
   }
   y+=g.heights[row]+(row<g.heights.length-1?cardGap:0)
  }
  for(const {tree,left,top} of placements)for(const b of tree.items){
   b.x+=inset+left;b.y+=y+(count?branchGap:0)+top;items.push(b)
  }
  return {w:f.w,h:f.h,items}
 }
 for(const f of byParent.get('')||[])packs.push(frameTree(f))
 // A component is an indivisible packing unit. Spatial costs are evaluated at
 // the actual connector coordinates, not the bounding box centers.
 const owner=new Map(),links=[]
 packs.forEach((pack,i)=>pack.items.forEach(item=>owner.set(item.id,i)))
 for(const e of p.edges)for(const from of e.from)for(const to of e.to){
  if(owner.get(from)===owner.get(to)||!all.has(from)||!all.has(to))continue
  links.push({a:owner.get(from),b:owner.get(to),u:all.get(from),v:all.get(to),weight:e.kind==='teach'?3:1})
 }
 const framePacks=packs.flatMap((pack,i)=>pack.items.some(b=>frameIDs.has(b.id))?[i]:[])
 const outer=packs.map((_,i)=>i).filter(i=>!framePacks.includes(i))
 const packNeighbors=new Map(outer.map(i=>[i,new Set()]))
 const units=new Map()
 for(const {a,b,u,v} of links){
  if(packNeighbors.has(a)&&packNeighbors.has(b)){
   packNeighbors.get(a).add(b)
   packNeighbors.get(b).add(a)
  }else if(packNeighbors.has(a)&&frameIDs.has(v.id)){
   if(!units.has(a))units.set(a,[])
   units.get(a).push({frame:b,node:u,target:v})
  }
 }
 function socialWalk(){
  const order=[],unused=new Set(outer)
  const fewest=(i,j)=>packNeighbors.get(i).size-packNeighbors.get(j).size||i-j
  while(unused.size){
   const prior=order.at(-1)
   const candidates=[...(packNeighbors.get(prior)||[])].filter(i=>unused.has(i))
   const next=(candidates.length?candidates:[...unused]).sort(fewest)[0]
   unused.delete(next);order.push(next)
  }
  return order
 }
 // Two vertical margins may host long organization frames. A branch inherits
 // space only when it is the sole child and the frame contains no people.
 function spine(){
  if(!framePacks.length||framePacks.length>2||units.size<3||outer.length>48)return
  for(const i of framePacks){
   const items=packs[i].items
   if(items.length>2||items.some(n=>!frameIDs.has(n.id)))return
  }
  const walk=socialWalk(),coords=[]
  const left=framePacks[0],right=framePacks[1]
  const x=160+packs[left].w+144
  const widest=Math.max(...outer.map(i=>packs[i].w))
  let y=272
  const lanes=[y,y]
  const paired=strategy===8&&right!==undefined
  for(const i of walk){
   const g=packs[i],link=units.get(i)?.[0]
   if(link&&!g.hasSeniority){
    const toLeft=link.frame===left
    const family=p.families.find(f=>f.parents.includes(link.node.id)&&f.parents.length===2)
    const cx=family?family.parents.reduce((sum,id)=>sum+center(all.get(id))/2,0):center(link.node)
    if((toLeft&&cx>g.w/2)||(!toLeft&&cx<g.w/2)){
     for(const b of g.items)b.x=g.w-b.w-b.x
    }
   }
   if(link&&!g.hasSeniority){
    const row=g.items.filter(o=>o.rank===link.node.rank)
    const partners=row.filter(o=>p.families.some(f=>f.parents.includes(o.id)&&f.parents.includes(link.node.id)))
    if(partners.length===2&&Math.abs(center(partners[0])-center(partners[1]))<[...partners].reduce((s,b)=>s+b.w/2,130)){
     const edge=partners.sort((a,b)=>a.x-b.x)[link.frame===left?0:1]
     if(edge!==link.node){
      const lo=Math.min(link.node.x,edge.x),hi=Math.max(link.node.x+link.node.w,edge.x+edge.w)
      if(link.frame===left){link.node.x=lo;edge.x=hi-edge.w}
      else{link.node.x=hi-link.node.w;edge.x=lo}
     }
    }
   }
   const col=paired&&link?.frame===right?1:0
   if(paired&&!g.hasSeniority){
    const adjacent=links.filter(edge=>edge.a===i&&packNeighbors.has(edge.b)||edge.b===i&&packNeighbors.has(edge.a))
    const partner=adjacent.find(edge=>units.get(edge.a===i?edge.b:edge.a)?.[0]?.frame!==link?.frame&&
      walk.indexOf(edge.a===i?edge.b:edge.a)>>1===walk.indexOf(i)>>1)
    if(partner){
     const item=partner.a===i?partner.u:partner.v
     const row=g.items.filter(o=>o.rank===item.rank).sort((a,b)=>a.x-b.x)
     if(row.length===2&&row[col]===item){
      const [a,b]=row
      const x0=a.x,x1=b.x+b.w
      a.x=x1-a.w;b.x=x0
     }
    }
   }
   if(paired&&!g.hasSeniority&&options.pass%4===3){
    const top=g.items.filter(b=>b.rank===0)
    const teachers=new Set(p.teachers.map(e=>e.from[0]))
    if(top.some(b=>teachers.has(b.id)))for(const b of top)b.x=g.w-b.x-b.w
   }
   coords[i]=[x+snap((widest-g.w)/2)+col*(widest+128),lanes[col]]
   lanes[col]+=g.h+128
   y=Math.max(...lanes)
  }
  for(const i of framePacks){
   const g=packs[i];coords[i]=[i===left?160:x+widest+144+(paired?widest+128:0),128]
   g.h=y-144
   for(const b of g.items)b.h=g.h-b.y-(b.parent?64:0)
  }
  return coords
 }
 const target=frameTeacher?packs.reduce((s,g)=>s+g.w+192,0):Math.max(...packs.map(g=>g.w),Math.sqrt(packs.reduce((s,g)=>s+(g.w+160)*(g.h+160),0)*1.8))
 const strategy=options.strategy||0
 const packIds=packs.map((_,i)=>i)
 const teacherGroup=g=>frameTeacher&&g.items.some(b=>b.roleIds)
 packIds.sort((a,b)=>Number(teacherGroup(packs[b]))-Number(teacherGroup(packs[a]))||packs[b].h-packs[a].h||packs[b].w-packs[a].w)
 if(strategy>=7)packIds.splice(0,packIds.length,...framePacks,...socialWalk())
 function pack(order){
  const coords=[],gap=strategy?128:192
  let x=160,y=160,band=0
  const limit=target*[1,1.1,1.45,.86,1.85,1.22,1.1,1.32,1.7,1.22,1.6][strategy]
  for(const i of order){
   const g=packs[i]
   if(x>160&&x+g.w>limit+160){x=160;y+=band+gap;band=0}
   coords[i]=[x,y];x+=g.w+gap;band=Math.max(band,g.h)
  }
  return coords
 }
 function packingCost(ids){
  const points=pack(ids)
  let total=0
  for(const {a,b,u,v,weight} of links){
   const dx=points[a][0]+center(u)-points[b][0]-center(v)
   const dy=points[a][1]+middle(u)-points[b][1]-middle(v)
   total+=(Math.abs(dx)+Math.abs(dy)+.00025*(dx*dx+dy*dy))*weight
  }
  return total
 }
 if(strategy<11&&strategy&&strategy!==6&&strategy!==8&&links.length&&packs.length<=72){
  let best=packingCost(packIds)
  for(let pass=0;pass<4;pass++){
   let saved=null,prior=best
   for(let i=0;i<packIds.length;i++)for(let j=i+1;j<packIds.length;j++){
    if(teacherGroup(packs[packIds[i]])||teacherGroup(packs[packIds[j]]))continue
    const trial=packIds.slice()
    if((pass+strategy)%2)trial.splice(j,0,...trial.splice(i,1))
    else [trial[i],trial[j]]=[trial[j],trial[i]]
    const value=packingCost(trial)
    if(value<best){best=value;saved=trial}
   }
   if(!saved||prior-best<1)break
   packIds.splice(0,packIds.length,...saved)
  }
 }
 // Place each rigid family or teaching unit beside the units it connects to.
 function neighborhood(){
  const origins=[],placed=[],pending=new Set(packIds)
  const adj=packs.map(()=>[])
  for(const {a,b,u,v,weight} of links){
   adj[a].push({other:b,u,v,weight});adj[b].push({other:a,u:v,v:u,weight})
  }
  const profile=neighborhoodProfiles[strategy]
  const gap=(profile?.gap??(strategy%2?128:192))+(p.dense?160:0)
  const aspect=profile?.aspect??1.45
  let left=0,right=0,top=0,bottom=0
  while(pending.size){
   const priority=i=>adj[i].reduce((n,l)=>n+(origins[l.other]?20:1)*l.weight,0)
   const i=[...pending].sort((a,b)=>priority(b)-priority(a)||packs[b].w-packs[a].w)[0]
   pending.delete(i)
   position(i)
  }
  // Pull connected units toward their actual attachment points. Gradually
  // introduce clearance, then resolve residual overlaps on the placement grid.
  if(p.dense&&packs.length<=180&&strategy>=15){
   const units=packs.map((g,i)=>({i,w:g.w,h:g.h,x:origins[i][0],y:origins[i][1],dx:0,dy:0}))
   const loops=180
   for(let k=0;k<loops;k++){
    const t=k/loops
    for(const o of units){o.dx=0;o.dy=0}
    for(const {a,b,u,v,weight} of links){
     const A=units[a],B=units[b]
     const x=B.x+center(v)-A.x-center(u),y=B.y+middle(v)-A.y-middle(u)
     const spring=.075*(1-t)*weight
     A.dx+=x*spring;A.dy+=y*spring;B.dx-=x*spring;B.dy-=y*spring
    }
    for(const o of units){
     const mass=Math.sqrt(Math.max(1,adj[o.i].length))
     o.x+=Math.max(-96,Math.min(96,o.dx/mass));o.y+=Math.max(-96,Math.min(96,o.dy/mass))
    }
    const space=gap*Math.min(1,t*2)
    for(let iter=0;iter<3;iter++)for(const A of units)for(let j=0;j<A.i;j++){
     const B=units[j],dx=A.x+A.w/2-B.x-B.w/2,dy=A.y+A.h/2-B.y-B.h/2
     const w=(A.w+B.w)/2+space-Math.abs(dx),h=(A.h+B.h)/2+space-Math.abs(dy)
     if(w<=0||h<=0)continue
     const f=Math.sqrt(1+adj[A.i].length),g=Math.sqrt(1+adj[j].length),ratio=g/(f+g)
     if(w<h){const d=dx<0?-w:w;A.x+=d*ratio;B.x-=d*(1-ratio)}
     else{const d=dy<0?-h:h;A.y+=d*ratio;B.y-=d*(1-ratio)}
    }
   }
   placed.length=0
   units.sort((a,b)=>adj[b.i].length-adj[a.i].length)
   for(const o of units){
    let best=Infinity,x=0,y=0
    const test=(u,v)=>{
     u=snap(u);v=snap(v)
     const d=(u-o.x)**2+(v-o.y)**2
     if(d>=best||placed.some(b=>u<b.x+b.w+gap&&u+o.w+gap>b.x&&v<b.y+b.h+gap&&v+o.h+gap>b.y))return
     x=u;y=v;best=d
    }
    test(o.x,o.y)
    for(const b of placed){
     test(b.x-gap-o.w,o.y);test(b.x+b.w+gap,o.y)
     test(o.x,b.y-gap-o.h);test(o.x,b.y+b.h+gap)
    }
    origins[o.i]=[x,y]
    placed.push({id:o.i,x,y,w:o.w,h:o.h})
   }
  }
  // Revisit early choices once all neighbors have coordinates. Move a whole
  // pack at a time, keeping internal ranks and organization bounds intact.
  if((profile?.passes||p.dense)&&packs.length<=(p.dense?120:80)&&links.length<=(p.dense?320:200)){
   const order=placed.map(o=>o.id)
   for(let pass=0;pass<(profile?.passes||2);pass++){
    let changed=false
    for(const i of order.reverse()){
     if(!adj[i].length)continue
     const old=origins[i]
     placed.splice(placed.findIndex(o=>o.id===i),1)
     origins[i]=null
     left=Math.min(...placed.map(o=>o.x));right=Math.max(...placed.map(o=>o.x+o.w))
     top=Math.min(...placed.map(o=>o.y));bottom=Math.max(...placed.map(o=>o.y+o.h))
     position(i,old)
     if(dist(old,origins[i]))changed=true
    }
    if(!changed)break
   }
  }
  function position(i,old){
   const g=packs[i],near=adj[i].filter(l=>origins[l.other])
   // Use straight segments as a cheap crossing estimate while placing
   // packs. The router audits the actual orthogonal paths afterward.
   const existing=(p.dense||profile?.crossingPenalty)&&links.length<=360
    ? links.filter(({a,b})=>origins[a]&&origins[b]).map(({a,b,u,v})=>({
     a,b,ax:origins[a][0]+center(u),ay:origins[a][1]+middle(u),
     bx:origins[b][0]+center(v),by:origins[b][1]+middle(v)
    }))
    : []
   let best=Infinity,point=[0,0]
   function consider(x,y){
    x=Math.round(x/16)*16;y=Math.round(y/16)*16
    if(placed.some(o=>x<o.x+o.w+gap&&x+g.w+gap>o.x&&y<o.y+o.h+gap&&y+g.h+gap>o.y))return
    const w=Math.max(right,x+g.w)-Math.min(left,x),h=Math.max(bottom,y+g.h)-Math.min(top,y)
    let cost=(w+aspect*h)*.6+Math.abs(w-aspect*h)*.32
    for(const {other,u,v,weight} of near){
     const [ox,oy]=origins[other]
     const ax=x+center(u),ay=y+middle(u),bx=ox+center(v),by=oy+middle(v)
     cost+=weight*(Math.abs(ax-bx)+Math.abs(ay-by))
     for(const segment of existing){
      if(segment.a===other||segment.b===other)continue
      const {ax:cx,ay:cy,bx:dx,by:dy}=segment
      if(orientation(ax,ay,bx,by,cx,cy)*orientation(ax,ay,bx,by,dx,dy)<0&&
       orientation(cx,cy,dx,dy,ax,ay)*orientation(cx,cy,dx,dy,bx,by)<0)cost+=p.dense?2400:profile.crossingPenalty
     }
    }
    if(cost<best){best=cost;point=[x,y]}
   }
   if(old)consider(...old)
   for(const o of placed){
    for(const x of [o.x,o.x+o.w-g.w,o.x+(o.w-g.w)/2]){
     consider(x,o.y-gap-g.h);consider(x,o.y+o.h+gap)
    }
    for(const y of [o.y,o.y+o.h-g.h,o.y+(o.h-g.h)/2]){
     consider(o.x-gap-g.w,y);consider(o.x+o.w+gap,y)
    }
   }
   // Matching connector coordinates can yield a straight route between
   // neighboring packs. Keep the family, teaching and branch layouts rigid.
   if(profile)for(const {other,u,v} of near){
    const [ox,oy]=origins[other],o=packs[other]
    const alignX=ox+center(v)-center(u),alignY=oy+middle(v)-middle(u)
    consider(alignX,oy-gap-g.h);consider(alignX,oy+o.h+gap)
    consider(ox-gap-g.w,alignY);consider(ox+o.w+gap,alignY)
   }
   if(placed.length)consider(right+gap+16,top)
   const [x,y]=origins[i]=point
   placed.push({id:i,x,y,w:g.w,h:g.h})
   left=Math.min(x,left);right=Math.max(x+g.w,right);top=Math.min(y,top);bottom=Math.max(y+g.h,bottom)
  }
  if(p.dense&&strategy>=25&&packs.length<=160&&links.length<=360){
   // Optimize entire family/organization units. Endpoints stay attached to
   // their actual cards, even when a unit spans several generations.
   const segments=links.map(({a,b,u,v})=>({a,b,ax:center(u),ay:middle(u),bx:center(v),by:middle(v)}))
   const incident=packs.map((_,i)=>segments.filter(s=>s.a===i||s.b===i))
   const fixed=packs.map((_,i)=>segments.filter(s=>s.a!==i&&s.b!==i))
   let seed=strategy*31337
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const xy=origins.map(pos=>pos.slice())
   function estimate(i,x,y){
    let score=0
    for(const e of incident[i]){
     const rev=e.b===i,j=rev?e.a:e.b
     const ax=x+(rev?e.bx:e.ax),ay=y+(rev?e.by:e.ay)
     const bx=xy[j][0]+(rev?e.ax:e.bx),by=xy[j][1]+(rev?e.ay:e.by)
     const dx=bx-ax,dy=by-ay
     score+=Math.abs(dx)+Math.abs(dy)+.45*Math.min(Math.abs(dx),Math.abs(dy))
     for(const f of fixed[i]){
      const cx=xy[f.a][0]+f.ax,cy=xy[f.a][1]+f.ay
      const ex=xy[f.b][0]+f.bx,ey=xy[f.b][1]+f.by
      if(Math.max(ax,bx)<=Math.min(cx,ex)||Math.min(ax,bx)>=Math.max(cx,ex)||
         Math.max(ay,by)<=Math.min(cy,ey)||Math.min(ay,by)>=Math.max(cy,ey))continue
      if(orientation(ax,ay,bx,by,cx,cy)*orientation(ax,ay,bx,by,ex,ey)<0&&
         orientation(cx,cy,ex,ey,ax,ay)*orientation(cx,cy,ex,ey,bx,by)<0)score+=3400
     }
    }
    return score
   }
   const n=packs.length,steps=n*170,clearance=strategy>=28?208:144
   for(let k=0;k<steps;k++){
    const i=Math.floor(random()*n),g=packs[i],t=1-k/steps
    if(!incident[i].length)continue
    const [x,y]=xy[i],radius=320+2300*t
    let u=snap(x+radius*(2*random()-1)),v=snap(y+radius*(2*random()-1))
    if(random()<.22){
     const link=adj[i][Math.floor(random()*adj[i].length)],o=xy[link.other]
     if(random()<.5)u=snap(o[0]+center(link.v)-center(link.u))
     else v=snap(o[1]+middle(link.v)-middle(link.u))
    }
    if(u<left-256||u+g.w>right+256||v<top-256||v+g.h>bottom+256)continue
    let valid=true
    for(let j=0;j<n;j++)if(j!==i){
     const [a,b]=xy[j]
     if(u<a+packs[j].w+clearance&&u+g.w+clearance>a&&v<b+packs[j].h+clearance&&v+g.h+clearance>b){valid=false;break}
    }
    if(!valid)continue
    const delta=estimate(i,u,v)-estimate(i,x,y)
    if(delta<=0||random()<Math.exp(-delta/(1200*t*t)))xy[i]=[u,v]
   }
   for(let i=0;i<n;i++)origins[i]=xy[i]
   left=Math.min(...xy.map(a=>a[0]));top=Math.min(...xy.map(a=>a[1]))
  }
  return origins.map(([x,y])=>[x-left+160,y-top+160])
 }
 const origins=(strategy>=11&&neighborhood())||((strategy===6||strategy===8)&&spine())||pack(packIds)
 for(const [i,g] of packs.entries()){
  const [x,y]=origins[i]
  for(const b of g.items){b.x+=x;b.y+=y}
 }
 return {strategy,variant:options.variant,boxes,frames,all,siblingOrder,
  levelOrder:arcs.map(([upper,lower])=>{
   const a=all.get(upper),b=all.get(lower)
   return [upper,lower,Math.min(160,b.y-a.y-a.h)]
  }).filter(([, ,gap])=>gap>0),width:Math.max(256,...[...all.values()].map(b=>b.x+b.w))+160,height:(channelMode?32*p.groups.filter(es=>es[0].kind==="role").length:0)+Math.max(160,...[...all.values()].map(b=>b.y+b.h))+160}
}
C.place=place
})(globalThis.CRD??={})

