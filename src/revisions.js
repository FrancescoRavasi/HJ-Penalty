// Migrate G2 parent links deterministically, without changing acquisition payloads.
export function legacyFamilies(items) {
  const byId = new Map(items.map(x => [x.id, x])), groups = new Map()
  for (const item of items) {
    if (!item.parentId) continue
    let root = item, seen = new Set()
    while (root.parentId && byId.has(root.parentId) && !seen.has(root.id)) {
      seen.add(root.id); root = byId.get(root.parentId)
    }
    if (seen.has(root.id)) throw new Error('Riferimenti ciclici nello storico')
    const rootId = root.parentId || root.id
    if (!groups.has(rootId)) groups.set(rootId, new Map())
    const group = groups.get(rootId)
    group.set(item.id,item); group.set(root.id,root)
  }
  return [...groups].map(([rootId,group]) => {
    const pending = [...group.values()].sort((a,b)=>a.date-b.date || a.id.localeCompare(b.id)), ordered=[]
    while(pending.length){
      const i=pending.findIndex(x=>!pending.some(y=>y.id===x.parentId))
      if(i<0)throw new Error('Riferimenti ciclici nello storico')
      ordered.push(pending.splice(i,1)[0])
    }
    // Missing ancestors have no recoverable historical index; reserve index 1.
    const offset=group.has(rootId)?0:1
    return {rootId,items:ordered.map((x,i)=>({...x,rootId,revision:i+1+offset})),lastRevision:ordered.length+offset}
  })
}
export function nextRevision(parent,item,family,items) {
  const rootId=parent.rootId||parent.id
  const max=Math.max(1,family?.lastRevision||0,parent.revision||0,...items.filter(x=>x.rootId===rootId).map(x=>x.revision||0))
  if(!Number.isSafeInteger(max)||max>=Number.MAX_SAFE_INTEGER)throw new Error('Indice revisione non valido')
  return {original:parent.revision?null:{...parent,rootId,revision:1},item:{...item,rootId,revision:max+1},family:{rootId,lastRevision:max+1}}
}
