export const capabilities = track => track?.getCapabilities?.() || {}
export const stopCamera = stream => stream?.getTracks().forEach(t=>t.stop())
export const hasTorch = track => { const t=capabilities(track).torch; return t===true || (Array.isArray(t)&&t.includes(true)) }
export async function setTorch(track, enabled){
  if(!hasTorch(track)) throw new Error('Torcia non disponibile.')
  await track.applyConstraints({advanced:[{torch:enabled}]})
  const actual=track.getSettings().torch
  if(typeof actual==='boolean' && actual!==enabled) throw new Error('La torcia non ha accettato il comando.')
  return typeof actual==='boolean'?actual:enabled
}
export async function openCamera(settings, fallback=true){
  if(!navigator.mediaDevices?.getUserMedia) throw new Error('Fotocamera non disponibile. Verificare HTTPS.')
  const base={width:{ideal:1280},height:{ideal:720}}
  const automatic=()=>navigator.mediaDevices.getUserMedia({audio:false,video:{...base,facingMode:{ideal:'environment'}}})
  let stream, warning=''
  try { stream=settings.deviceId?await navigator.mediaDevices.getUserMedia({audio:false,video:{...base,deviceId:{exact:settings.deviceId}}}):await automatic() }
  catch(e){ if(!fallback||!settings.deviceId||!['NotFoundError','OverconstrainedError'].includes(e.name)) throw e; stream=await automatic(); warning='Fotocamera preferita non disponibile: selezione automatica.' }
  const track=stream.getVideoTracks()[0]
  try {
    const c=capabilities(track)
    if(settings.autofocus && c.focusMode?.includes('continuous')) await track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})
    if(c.zoom && Number.isFinite(c.zoom.min)&&Number.isFinite(c.zoom.max)) { let z=Math.max(c.zoom.min,Math.min(c.zoom.max,settings.zoom)); if(c.zoom.step>0) z=Math.min(c.zoom.max,c.zoom.min+Math.round((z-c.zoom.min)/c.zoom.step)*c.zoom.step); await track.applyConstraints({advanced:[{zoom:z}]}).catch(()=>{}) }
    let torch=false
    if(settings.torch&&hasTorch(track)) { try {torch=await setTorch(track,true)} catch {warning += ' Torcia non attivata.'} }
    return {stream,track,torch,warning}
  } catch(e){stopCamera(stream);throw e}
}
