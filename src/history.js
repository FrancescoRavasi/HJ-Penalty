import { STATIONS, PENALTY_COUNT, PENALTY_SECONDS } from './penalty.js'

export const RECORD_VERSION = 2
export function hasPenalty(item) {
  const valid = (value, limits) => Number.isInteger(value) && value >= limits.min && value <= limits.max && (value - limits.min) % limits.step === 0
  return item.schemaVersion === RECORD_VERSION && STATIONS.includes(item.station) && valid(item.penaltyCount, PENALTY_COUNT) && valid(item.penaltySeconds, PENALTY_SECONDS)
}
const db = new Promise((resolve,reject)=>{const r=indexedDB.open('scan-send-history',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
db.catch(()=>{})
async function tx(mode,fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('items',mode);let result;t.oncomplete=()=>resolve(result);t.onerror=t.onabort=()=>reject(t.error||new Error('Database non disponibile'));fn(t.objectStore('items'),v=>result=v)})}
export const list=()=>tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.date-a.date))})
export const remove=id=>tx('readwrite',s=>s.delete(id))
export const clear=()=>tx('readwrite',s=>s.clear())
export const save=(item,limit,replace)=>tx('readwrite',s=>{if(replace)s.delete(replace);s.put(item);const r=s.getAll();r.onsuccess=()=>r.result.sort((a,b)=>b.date-a.date).slice(limit).forEach(x=>s.delete(x.id))})
export const trim=limit=>tx('readwrite',s=>{const r=s.getAll();r.onsuccess=()=>r.result.sort((a,b)=>b.date-a.date).slice(limit).forEach(x=>s.delete(x.id))})
export const mark=(id,channel)=>tx('readwrite',s=>{const r=s.get(id);r.onsuccess=()=>{if(r.result)s.put({...r.result,lastShare:Date.now(),channel})}})
export function csv(items){const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+\-@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';return '\ufeff'+[['ID','Data','Formato','Codice','Messaggio','Immagine','Ultima richiesta','Canale','Versione struttura','Stazione','Numero penalità','Tempo penalità (s)'],...items.map(x=>[x.id,new Date(x.date).toISOString(),x.format,x.text,x.message,x.image?x.id+'.jpg':'',x.lastShare?new Date(x.lastShare).toISOString():'',x.channel,x.schemaVersion,hasPenalty(x)?x.station:'',hasPenalty(x)?x.penaltyCount:'',hasPenalty(x)?x.penaltySeconds:''])].map(r=>r.map(cell).join(';')).join('\r\n')}

// Do not evict the original (or any other record) when saving a recovered acquisition.
export async function saveRecovered(item,limit){
  const d=await db
  return new Promise((resolve,reject)=>{
    const t=d.transaction('items','readwrite'), store=t.objectStore('items')
    let full=false
    t.oncomplete=()=>resolve()
    t.onabort=t.onerror=()=>reject(full?new Error('Storico pieno: aumenta il limite o libera spazio.'):t.error||new Error('Salvataggio non riuscito'))
    const r=store.count()
    r.onsuccess=()=>{if(r.result>=limit){full=true;t.abort()}else store.add(item)}
  })
}
