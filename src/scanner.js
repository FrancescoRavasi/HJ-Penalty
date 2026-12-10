import {capture} from './images.js'
import {BrowserMultiFormatReader} from '@zxing/browser'
import {BarcodeFormat,DecodeHintType} from '@zxing/library'
import {openCamera,stopCamera,hasTorch,setTorch} from './camera.js'
import {loadSettings} from './settings.js'
const hints=new Map([[DecodeHintType.POSSIBLE_FORMATS,[BarcodeFormat.QR_CODE,BarcodeFormat.EAN_13,BarcodeFormat.EAN_8,BarcodeFormat.CODE_128,BarcodeFormat.CODE_39,BarcodeFormat.CODE_93,BarcodeFormat.UPC_A,BarcodeFormat.UPC_E,BarcodeFormat.ITF,BarcodeFormat.DATA_MATRIX,BarcodeFormat.PDF_417,BarcodeFormat.AZTEC]],[DecodeHintType.TRY_HARDER,true]])
let active=null
export function stopScanner(){const s=active;active=null;if(!s)return;try{s.controls?.stop()}finally{stopCamera(s.stream);s.video.pause();s.video.srcObject=null}}
export async function startScanner(video,onResult,onError,onReady){
  stopScanner();const s={video};active=s
  try{
    const camera=await openCamera(loadSettings());if(active!==s){stopCamera(camera.stream);return}
    Object.assign(s,camera)
    const reader=new BrowserMultiFormatReader(hints,{delayBetweenScanAttempts:100,delayBetweenScanSuccess:500})
    const controls=await reader.decodeFromStream(s.stream,video,(result,error,callbackControls)=>{if(active!==s||!result)return;s.controls=callbackControls;const text=result.getText(),format=BarcodeFormat[result.getBarcodeFormat()];let image;try{image=loadSettings().captureImage?capture(video):Promise.resolve(null)}catch(e){image=Promise.reject(e)}stopScanner();onResult(text,format,image)})
    if(active!==s){controls.stop();return} s.controls=controls;onReady?.(hasTorch(s.track),s.torch,s.warning,s.track.label)
  }catch(e){if(active!==s)return;stopScanner();onError(e)}
}
export function isTorchAvailable(){return hasTorch(active?.track)}
export async function toggleTorch(){const s=active;if(!s||!hasTorch(s.track))throw new Error('Torcia non disponibile.');const next=await setTorch(s.track,!s.torch);if(active===s)s.torch=next;return next}
