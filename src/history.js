import { legacyFamilies, nextRevision } from './revisions.js'
import { STATIONS, PENALTY_COUNT, PENALTY_SECONDS } from './penalty.js'

export const RECORD_VERSION = 2
export function hasPenalty(item) {
  const valid = (value, limits) => Number.isInteger(value) && value >= limits.min && value <= limits.max && (value - limits.min) % limits.step === 0
  return item.schemaVersion === RECORD_VERSION && STATIONS.includes(item.station) && valid(item.penaltyCount, PENALTY_COUNT) && valid(item.penaltySeconds, PENALTY_SECONDS)
}
const db = new Promise((resolve,reject)=>{const r=indexedDB.open('scan-send-history',2);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('items'))d.createObjectStore('items',{keyPath:'id'});if(!d.objectStoreNames.contains('families'))d.createObjectStore('families',{keyPath:'rootId'});const t=r.transaction,items=t.objectStore('items'),families=t.objectStore('families'),q=items.getAll();q.onsuccess=()=>{for(const group of legacyFamilies(q.result)){for(const item of group.items)items.put(item);families.put({rootId:group.rootId,lastRevision:group.lastRevision})}}};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};r.onerror=()=>reject(r.error)})
db.catch(()=>{})
async function tx(mode,fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('items',mode);let result;t.oncomplete=()=>resolve(result);t.onerror=t.onabort=()=>reject(t.error||new Error('Database non disponibile'));fn(t.objectStore('items'),v=>result=v)})}
export const list=()=>tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.date-a.date))})
export const remove=id=>tx('readwrite',s=>s.delete(id))
export const clear=()=>tx('readwrite',s=>s.clear())
export const save=(item,limit,replace)=>tx('readwrite',s=>{if(replace)s.delete(replace);s.put(item);const r=s.getAll();r.onsuccess=()=>r.result.sort((a,b)=>b.date-a.date).slice(limit).forEach(x=>s.delete(x.id))})
export const trim=limit=>tx('readwrite',s=>{const r=s.getAll();r.onsuccess=()=>r.result.sort((a,b)=>b.date-a.date).slice(limit).forEach(x=>s.delete(x.id))})
export const get=id=>tx('readonly',(s,done)=>{const r=s.get(id);r.onsuccess=()=>done(r.result)})
export const updateImage=(id,image)=>tx('readwrite',s=>{const r=s.get(id);r.onsuccess=()=>{if(r.result)s.put({...r.result,image})}})
export const mark=(id,channel)=>tx('readwrite',s=>{const r=s.get(id);r.onsuccess=()=>{if(r.result)s.put({...r.result,lastShare:Date.now(),channel})}})
export function csv(items){const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+\-@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';return '\ufeff'+[['ID','Data','Formato','Codice','Messaggio','Immagine','Ultima richiesta','Canale','Versione struttura','Stazione','Numero penalità','Tempo penalità (s)'],...items.map(x=>[x.id,new Date(x.date).toISOString(),x.format,x.text,x.message,x.image?x.id+'.jpg':'',x.lastShare?new Date(x.lastShare).toISOString():'',x.channel,x.schemaVersion,hasPenalty(x)?x.station:'',hasPenalty(x)?x.penaltyCount:'',hasPenalty(x)?x.penaltySeconds:''])].map(r=>r.map(cell).join(';')).join('\r\n')}

// Allocate the index and save both records in a single transaction.
export async function saveRecovered(item,limit,source){
  const d=await db
  return new Promise((resolve,reject)=>{
    const t=d.transaction(['items','families'],'readwrite'), store=t.objectStore('items'), families=t.objectStore('families')
    let failure, saved
    t.oncomplete=()=>resolve(saved)
    t.onabort=t.onerror=()=>reject(failure||t.error||new Error('Salvataggio non riuscito'))
    const abort=message=>{failure=new Error(message);t.abort()}
    const r=store.getAll()
    r.onsuccess=()=>{
      const items=r.result, parent=items.find(x=>x.id===item.parentId)
      if(!parent && (!source || source.id!==item.parentId))return abort('Acquisizione di origine non valida.')
      if(items.length>=limit)return abort('Storico pieno: aumenta il limite o libera spazio.')
      const origin=parent||source, rootId=origin.rootId||origin.id, q=families.get(rootId)
      q.onsuccess=()=>{
        try{
          const result=nextRevision(origin,item,q.result,items)
          if(parent&&result.original)store.put(result.original)
          store.add(result.item);families.put(result.family);saved=result.item
        }catch(e){abort(e.message)}
      }
    }
  })
}

export async function snapshot(){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction(['items','families'],'readonly'),a=t.objectStore('items').getAll(),b=t.objectStore('families').getAll();t.oncomplete=()=>resolve({items:a.result,families:b.result});t.onabort=t.onerror=()=>reject(t.error||Error('Lettura backup fallita'))})}
// Compare the exact snapshot again inside the write transaction; abort on concurrent changes.
export async function applyBackup(plan,expected){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction(['items','families'],'readwrite'),s=t.objectStore('items'),f=t.objectStore('families'),a=s.getAll(),b=f.getAll();let failure; t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(failure||t.error||Error('Importazione annullata'));let ready=0;const check=()=>{if(++ready!==2)return;const sig=v=>JSON.stringify(v.map(x=>({...x,image:x.image?{size:x.image.size,type:x.image.type}:null})));if(sig(a.result)!==sig(expected.items)||sig(b.result)!==sig(expected.families)){failure=Error('Storico cambiato: ripetere importazione');t.abort();return}try{s.clear();f.clear();for(const x of plan.items)s.add(x);for(const x of plan.families)f.add(x)}catch(e){failure=e;t.abort()}};a.onsuccess=b.onsuccess=check})}
