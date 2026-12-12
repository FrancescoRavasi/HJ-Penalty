import {recognizeOCR} from './ocr.js'
import { initPWA } from './pwa.js'
import * as history from './history.js'
import { readCurrent, writeCurrent } from './current.js'
import {photo,download,capture} from './images.js'
import { makeBackup, readBackup, planImport } from './backup.js'

import './style.css'
import { STATIONS, PENALTY_COUNT, PENALTY_SECONDS, normalizePenalty, buildPenaltyMessage } from './penalty.js'
import {defaults,loadSettings,saveSettings} from './settings.js'
import {openCamera,stopCamera,capabilities,hasTorch,setTorch} from './camera.js'

import {
  startScanner,
  stopScanner,
  toggleTorch
} from './scanner.js'

document.querySelector('#app').innerHTML = `

  <main id="mainScreen" class="app-container">

    <header class="main-header"><div>
      <h1>HYROX <small>HEAD JUDGE PENALTY</small></h1></div><button id="btnHistory" class="secondary" aria-label="Storico">◷</button><button id="btnSettings" class="secondary" aria-label="Impostazioni">⚙</button>
    </header>

    <section id="pwaPanel" class="pwa-panel" aria-label="Stato applicazione"></section>
    <section class="station-panel" aria-labelledby="stationLabel">
      <label id="stationLabel">STAZIONE</label>
      <div id="stationSelector" class="station-selector" role="group" aria-labelledby="stationLabel">
        ${STATIONS.map(station => `<button type="button" class="station-button" data-station="${station}" aria-pressed="false">${station}</button>`).join('')}
      </div>
    </section>
    <section class="acquisition">

      <button id="btnScan" class="primary">
        ACQUISISCI
      </button>



    </section>

    <section class="penalty-panel" aria-labelledby="penaltyLabel">
      <label id="penaltyLabel">CONFIGURAZIONE PENALITÀ</label>
      <div class="penalty-grid">
        ${[['penaltyCount','Numero penalità',PENALTY_COUNT],['penaltySeconds','Tempo penalità (s)',PENALTY_SECONDS]].map(([id,label,limits]) => `
          <div class="penalty-field">
            <label for="${id}">${label}</label>
            <div class="penalty-stepper">
              <button type="button" id="${id}Minus" aria-label="Diminuisci ${label}">−</button>
              <input id="${id}" type="number" inputmode="numeric" min="${limits.min}" max="${limits.max}" step="${limits.step}" value="${limits.initial}">
              <button type="button" id="${id}Plus" aria-label="Aumenta ${label}">+</button>
            </div>
          </div>`).join('')}
      </div>
    </section>

    <section class="penalty-message-panel">
      <div class="penalty-message-heading"><label id="messageLabel">PENALITÀ</label><button id="editCode" type="button" class="secondary">Inserisci / modifica codice</button></div>
      <div id="penaltyMessage" class="penalty-message" aria-labelledby="messageLabel" aria-live="polite"></div>
      <input id="rawText" type="hidden">
      <div id="codeFormat" class="code-format"></div>
    </section>

    <section class="settings-panel" id="imagePanel">
      <label>IMMAGINE ACQUISITA</label><div id="currentRevisionFrame" class="revision-frame" hidden><img id="imagePreview" hidden alt="Codice acquisito"><span class="revision-empty" hidden>Nessuna immagine</span><span class="revision-index" hidden></span></div>
      <label class="setting-row">Modalità condivisione<select id="shareMode"><option value="text">Solo testo</option><option value="both">Testo e immagine</option></select></label>
      <div class="history-actions"><button id="addPhoto">Allega foto</button><button id="viewPhoto" disabled>Visualizza</button><button id="downloadPhoto" disabled>JPEG</button><button id="removePhoto" disabled>Rimuovi</button></div>
      <input id="photoInput" type="file" accept="image/*" hidden><button id="saveManual" class="primary" disabled>CONFERMA ACQUISIZIONE MANUALE</button>
    </section>
    <section class="actions">

      <button id="btnWhatsApp" class="whatsapp">
        WHATSAPP
      </button>

      <button id="btnTelegram" class="telegram">
        TELEGRAM
      </button>

      <button id="btnShare" class="secondary">
        CONDIVIDI
      </button>

      <button id="btnCopy" class="secondary">
        COPIA MESSAGGIO
      </button>

      <button id="btnClear" class="secondary">
        CANCELLA
      </button>

    </section>

    <div id="originStatus" role="status" hidden></div><div id="draftStatus" role="status"></div>
    <div id="status" role="status"></div>


  </main>


  <main id="scannerScreen"
        class="app-container scanner-screen"
        hidden>

    <header class="scanner-header">

      <button id="btnBack"
              class="back-button"
              aria-label="Indietro">
        &#8592;
      </button>

      <h2 id="scanTitle">SCANSIONE CODICE</h2>

    </header>

    <div class="camera-container">

      <video
        id="cameraVideo"
        autoplay
        muted
        playsinline
      ></video>

      <div class="scan-overlay">

        <div class="scan-frame">

          <div class="scan-line"></div>

        </div>

      </div>

    </div>

    <p id="scanInstructions" class="scanner-instructions">
      Inquadra un QR Code o un Barcode
    </p>

    <div class="scanner-actions">

      <button id="btnTorch"
              class="secondary"
              disabled>
        TORCIA
      </button>

      <button id="btnCancelScan"
              class="secondary">
        ANNULLA
      </button>

    </div>

    <button id="ocrCapture" class="primary" hidden disabled>ACQUISISCI TESTO</button>
    <div id="scannerStatus" role="status">
      Avvio fotocamera...
    </div>

  </main>
  <main id="settingsScreen" class="app-container" hidden>
    <header class="scanner-header"><button id="settingsBack" class="back-button" aria-label="Indietro">←</button><h2>IMPOSTAZIONI</h2></header>
    <section class="settings-panel">
      <label for="scanMode">MODALITÀ SCANSIONE</label><select id="scanMode"><option value="barcode">QR / Barcode</option><option value="ocr">Testo OCR</option></select><label for="ocrMode">TIPO TESTO OCR</label><select id="ocrMode"><option value="numbers">Solo numeri</option><option value="text">Alfanumerico</option></select><label for="cameraSelect">FOTOCAMERA PREFERITA</label>
      <select id="cameraSelect"><option value="">Automatica</option></select>
      <button id="detectCameras" class="secondary">Rileva fotocamere</button>
      <label class="setting-row">Autofocus continuo <input id="focusSetting" type="checkbox"></label>
      <label class="setting-row">Torcia all’avvio <input id="torchSetting" type="checkbox"></label>
      <label for="zoomSetting">ZOOM INIZIALE <span id="zoomValue"></span></label>
      <input id="zoomSetting" type="range" min="1" max="1" step="0.1" value="1" disabled>
      <p class="scanner-instructions">Risoluzione preferita: HD. Prova la fotocamera per rilevare le opzioni disponibili.</p>
      <video id="testVideo" autoplay muted playsinline hidden></video>
      <button id="testCamera" class="secondary">PROVA FOTOCAMERA</button>
      <button id="testTorch" class="secondary" disabled>TORCIA DI PROVA</button>
      <div id="settingsStatus" role="status"></div>
    </section>
    <section class="settings-panel"><label class="setting-row">Acquisisci immagini <input id="captureSetting" type="checkbox"></label><label for="limitSetting">LIMITE STORICO (1–10000)</label><input id="limitSetting" type="number" min="1" max="10000" step="1"></section>
    <button id="saveSettings" class="primary">SALVA IMPOSTAZIONI</button>
    <button id="resetSettings" class="secondary">RIPRISTINA DEFAULT</button>
  </main>
  <main id="historyScreen" class="app-container" hidden><header class="scanner-header"><button id="historyBack" class="back-button">←</button><h2>STORICO</h2></header><div id="historyStats"></div><div class="history-actions"><button id="exportCSV">CSV</button><button id="exportZIP">Esporta backup ZIP</button><button id="importZIP">Importa backup ZIP</button><input id="backupFile" type="file" accept=".zip,application/zip" hidden><button id="clearHistory">Elimina tutto</button></div><div id="historyStatus" role="status"></div><div id="historyList"></div></main>
  <dialog id="editCodeDialog"><h3>CODICE ATLETA</h3><label for="editCodeInput">Inserisci o correggi il codice</label><textarea id="editCodeInput" rows="3"></textarea><button id="confirmCode" class="primary">CONFERMA</button><button id="cancelCode">ANNULLA</button></dialog>
  <dialog id="ocrDialog"><h3>VERIFICA TESTO OCR</h3><img id="ocrPhoto" alt="Testo fotografato"><textarea id="ocrText" rows="3"></textarea><p id="ocrNotice" role="status"></p><button id="ocrConfirm" class="primary">CONFERMA</button><button id="ocrRetry">RIPETI</button><button id="ocrCancel">ANNULLA</button></dialog>
  <dialog id="photoDialog"><div id="largeRevisionFrame" class="revision-frame"><img id="largePhoto" alt="Immagine acquisita"><span class="revision-index" hidden></span></div><button id="closePhoto">Chiudi</button></dialog>
  <dialog id="duplicateDialog"><h3>CODICE GIÀ PRESENTE</h3><p id="duplicateText"></p><button value="new">Salva nuova acquisizione</button><button value="replace">Sostituisci precedente</button><button value="skip">Non salvare nello storico</button></dialog>
`

// Elementi interfaccia principale

const mainScreen = document.querySelector('#mainScreen')
const rawText = document.querySelector('#rawText')
const preview = document.querySelector('#penaltyMessage')
const status = document.querySelector('#status')
const codeFormat = document.querySelector('#codeFormat')

const btnWhatsApp = document.querySelector('#btnWhatsApp')
const btnTelegram = document.querySelector('#btnTelegram')
const btnShare = document.querySelector('#btnShare')
const btnCopy = document.querySelector('#btnCopy')
const btnClear = document.querySelector('#btnClear')
const btnScan = document.querySelector('#btnScan')

// Elementi interfaccia scanner

const scannerScreen = document.querySelector('#scannerScreen')
const cameraVideo = document.querySelector('#cameraVideo')
const scannerStatus = document.querySelector('#scannerStatus')

const btnTorch = document.querySelector('#btnTorch')
const btnBack = document.querySelector('#btnBack')
const btnCancelScan = document.querySelector('#btnCancelScan')

let currentImage=null,currentId=null,currentFormat='MANUALE',imageURL=null, acquisitionToken=0
let penaltyCount = loadSettings().penaltyCount
let penaltySeconds = PENALTY_SECONDS.initial
let savedMessage = null
let recovered = null
let saving = false
let draftReady = false
let draftSequence = 0
let pendingDraft = Promise.resolve(true)
let lastDraft = undefined
function persistCurrent() {
  if (!draftReady) return
  const draft = rawText.value.trim() || currentImage ? {
    schemaVersion: 1, text: rawText.value, image: currentImage,
    format: currentFormat, formatLabel: codeFormat.textContent,
    station: loadSettings().station, penaltyCount, penaltySeconds,
    currentId, savedMessage, recovered, recoveredImageUnchanged: !!recovered && currentImage === recovered.image
  } : null
  if (lastDraft !== undefined && (draft === null && lastDraft === null || draft && lastDraft && Object.keys(draft).every(key => draft[key] === lastDraft[key]))) return
  lastDraft = draft
  const sequence = ++draftSequence
  const notice = document.getElementById('draftStatus')
  notice.textContent = 'Memorizzazione acquisizione corrente…'
  // Queue snapshots in order, including deletion. A failed write does not block later writes.
  pendingDraft = pendingDraft.then(() => writeCurrent(draft)).then(() => {
    if (sequence === draftSequence) notice.textContent = draft ? 'Acquisizione corrente memorizzata.' : ''
    return true
  }).catch(error => {
    if (sequence === draftSequence) {
      lastDraft = undefined
      notice.textContent = 'Acquisizione corrente non memorizzata: ' + error.message
    }
    return false
  })
}
async function flushCurrent() {
  if (draftSequence) persistCurrent()
  let pending
  do { pending = pendingDraft; await pending } while (pending !== pendingDraft)
  return pending
}
let torchAvailable = false

// Generazione messaggio

function getMessage() {
  return buildPenaltyMessage(rawText.value, loadSettings().station, penaltyCount, penaltySeconds)
}

function updatePreview() {
  const message = getMessage()
  preview.textContent = message || 'Nessuna stringa acquisita'
  preview.classList.toggle('empty', !message)
  btnClear.disabled = !rawText.value && !currentImage
  btnCopy.disabled = !message
  refreshAttachment()
  persistCurrent()
}

const editDialog = document.getElementById('editCodeDialog')
const editInput = document.getElementById('editCodeInput')
document.getElementById('editCode').onclick = () => {
  editInput.value = rawText.value
  editDialog.showModal()
  editInput.focus()
}
document.getElementById('cancelCode').onclick = () => editDialog.close()
document.getElementById('confirmCode').onclick = () => {
  const text = editInput.value.trim()
  if (!text) { editInput.focus(); return }
  if (text !== rawText.value) {
    acquisitionToken++; if (!recovered) { currentId = null; savedMessage = null }
    currentFormat = 'MANUALE'
    rawText.value = text
    codeFormat.textContent = ''
    updatePreview()
  }
  editDialog.close()
}

// Apertura scanner

btnScan.addEventListener('click', async () => {

  mainScreen.hidden = true
  scannerScreen.hidden = false

  scannerStatus.textContent = 'Avvio fotocamera...'

  torchAvailable = false
  btnTorch.disabled = true
  btnTorch.classList.remove('torch-active')
  decorateButton('btnTorch','torch','TORCIA')

  const ocr=loadSettings().scanMode==='ocr'; scannerScreen.classList.toggle('ocr-mode',ocr); $('scanTitle').textContent=ocr?'ACQUISIZIONE OCR':'SCANSIONE CODICE'; $('scanInstructions').textContent=ocr?'Inquadra il testo e premi Acquisisci testo':'Inquadra un QR Code o un Barcode'; $('ocrCapture').hidden=!ocr; if(ocr){await startOCR();return}
  await startScanner(

    cameraVideo,

    // Codice acquisito

    async (text, format, imagePromise) => {

      closeScanner()
      if (!text.trim()) { status.textContent = 'Codice vuoto: acquisizione precedente conservata.'; return }

      const token=++acquisitionToken;currentId=null;savedMessage=null;recovered=null;currentFormat=format
      rawText.value = text

      codeFormat.textContent =
        'Formato rilevato: ' + format

      setImage(null)
      updatePreview()

      status.textContent =
        'Codice acquisito correttamente.'

      if (navigator.vibrate) {
        navigator.vibrate(150)
      }
      let image=null;try{image=await imagePromise}catch(e){status.textContent="Codice letto, immagine non disponibile."}
      if(token!==acquisitionToken)return;setImage(image);await storeCurrent(token)

    },

    // Errore fotocamera

    (error) => {

      console.error(error)

      switch (error.name) {

        case 'NotAllowedError':
          scannerStatus.textContent =
            'Permesso fotocamera negato.'
          break

        case 'NotFoundError':
          scannerStatus.textContent =
            'Nessuna fotocamera disponibile.'
          break

        case 'NotReadableError':
          scannerStatus.textContent =
            'Fotocamera occupata o non accessibile.'
          break

        default:
          scannerStatus.textContent =
            error.message || 'Errore fotocamera.'

      }

    },

    // Fotocamera pronta

    (available, enabled, warning, label) => {

      torchAvailable = available

      scannerStatus.textContent =
        [warning, label, 'In attesa di acquisizione...'].filter(Boolean).join(' · ')

      btnTorch.disabled = !available

      btnTorch.classList.toggle('torch-active', enabled)
      if (available) decorateButton('btnTorch','torch',enabled?'TORCIA ON':'TORCIA OFF')
      if (!available) {
        decorateButton('btnTorch','torch','TORCIA NON DISPONIBILE')
      }

    }

  )

})

// Chiusura scanner

function closeScanner() {

  stopScanner()
  stopOCR()

  torchAvailable = false

  scannerScreen.hidden = true
  mainScreen.hidden = false

}

btnBack.addEventListener('click', closeScanner)

btnCancelScan.addEventListener('click', closeScanner)

// Gestione torcia

btnTorch.addEventListener('click', async () => {

  btnTorch.disabled = true

  try {

    const enabled = ocrSession ? await setTorch(ocrSession.track,!ocrSession.torch) : await toggleTorch()
    if(ocrSession)ocrSession.torch=enabled

    if (scannerScreen.hidden) return

    btnTorch.classList.toggle('torch-active', enabled)

    decorateButton('btnTorch','torch',enabled ? 'TORCIA ON' : 'TORCIA OFF')

  } catch (error) {

    scannerStatus.textContent =
      'Impossibile controllare la torcia.'

    console.error(error)

  } finally {

    btnTorch.disabled = !torchAvailable

  }

})

// Condivisione
btnWhatsApp.onclick=()=>shareCurrent('WhatsApp')
btnTelegram.onclick=()=>shareCurrent('Telegram')
btnShare.onclick=()=>shareCurrent('Nativa')

// Copia negli appunti

btnCopy.addEventListener('click', async () => {

  const message = getMessage()

  if (!message) return

  try {

    await navigator.clipboard.writeText(message)

    status.textContent = 'Messaggio copiato.'

  } catch {

    status.textContent =
      'Impossibile copiare il messaggio.'

  }

})

// Cancellazione acquisizione

btnClear.addEventListener('click', () => {

  acquisitionToken++;currentId=null;savedMessage=null;recovered=null;currentFormat='MANUALE'
  rawText.value = ''
  codeFormat.textContent = ''
  setImage(null)

  updatePreview()



})

// Arresto fotocamera quando si abbandona la pagina

window.addEventListener('pagehide',()=>{if(!scannerScreen.hidden)closeScanner()})

document.addEventListener('visibilitychange', () => {

  if (document.hidden && !scannerScreen.hidden) {
    closeScanner()
  }

})

// Arresto fotocamera durante aggiornamento Vite

if (import.meta.hot) {
  import.meta.hot.dispose(() => stopScanner())
}

// Inizializzazione

updatePreview()


// =====================================
// Interfaccia grafica v0.2.1
// =====================================

const icons = {
  torch: `<path d="M8 3h8v4l-3 4v10h-2V11L8 7Z M8 7h8"/>`,
  settings: `<circle cx="12" cy="12" r="3"/><path d="M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2"/><circle cx="12" cy="12" r="7"/>`,

  scan: `
    <path d="M4 7V4h3 M17 4h3v3
             M20 17v3h-3 M7 20H4v-3"/>
    <path d="M8 8v8 M11 8v8 M14 8v8 M17 8v8"/>
  `,

  ocr: `
    <path d="M4 7V4h3 M17 4h3v3
             M20 17v3h-3 M7 20H4v-3"/>
    <path d="M8 8h8 M8 12h8 M8 16h5"/>
  `,

  whatsapp: `
    <path d="M21 11.5a9 9 0 0 1-13 8
             L3 21l1.5-5A9 9 0 1 1 21 11.5Z"/>
    <path d="M8 8c0 4 4 8 8 8
             l1-2-3-1-1 1
             c-2-1-3-2-4-4l1-1-1-3Z"/>
  `,

  telegram: `
    <path d="m22 2-7 20-4-9-9-4Z"/>
    <path d="M22 2 11 13"/>
  `,

  share: `
    <circle cx="18" cy="5" r="3"/>
    <circle cx="6" cy="12" r="3"/>
    <circle cx="18" cy="19" r="3"/>
    <path d="m9 10 6-4 M9 14l6 4"/>
  `,

  copy: `
    <rect x="8" y="8" width="12" height="12" rx="2"/>
    <path d="M16 8V5a2 2 0 0 0-2-2H5
             a2 2 0 0 0-2 2v9
             a2 2 0 0 0 2 2h3"/>
  `,

  trash: `
    <path d="M3 6h18 M9 6V3h6v3
             M5 6l1 15h12l1-15
             M10 10v7 M14 10v7"/>
  `,

  back: `
    <path d="m12 19-7-7 7-7 M5 12h14"/>
  `,

  cancel: `
    <path d="m6 6 12 12 M18 6 6 18"/>
  `

}

function decorateButton(id, iconName, label) {

  const button = document.getElementById(id)

  if (!button) return

  button.innerHTML = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      ${icons[iconName]}
    </svg>

    ${label ? `<span>${label}</span>` : ''}
  `
}

function updateScanButton(){const o=loadSettings().scanMode==='ocr';decorateButton('btnScan',o?'ocr':'scan',o?'ACQUISISCI · Testo OCR':'ACQUISISCI · QR / Barcode')}
updateScanButton()

decorateButton('btnWhatsApp', 'whatsapp', 'WhatsApp')
decorateButton('btnTelegram', 'telegram', 'Telegram')

decorateButton('btnShare', 'share', 'Condividi')
decorateButton('btnCopy', 'copy', 'Copia')
decorateButton('btnClear', 'trash', 'Cancella')

decorateButton('btnBack', 'back', '')
decorateButton('btnCancelScan', 'cancel', 'Annulla')

// Aggiornamento versione visualizzata

decorateButton('btnSettings','settings','')
decorateButton('btnTorch','torch','TORCIA')

// Impostazioni fotocamera
const $ = id => document.getElementById(id)
const settingsScreen = $('settingsScreen'), select = $('cameraSelect'), testVideo = $('testVideo')
let testStream=null, testEnabled=false, generation=0, busy=false
function endTest(){generation++;stopCamera(testStream);testStream=null;testVideo.srcObject=null;testVideo.hidden=true;testEnabled=false;$('testTorch').disabled=true;$('testCamera').textContent='PROVA FOTOCAMERA'}
function notice(text){$('settingsStatus').textContent=text}
function draft(){return {scanMode:$('scanMode').value,ocrMode:$('ocrMode').value,deviceId:select.value,autofocus:$('focusSetting').checked,torch:$('torchSetting').checked,zoom:Number($('zoomSetting').value),captureImage:$('captureSetting').checked,historyLimit:Number($('limitSetting').value)}}
function showSettings(s){
  $('scanMode').value=s.scanMode;$('ocrMode').value=s.ocrMode;
  $('captureSetting').checked=s.captureImage;$('limitSetting').value=s.historyLimit
  if(s.deviceId&&!Array.from(select.options).some(o=>o.value===s.deviceId)) select.add(new Option('Fotocamera memorizzata',s.deviceId))
  select.value=s.deviceId;$('focusSetting').checked=s.autofocus;$('torchSetting').checked=s.torch
  $('focusSetting').disabled=false;$('torchSetting').disabled=false
  $('zoomSetting').min=1;$('zoomSetting').max=Math.max(1,s.zoom);$('zoomSetting').value=s.zoom;$('zoomSetting').disabled=true;showZoom()
}
function showZoom(){$('zoomValue').textContent=Number($('zoomSetting').value).toFixed(1)+'×'}
$('zoomSetting').oninput=showZoom
$('btnSettings').onclick=()=>{showSettings(loadSettings());mainScreen.hidden=true;settingsScreen.hidden=false;notice('Rileva o prova una fotocamera per verificarne le funzioni.')}
function closeSettings(){endTest();settingsScreen.hidden=true;mainScreen.hidden=false}
$('settingsBack').onclick=closeSettings
select.onchange=()=>{endTest();$('focusSetting').disabled=false;$('torchSetting').disabled=false;$('zoomSetting').disabled=true;notice('Prova la fotocamera selezionata.')}
$('detectCameras').onclick=async()=>{
  if(busy)return;endTest();busy=true;const token=generation;let stream
  try{const preferred=select.value;stream=(await openCamera({...defaults,torch:false})).stream;const devices=await navigator.mediaDevices.enumerateDevices();if(token!==generation)return;select.replaceChildren(new Option('Automatica',''));for(const [i,d] of devices.filter(d=>d.kind==='videoinput').entries())select.add(new Option(d.label||`Fotocamera ${i+1}`,d.deviceId));if(Array.from(select.options).some(o=>o.value===preferred))select.value=preferred;notice('Fotocamere rilevate: '+(select.options.length-1))}catch(e){if(token===generation)notice(e.message)}finally{stopCamera(stream);busy=false}
}
$('testCamera').onclick=async()=>{
  if(busy)return;if(testStream){endTest();return}busy=true;const token=++generation
  try{const c=await openCamera(draft(),false);if(token!==generation){stopCamera(c.stream);return}testStream=c.stream;testEnabled=c.torch;testVideo.srcObject=c.stream;testVideo.hidden=false;await testVideo.play();if(token!==generation)return;const caps=capabilities(c.track);$('focusSetting').disabled=!caps.focusMode?.includes('continuous');$('torchSetting').disabled=!hasTorch(c.track);$('testTorch').disabled=!hasTorch(c.track);$('testTorch').textContent=testEnabled?'TORCIA ON':'TORCIA OFF';const z=$('zoomSetting');if(caps.zoom){z.min=caps.zoom.min;z.max=caps.zoom.max;z.step=caps.zoom.step||0.1;z.value=c.track.getSettings().zoom??draft().zoom;z.disabled=false}else z.disabled=true;showZoom();$('testCamera').textContent='ARRESTA PROVA';notice([c.track.label,c.warning].filter(Boolean).join(' · '))}catch(e){if(token===generation){endTest();notice(e.message)}}finally{busy=false}
}
$('testTorch').onclick=async()=>{if(!testStream||busy)return;busy=true;const token=generation;try{const enabled=await setTorch(testStream.getVideoTracks()[0],!testEnabled);if(token===generation){testEnabled=enabled;$('testTorch').textContent=enabled?'TORCIA ON':'TORCIA OFF'}}catch(e){if(token===generation)notice(e.message)}finally{busy=false}}
$('zoomSetting').onchange=async()=>{if(!testStream)return;try{await testStream.getVideoTracks()[0].applyConstraints({advanced:[{zoom:Number($('zoomSetting').value),captureImage:$('captureSetting').checked,historyLimit:Number($('limitSetting').value)}]})}catch(e){notice(e.message)}}
$('saveSettings').onclick=async()=>{try{const s=draft();if(!Number.isInteger(s.historyLimit)||s.historyLimit<1||s.historyLimit>10000)throw Error('Limite non valido');if(s.historyLimit<loadSettings().historyLimit&&!confirm('Ridurre il limite? Le acquisizioni eccedenti saranno eliminate.'))return;await history.trim(s.historyLimit);await reconcileOrigin();saveSettings(s);updateScanButton();closeSettings();status.textContent='Impostazioni salvate.'}catch(e){notice(e.message)}}
$('resetSettings').onclick=()=>{endTest();showSettings(defaults);notice('Valori predefiniti ripristinati. Premi Salva per confermare.')}
window.addEventListener('pagehide',endTest)
document.addEventListener('visibilitychange',()=>{if(document.hidden)endTest()})
if(import.meta.hot)import.meta.hot.dispose(endTest)

// Storico e allegati
function revisionNumber(value){return Number.isSafeInteger(value)&&value>0?value:null}
function currentRevision(){return recovered?revisionNumber(recovered.revision):null}
function paintRevision(frame,value){const index=frame.querySelector('.revision-index');const n=revisionNumber(value);index.hidden=n===null;index.textContent=n===null?'':String(n);if(n===null)index.removeAttribute('aria-label');else index.setAttribute('aria-label','Revisione '+n)}
function refreshRevision(){const notice=document.getElementById('originStatus');notice.hidden=!recovered?.deleted;notice.textContent=recovered?.deleted?'Provenienza eliminata dallo storico. Puoi salvare una nuova revisione dopo una modifica.':'';const frame=document.getElementById('currentRevisionFrame'),n=currentRevision();frame.hidden=!currentImage&&!n;frame.querySelector('.revision-empty').hidden=!!currentImage||!n;paintRevision(frame,n)}
function refreshAttachment(){refreshRevision();const mode=document.getElementById('shareMode'),has=!!currentImage,text=!!getMessage();for(const o of mode.options)o.disabled=o.value!=='text'&&!has;if(!has)mode.value='text';for(const id of ['viewPhoto','downloadPhoto','removePhoto'])document.getElementById(id).disabled=!has;document.getElementById('saveManual').disabled=!text||saving||(recovered ? !recoveredChanged() : currentFormat!=='MANUALE'||!!currentId);document.getElementById('saveManual').hidden=document.getElementById('saveManual').disabled;document.getElementById('saveManual').textContent=recovered?'SALVA NUOVA ACQUISIZIONE':'CONFERMA ACQUISIZIONE MANUALE';const can=text&&(mode.value!=='both'||has);btnWhatsApp.disabled=btnTelegram.disabled=btnShare.disabled=!can}
function setImage(blob){currentImage=blob;if(imageURL)URL.revokeObjectURL(imageURL);imageURL=blob?URL.createObjectURL(blob):null;const img=document.getElementById('imagePreview');img.hidden=!blob;if(blob)img.src=imageURL;else img.removeAttribute('src');document.getElementById('shareMode').value='text';updatePreview()}
$('shareMode').onchange=refreshAttachment
$('addPhoto').onclick=()=>$('photoInput').click()
$('photoInput').onchange=async()=>{const f=$('photoInput').files[0];$('photoInput').value='';if(!f)return;const token=acquisitionToken;try{const b=await photo(f);if(token!==acquisitionToken)return;setImage(b);if(currentId&&!recovered){await history.updateImage(currentId,b)}}catch(e){status.textContent=e.message}}
$('removePhoto').onclick=()=>setImage(null)
$('downloadPhoto').onclick=()=>{if(currentImage)download(currentImage,'codice.jpg')}
function viewPhoto(blob,revision=null){if(!blob)return;paintRevision($('largeRevisionFrame'),revision);const url=URL.createObjectURL(blob);$('largePhoto').src=url;const d=$('photoDialog');d.addEventListener('close',()=>{URL.revokeObjectURL(url);$('largePhoto').removeAttribute('src');paintRevision($('largeRevisionFrame'),null)},{once:true});d.showModal()}
$('viewPhoto').onclick=()=>viewPhoto(currentImage,currentRevision())
$('closePhoto').onclick=()=>$('photoDialog').close()
function duplicate(item){const d=$('duplicateDialog');$('duplicateText').textContent=item.text+' · '+new Date(item.date).toLocaleString('it-IT');return new Promise(resolve=>{d.returnValue='skip';d.addEventListener('close',()=>resolve(d.returnValue),{once:true});d.querySelectorAll('button').forEach(b=>b.onclick=()=>d.close(b.value));d.showModal()})}
async function storeCurrent(token=acquisitionToken){if(recovered)return saveRecovered(token);if(saving||!getMessage())return;saving=true;$('saveManual').disabled=true;const station=loadSettings().station;const item={id:crypto.randomUUID(),date:Date.now(),text:rawText.value,format:currentFormat,message:buildPenaltyMessage(rawText.value,station,penaltyCount,penaltySeconds),image:currentImage,schemaVersion:history.RECORD_VERSION,station,penaltyCount,penaltySeconds};try{const previous=(await history.list()).find(x=>x.text===item.text);const choice=previous?await duplicate(previous):'new';if(choice==='skip'){status.textContent='Acquisizione non salvata.';return}await history.save(item,loadSettings().historyLimit,choice==='replace'?previous.id:null);if(token===acquisitionToken){currentId=item.id;savedMessage=item.message;await reconcileOrigin();persistCurrent();status.textContent='Acquisizione salvata nello storico.'}}catch(e){status.textContent='Errore salvataggio: '+e.message}finally{saving=false;refreshAttachment()}}
$('saveManual').onclick=()=>storeCurrent()
function requestShare(message,blob,mode,channel,id,notice){const data={};if(mode!=='image')data.text=message;if(mode!=='text'&&blob)data.files=[new File([blob],'codice.jpg',{type:'image/jpeg'})];try{if(data.files&&(!navigator.share||!navigator.canShare?.(data))){notice('Allegati non supportati: scarica il JPEG e copia il testo.');return}if(mode==='text'&&channel!=='Nativa'){window.open((channel==='WhatsApp'?'https://wa.me/?text=':'https://t.me/share/url?url=&text=')+encodeURIComponent(message),'_blank','noopener,noreferrer')}else{if(!navigator.share){notice('Condivisione nativa non supportata.');return}navigator.share(data).then(()=>notice('Condivisione richiesta.')).catch(e=>{if(e.name!=='AbortError')notice('Errore condivisione: '+e.message)})}if(id)history.mark(id,data.files?'Menu nativo (destinazione non verificabile)':channel).catch(e=>notice('Richiesta non registrata: '+e.message));notice(data.files?'Scegli WhatsApp o Telegram nel menu di sistema.':'Condivisione richiesta.');return true}catch(e){notice(e.message)}}
function shareCurrent(channel){const message=getMessage();if(!message||saving)return;const changed=recovered&&recoveredChanged();const requested=requestShare(message,currentImage,$('shareMode').value,channel,changed?null:message===savedMessage?currentId:null,t=>status.textContent=t);if(changed&&requested)void saveRecovered(acquisitionToken,channel)}
function recoveredChanged(){return !!recovered && (rawText.value!==recovered.text || loadSettings().station!==recovered.station || penaltyCount!==recovered.penaltyCount || penaltySeconds!==recovered.penaltySeconds || currentImage!==recovered.image)}
async function saveRecovered(token,channel){
  if(saving||!getMessage()||!recoveredChanged())return
  saving=true;refreshAttachment()
  const item={id:crypto.randomUUID(),date:Date.now(),text:rawText.value,format:currentFormat,message:getMessage(),image:currentImage,schemaVersion:history.RECORD_VERSION,station:loadSettings().station,penaltyCount,penaltySeconds,parentId:recovered.id}
  if(channel){item.lastShare=Date.now();item.channel=channel}
  try{
    Object.assign(item,await history.saveRecovered(item,loadSettings().historyLimit,recovered))
    if(token===acquisitionToken&&recovered){currentId=item.id;savedMessage=item.message;recovered=baseline(item);persistCurrent();status.textContent='Nuova acquisizione salvata. Provenienza registrata.'}
  }catch(e){status.textContent='Errore salvataggio nuova acquisizione: '+e.message}
  finally{saving=false;refreshAttachment()}
}
async function reconcileOrigin(){
  const id=recovered?.id||currentId, token=acquisitionToken
  if(!id)return
  const stored=await history.get(id)
  if(token!==acquisitionToken||id!==(recovered?.id||currentId))return
  if(!stored){currentId=null;savedMessage=null;if(recovered)recovered={...recovered,deleted:true}}
  else if(recovered){recovered={...recovered,rootId:stored.rootId,revision:stored.revision,deleted:false}}
  persistCurrent();refreshAttachment()
}
function baseline(item){return {id:item.id,rootId:item.rootId,revision:item.revision,text:item.text,station:item.station,penaltyCount:item.penaltyCount,penaltySeconds:item.penaltySeconds,image:item.image??null}}
function loadHistorical(item){
  if(saving)return
  if(typeof item.text!=='string'||!item.text.trim()){histNotice('Codice storico non valido.');return}
  if((rawText.value||currentImage)&&!confirm('Sostituire l’acquisizione corrente con quella dello storico?'))return
  try{
    const structured=history.hasPenalty(item)
    if(structured){saveSettings({penaltyCount:item.penaltyCount});penaltyCount=item.penaltyCount;penaltySeconds=item.penaltySeconds}
    acquisitionToken++;currentId=item.id;savedMessage=item.message;currentFormat=item.format||'MANUALE';rawText.value=item.text;codeFormat.textContent=currentFormat==='MANUALE'?'':currentFormat
    recovered=baseline({...item,station:structured?item.station:loadSettings().station,penaltyCount,penaltySeconds})
    renderCount();renderSeconds();setImage(recovered.image);updatePreview();$('historyBack').click();status.textContent='Acquisizione recuperata dallo storico.'
  }catch(e){histNotice(e.message)}
}
const histNotice=t=>$('historyStatus').textContent=t
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b}
let historyURLs=[]
async function renderHistory(){try{const items=await history.list();historyURLs.forEach(URL.revokeObjectURL);historyURLs=[];const root=$('historyList');root.replaceChildren();$('historyStats').textContent=`${items.length}/${loadSettings().historyLimit} acquisizioni · ${((items.reduce((n,x)=>n+(x.image?.size||0)+new Blob([JSON.stringify({...x,image:null})]).size,0))/1000000).toFixed(2)} MB (stima dati)`;for(const x of items){const card=document.createElement('section');card.className='settings-panel history-card';const title=document.createElement('strong');title.textContent=x.text;const meta=document.createElement('small');meta.textContent=x.format+' · '+new Date(x.date).toLocaleString('it-IT')+(x.lastShare?' · Ultima richiesta: '+new Date(x.lastShare).toLocaleString('it-IT'):'');card.append(title,meta);const details=document.createElement('div');details.className='history-penalty-details';const parameters=document.createElement('small');parameters.textContent=history.hasPenalty(x)?`Stazione: ${x.station} · Numero: ${x.penaltyCount} · Tempo: ${x.penaltySeconds} s`:'Parametri separati non disponibili (acquisizione precedente)';const saved=document.createElement('div');saved.className='history-saved-message';saved.textContent=x.message??'';details.append(parameters,saved);const load=button('CARICA ACQUISIZIONE',()=>loadHistorical(x));load.className='primary history-load';details.append(load);card.append(details);if(x.image||revisionNumber(x.revision)){const frame=document.createElement('div');frame.className='revision-frame';if(x.image){const img=document.createElement('img');const url=URL.createObjectURL(x.image);historyURLs.push(url);img.src=url;img.alt='Codice acquisito';img.onclick=()=>viewPhoto(x.image,x.revision);frame.append(img)}else{const empty=document.createElement('span');empty.className='revision-empty';empty.textContent='Nessuna immagine';frame.append(empty)}const index=document.createElement('span');index.className='revision-index';frame.append(index);paintRevision(frame,x.revision);card.append(frame)}const mode=document.createElement('select');for(const [v,t] of [['text','Solo testo'],['both','Testo e immagine'],['image','Solo immagine']])if(v==='text'||x.image)mode.add(new Option(t,v));mode.value=x.image?'both':'text';card.append(mode);const actions=document.createElement('div');actions.className='history-actions';for(const channel of ['WhatsApp','Telegram','Nativa'])actions.append(button(channel,()=>requestShare(x.message,x.image,mode.value,channel,x.id,histNotice)));actions.append(button('Copia',()=>navigator.clipboard.writeText(x.message).then(()=>histNotice('Copiato.')).catch(e=>histNotice(e.message))));if(x.image)actions.append(button('JPEG',()=>download(x.image,x.id+'.jpg')));actions.append(button('Elimina',async()=>{if(confirm('Eliminare questa acquisizione?')){try{await history.remove(x.id);await reconcileOrigin();await renderHistory()}catch(e){histNotice(e.message)}}}));card.append(actions);root.append(card)}}catch(e){histNotice(e.message)}}
$('btnHistory').onclick=()=>{mainScreen.hidden=true;$('historyScreen').hidden=false;histNotice('');renderHistory()}
$('historyBack').onclick=()=>{void reconcileOrigin().catch(e=>{status.textContent=e.message});$('historyScreen').hidden=true;mainScreen.hidden=false;historyURLs.forEach(URL.revokeObjectURL);historyURLs=[];$('historyList').replaceChildren()}
$('clearHistory').onclick=async()=>{if(confirm('Eliminare definitivamente tutto lo storico?'))try{await history.clear();await reconcileOrigin();await renderHistory()}catch(e){histNotice(e.message)}}
$('exportCSV').onclick=async()=>{try{download(new Blob([history.csv(await history.list())],{type:'text/csv;charset=utf-8'}),'storico.csv')}catch(e){histNotice(e.message)}}
$('exportZIP').onclick=async()=>{try{download(await makeBackup(await history.snapshot(),history.csv),'HJ-Penalty-Backup.zip');histNotice('Backup generato.')}catch(e){histNotice(e.message)}}
let importingBackup=false
$('importZIP').onclick=()=>{if(!importingBackup&&!saving)$('backupFile').click()}
$('backupFile').onchange=async()=>{const file=$('backupFile').files[0];$('backupFile').value='';if(!file||importingBackup||saving)return;importingBackup=true;const screen=$('historyScreen');screen.inert=true;try{
 histNotice('Validazione backup…');const incoming=await readBackup(file),local=await history.snapshot();
 const mode=confirm('Backup: '+incoming.items.length+' acquisizioni, '+incoming.families.length+' famiglie. '+(incoming.legacy?'Formato precedente: metadati mancanti non recuperabili. ':'')+'\nOK = Unione; Annulla = scelta ripristino completo.')?'merge':(confirm('Vuoi scegliere il ripristino completo?')?'replace':null);if(!mode)return;
 const plan=await planImport(local,incoming,mode,loadSettings().historyLimit);
 if(!confirm('Anteprima: '+plan.items.length+' acquisizioni finali; '+plan.added+' nuove; '+plan.identical+' identiche; '+plan.removed+' rimosse. Confermare?'))return;
 if(mode==='replace'){download(await makeBackup(local,history.csv),'HJ-Penalty-Backup-Preventivo.zip');if(!confirm('Verifica che il backup preventivo sia stato scaricato e conservato. Confermi il ripristino completo?'))return;}
 await history.applyBackup(plan,local);await reconcileOrigin();await renderHistory();histNotice('Importazione completata: '+plan.items.length+' acquisizioni.');
 }catch(e){histNotice('Importazione: '+e.message)}finally{screen.inert=false;importingBackup=false}}

refreshAttachment()

let ocrSession=null,ocrGeneration=0,ocrBlob=null,ocrConfig=null
function stopOCR(){ocrGeneration++;if(ocrSession){stopCamera(ocrSession.stream);ocrSession=null;cameraVideo.pause();cameraVideo.srcObject=null} $('ocrCapture').disabled=true}
async function startOCR(){stopOCR();const token=ocrGeneration;try{const c=await openCamera(loadSettings());if(token!==ocrGeneration){stopCamera(c.stream);return}ocrSession=c;cameraVideo.srcObject=c.stream;await cameraVideo.play();if(token!==ocrGeneration)return;torchAvailable=hasTorch(c.track);btnTorch.disabled=!torchAvailable;decorateButton('btnTorch','torch',torchAvailable?(c.torch?'TORCIA ON':'TORCIA OFF'):'TORCIA NON DISPONIBILE');$('ocrCapture').disabled=false;scannerStatus.textContent=[c.warning,c.track.label,'Pronto'].filter(Boolean).join(' · ')}catch(e){if(token===ocrGeneration){stopOCR();scannerStatus.textContent=e.message}}}
$('ocrCapture').onclick=async()=>{const token=ocrGeneration;const config=loadSettings();$('ocrCapture').disabled=true;try{const blob=await capture(cameraVideo);if(token!==ocrGeneration)return;stopOCR();const job=ocrGeneration;scannerStatus.textContent='Riconoscimento OCR in corso…';const text=await recognizeOCR(blob,config.ocrMode,p=>{if(job===ocrGeneration)scannerStatus.textContent=p});if(job!==ocrGeneration)return;ocrBlob=blob;ocrConfig=config;const url=URL.createObjectURL(blob);$('ocrPhoto').src=url;$('ocrText').value=text;$('ocrNotice').textContent=text?'Controlla e correggi il testo.':'Nessun testo rilevato: correggi o ripeti.';$('ocrDialog').addEventListener('close',()=>{URL.revokeObjectURL(url);$('ocrPhoto').removeAttribute('src');ocrBlob=null},{once:true});$('ocrDialog').showModal()}catch(e){if(scannerScreen.hidden)return;scannerStatus.textContent='OCR: '+e.message;await startOCR()}}
$('ocrRetry').onclick=()=>{$('ocrDialog').close();startOCR()};$('ocrCancel').onclick=()=>{$('ocrDialog').close();closeScanner()};$('ocrDialog').addEventListener('cancel',e=>{e.preventDefault();$('ocrCancel').click()});$('ocrConfirm').onclick=async()=>{const text=$('ocrText').value.trim();if(!text||(ocrConfig.ocrMode==='numbers'&&!/^\d+$/.test(text))){$('ocrNotice').textContent='Inserisci un testo valido per la modalità selezionata.';return}const blob=ocrConfig.captureImage?ocrBlob:null;$('ocrDialog').close();closeScanner();const token=++acquisitionToken;currentId=null;savedMessage=null;recovered=null;currentFormat=ocrConfig.ocrMode==='numbers'?'OCR_NUMERI':'OCR_TESTO';rawText.value=text;codeFormat.textContent=currentFormat;setImage(blob);updatePreview();await storeCurrent(token)}
// Fase D: selezione esclusiva e persistenza della stazione.
const stationButtons = [...document.querySelectorAll('#stationSelector .station-button')]
function renderStation(station) {
  for (const button of stationButtons) {
    const active = button.dataset.station === station
    button.classList.toggle('active', active)
    button.setAttribute('aria-pressed', String(active))
  }
}
renderStation(loadSettings().station)
for (const button of stationButtons) {
  button.addEventListener('click', () => {
    try {
      saveSettings({ station: button.dataset.station })
      renderStation(loadSettings().station)
      updatePreview()
    } catch (error) {
      status.textContent = 'Errore salvataggio stazione: ' + error.message
    }
  })
}
// Fase E: numero persistente, durata valida per la sessione corrente.
function bindPenaltyStepper(id, limits, read, write) {
  const input = $(id), minus = $(id+'Minus'), plus = $(id+'Plus')
  function render() {
    const value = read()
    input.value = String(value)
    minus.disabled = value <= limits.min
    plus.disabled = value >= limits.max
  }
  function commit(value) {
    const next = normalizePenalty(value, limits, read())
    try { if (next !== read()) write(next) }
    catch (error) { status.textContent = 'Errore salvataggio penalità: ' + error.message }
    render()
    updatePreview()
  }
  input.addEventListener('change', () => commit(input.value))
  input.addEventListener('blur', () => commit(input.value))
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); commit(input.value); input.blur() }
  })
  minus.addEventListener('click', () => commit(read() - limits.step))
  plus.addEventListener('click', () => commit(read() + limits.step))
  render()
  return render
}
const renderCount = bindPenaltyStepper('penaltyCount', PENALTY_COUNT, () => penaltyCount, value => {
  saveSettings({ penaltyCount: value })
  penaltyCount = value
})
const renderSeconds = bindPenaltyStepper('penaltySeconds', PENALTY_SECONDS, () => penaltySeconds, value => { penaltySeconds = value })
async function restoreCurrent() {
  mainScreen.inert = true
  const notice = $('draftStatus')
  notice.textContent = 'Ripristino acquisizione corrente…'
  try {
    const draft = await readCurrent()
    if (draft && draft.schemaVersion === 1 && typeof draft.text === 'string' && (draft.text.trim() || draft.image instanceof Blob)) {
      rawText.value = draft.text
      currentFormat = typeof draft.format === 'string' ? draft.format : 'MANUALE'
      codeFormat.textContent = typeof draft.formatLabel === 'string' ? draft.formatLabel : ''
      penaltySeconds = normalizePenalty(draft.penaltySeconds, PENALTY_SECONDS)
      // Station and count remain the last values in settings, as in previous versions.
      currentId = typeof draft.currentId === 'string' ? draft.currentId : null
      savedMessage = typeof draft.savedMessage === 'string' ? draft.savedMessage : null
      recovered = draft.recovered && typeof draft.recovered.id === 'string' ? draft.recovered : null
      await reconcileOrigin()
      if (recovered && draft.recoveredImageUnchanged) recovered.image = draft.image ?? null
      setImage(draft.image instanceof Blob ? draft.image : null)
      renderStation(loadSettings().station); renderCount(); renderSeconds(); updatePreview()
      notice.textContent = 'Acquisizione corrente ripristinata.'
    } else notice.textContent = ''
  } catch (error) {
    notice.textContent = 'Ripristino non riuscito: ' + error.message
  } finally {
    draftReady = true
    mainScreen.inert = false
  }
}
restoreCurrent().then(() => initPWA({ beforeUpdate: flushCurrent }))
