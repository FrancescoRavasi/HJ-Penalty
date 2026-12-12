import { version } from '../package.json'
import "./pwa-update.css"

export function initPWA({ beforeUpdate = async () => true } = {}) {
  const $ = id => document.getElementById(id)
  const panel = $('pwaPanel')
  panel.innerHTML = `<div class="pwa-line"><span id="networkState" role="status"></span><span id="pwaVersion"></span></div><button id="installApp" hidden>INSTALLA APP</button><button id="iosInstall" hidden>COME INSTALLARE SU IPHONE</button><p id="iosHelp" hidden>In Safari apri Condividi, scegli Aggiungi alla schermata Home e conferma. Se presente, abilita Apri come app web.</p><button id="applyUpdate" hidden>AGGIORNAMENTO DISPONIBILE</button><p id="pwaStatus" role="status"></p>`
  const settings = document.createElement('section')
  settings.className = 'settings-panel pwa-update-settings'
  settings.innerHTML = `<h3>AGGIORNAMENTI APPLICAZIONE</h3><div class="pwa-detail"><span>Versione in uso</span><strong id="settingsPwaVersion"></strong></div><div class="pwa-detail"><span>Connessione</span><strong id="settingsNetwork"></strong></div><div class="pwa-detail"><span>Controllo automatico</span><span>60 secondi</span></div><div class="pwa-detail"><span>Ultimo controllo</span><span id="lastUpdateCheck">Non ancora effettuato</span></div><p id="updateDetail" role="status" aria-live="polite"></p><button id="checkUpdates" class="secondary">VERIFICA AGGIORNAMENTI</button><button id="settingsApplyUpdate" class="primary" hidden>AGGIORNA ORA</button>`
  $('saveSettings').before(settings)
  $('pwaVersion').textContent = $('settingsPwaVersion').textContent = `v${version}`
  let deferred = null, registration = null, checking = false, updating = false, timer = null
  const watched = new WeakSet()
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  function network() {
    $('networkState').textContent = navigator.onLine ? '● ONLINE' : '● OFFLINE'
    $('networkState').classList.toggle('offline', !navigator.onLine)
    $('settingsNetwork').textContent = navigator.onLine ? 'ONLINE' : 'OFFLINE'
  }
  function installState() {
    $('installApp').hidden = standalone() || !deferred
    $('iosInstall').hidden = standalone() || !ios
    if (standalone()) $('iosHelp').hidden = true
  }
  function report(message, error = false) {
    $('updateDetail').textContent = message
    $('updateDetail').classList.toggle('pwa-error', error)
  }
  function syncWaiting() {
    const ready = !!registration?.waiting
    for (const id of ['applyUpdate', 'settingsApplyUpdate']) {
      $(id).hidden = !ready && !updating
      $(id).disabled = updating
    }
    if (ready && !updating) {
      const message = 'Nuova versione pronta. Aggiorna quando hai terminato il lavoro.'
      $('pwaStatus').textContent = message
      report(message)
    } else if (!updating) $('pwaStatus').textContent = ''
    return ready
  }
  function watch(worker) {
    if (!worker || watched.has(worker)) return
    watched.add(worker)
    const changed = () => {
      if (worker.state === 'installing') report('Download e preparazione dei file in corso…')
      if (worker.state === 'installed') {
        if (!syncWaiting()) report('File locali scaricati; attivazione in corso.')
      }
      if (worker.state === 'activated') {
        syncWaiting()
        if (!updating) report('Service Worker attivo. File locali pronti.')
      }
      if (worker.state === 'redundant' && !registration?.waiting && !registration?.installing) {
        report('Installazione non completata o sostituita. Ripeti la verifica.', true)
      }
    }
    worker.addEventListener('statechange', changed)
    changed()
  }
  async function check() {
    if (checking || updating) return
    if (!navigator.onLine) { if (!syncWaiting()) report('Offline: controllo rinviato.'); return }
    if (!registration) { report('Service Worker non ancora disponibile.', true); return }
    checking = true
    $('checkUpdates').disabled = true
    $('lastUpdateCheck').textContent = new Date().toLocaleString('it-IT')
    try {
      if (!syncWaiting()) report('Verifica aggiornamenti in corso…')
      await registration.update()
      watch(registration.installing)
      if (!syncWaiting()) {
        if (registration.installing) report('Download e preparazione dei file in corso…')
        else report('Nessun nuovo aggiornamento rilevato.')
      }
    } catch (e) {
      console.error('PWA update:', e)
      syncWaiting()
      report('Verifica non riuscita: ' + e.message, true)
    } finally { checking = false; $('checkUpdates').disabled = false }
  }
  let preparing = false
  async function apply() {
    if (preparing || updating || !syncWaiting()) return
    if (!confirm('Aggiornare ora? Salva prima le impostazioni e termina le acquisizioni. Il contenuto non salvato potrebbe andare perso.')) return
    preparing = true
    try {
      if (!await beforeUpdate()) { report('Aggiornamento rinviato: acquisizione corrente non memorizzata.', true); return }
    } catch (error) { report('Aggiornamento rinviato: ' + error.message, true); return }
    finally { preparing = false }
    const worker = registration.waiting
    if (!worker) { report('Aggiornamento non più in attesa. Ripeti la verifica.'); return }
    updating = true
    syncWaiting()
    report('Attivazione aggiornamento in corso…')
    try {
      worker.postMessage({ type: 'SKIP_WAITING' })
      timer = setTimeout(() => {
        updating = false
        syncWaiting()
        report('Attivazione non confermata. Chiudi e riapri l’app dopo aver salvato il lavoro.', true)
      }, 30000)
    } catch (e) {
      updating = false; syncWaiting(); report('Aggiornamento non riuscito: ' + e.message, true)
    }
  }
  $('applyUpdate').onclick = $('settingsApplyUpdate').onclick = apply
  $('checkUpdates').onclick = check
  window.addEventListener('online', () => { network(); check() })
  window.addEventListener('offline', () => { network(); if (!syncWaiting()) report('Offline: controllo rinviato.') })
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; installState() })
  window.addEventListener('appinstalled', () => { deferred = null; installState() })
  matchMedia('(display-mode: standalone)').addEventListener?.('change', installState)
  $('iosInstall').onclick = () => { $('iosHelp').hidden = !$('iosHelp').hidden }
  $('installApp').onclick = async () => {
    if (!deferred) return
    const prompt = deferred; deferred = null; installState()
    try { await prompt.prompt(); await prompt.userChoice } catch (e) { $('pwaStatus').textContent = 'Installazione: ' + e.message }
  }
  network(); installState()
  if (!('serviceWorker' in navigator)) { report('Service Worker non supportato.', true); return }
  if (import.meta.env.DEV) { report('Aggiornamenti PWA disponibili nella build di produzione.'); return }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) { clearTimeout(timer); location.reload() }
    else { syncWaiting(); report('Service Worker attivo o cambiato. Se necessario, riapri l’app dopo aver salvato.') }
  })
  async function register() {
    try {
      const base = new URL(import.meta.env.BASE_URL, document.baseURI)
      registration = await navigator.serviceWorker.register(new URL('sw.js', base), { updateViaCache: 'none' })
      registration.addEventListener('updatefound', () => watch(registration.installing))
      watch(registration.installing)
      syncWaiting()
      await check()
    } catch (e) { report('Registrazione PWA non riuscita: ' + e.message, true); console.error(e) }
  }
  register()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
  window.addEventListener('pageshow', () => { if (registration) check() })
  setInterval(() => { if (!document.hidden) check() }, 60000)
}
