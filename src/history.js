const db = new Promise((resolve,reject)=>{const r=indexedDB.open('scan-send-history',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
db.catch(()=>{})
async function tx(mode,fn){const d=await db;return new Promise((resolve,reject)=>{const t=d.transaction('items',mode);let result;t.oncomplete=()=>resolve(result);t.onerror=t.onabort=()=>reject(t.error||new Error('Database non disponibile'));fn(t.objectStore('items'),v=>result=v)})}
export const list=()=>tx('readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.date-a.date))})
export const remove=id=>tx('readwrite',s=>s.delete(id))
export const clear=()=>tx('readwrite',s=>s.clear())
export const save=(item,limit,replace)=>tx('readwrite',s=>{if(replace)s.delete(replace);s.put(item);const r=s.getAll();r.onsuccess=()=>r.result.sort((a,b)=>b.date-a.date).slice(limit).forEach(x=>s.delete(x.id))})
export const trim=limit=>tx('readwrite',s=>{const r=s.getAll();r.onsuccess=()=>r.result.sort((a,b)=>b.date-a.date).slice(limit).forEach(x=>s.delete(x.id))})
export const mark=(id,channel)=>tx('readwrite',s=>{const r=s.get(id);r.onsuccess=()=>{if(r.result)s.put({...r.result,lastShare:Date.now(),channel})}})
export function csv(items){const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+\-@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';return '\ufeff'+[['ID','Data','Formato','Codice','Messaggio','Immagine','Ultima richiesta','Canale'],...items.map(x=>[x.id,new Date(x.date).toISOString(),x.format,x.text,x.message,x.image?x.id+'.jpg':'',x.lastShare?new Date(x.lastShare).toISOString():'',x.channel])].map(r=>r.map(cell).join(';')).join('\r\n')}
