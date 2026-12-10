import {createWorker, PSM} from 'tesseract.js'
export async function recognizeOCR(blob,mode,progress){
  const base=new URL(import.meta.env.BASE_URL,document.baseURI)
  const asset=name=>new URL('ocr/'+name,base).href
  const worker=await createWorker('eng',1,{workerPath:asset('worker.min.js'),corePath:asset('core/'),langPath:asset('lang/'),workerBlobURL:false,logger:m=>progress?.(m.status+' '+Math.round((m.progress||0)*100)+'%')})
  try{await worker.setParameters({tessedit_char_whitelist:mode==='numbers'?'0123456789':'',tessedit_pageseg_mode:mode==='numbers'?PSM.SINGLE_LINE:PSM.SINGLE_BLOCK});const {data}=await worker.recognize(blob);return mode==='numbers'?data.text.replace(/\s/g,''):data.text.trim()}finally{await worker.terminate()}
}
