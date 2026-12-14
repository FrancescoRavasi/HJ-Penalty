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
    $('networkState').textContent = navigator.onLine ? 'â— ONLINE' : 'â— OFFLINE'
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
      if (worker.state === 'installing') report('Download e preparazione dei file in corsoâ€¦')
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
      if (!syncWaiting()) report('Verifica aggiornamenti in corsoâ€¦')
      await registration.update()
      watch(registration.installing)
      if (!syncWaiting()) {
        if (registration.installing) report('Download e preparazione dei file in corsoâ€¦')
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
    if (!worker) { report('Aggiornamento non piÃ¹ in attesa. Ripeti la verifica.'); return }
    updating = true
    syncWaiting()
    report('Attivazione aggiornamento in corsoâ€¦')
    try {
      worker.postMessage({ type: 'SKIP_WAITING' })
      timer = setTimeout(() => {
        updating = false
        syncWaiting()
        report('Attivazione non confermata. Chiudi e riapri lâ€™app dopo aver salvato il lavoro.', true)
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
    else { syncWaiting(); report('Service Worker attivo o cambiato. Se necessario, riapri lâ€™app dopo aver salvato.') }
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

  // ModalitÃ  B: Online Token Verification every 300 seconds (5 minutes)
  const WORKER_VERIFY_URL = import.meta.env.MODE === 'test'
    ? 'http://localhost:8787/api/verify'
    : 'https://hj-penalty-link-manager.fraravas.workers.dev/api/verify'
  const AUTH_LAST_OK_KEY = 'hj_auth_last_validated_at'
  const AUTH_LAST_TOKEN_KEY = 'hj_auth_last_validated_token'
  const AUTH_OFFLINE_GRACE_MS = 24 * 60 * 60 * 1000
  const AUTH_CHECK_INTERVAL_MS = 5 * 60 * 1000
  const AUTH_TIMEOUT_MS = 12000

  let authToken = null
  let authOverlay = null
  let authCheckPromise = null
  let lastVerifiedAt = 0

  try {
    lastVerifiedAt = Number(localStorage.getItem(AUTH_LAST_OK_KEY)) || 0
  } catch (e) {
    console.error('Auth storage read error:', e)
  }

  function setAuthLocked(locked, message = '') {
    const mainScreen = $('mainScreen')

    if (locked) {
      if (mainScreen) mainScreen.inert = true

      if (!authOverlay) {
        authOverlay = document.createElement('div')
        authOverlay.id = 'authBlockScreen'

        Object.assign(authOverlay.style, {
          position: 'fixed',
          inset: '0',
          zIndex: '99999',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          boxSizing: 'border-box',
          background: '#0f172a',
          color: '#f8fafc',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          textAlign: 'center'
        })

        const card = document.createElement('div')
        Object.assign(card.style, {
          background: '#1e293b',
          padding: '32px',
          borderRadius: '16px',
          border: '1px solid #334155',
          maxWidth: '450px',
          width: '100%',
          boxSizing: 'border-box'
        })

        const heading = document.createElement('h1')
        heading.textContent = 'Accesso non disponibile'
        Object.assign(heading.style, {
          color: '#f87171',
          fontSize: '24px'
        })

        const description = document.createElement('p')
        description.id = 'authBlockMessage'
        Object.assign(description.style, {
          color: '#cbd5e1',
          lineHeight: '1.6'
        })

        const note = document.createElement('p')
        note.textContent = 'Se disponi di un link di distribuzione, aprilo nuovamente. I dati locali e lo storico delle penalitÃ  rimangono sul dispositivo.'
        Object.assign(note.style, {
          color: '#94a3b8',
          fontSize: '14px',
          lineHeight: '1.5'
        })

        card.append(heading, description, note)
        authOverlay.appendChild(card)
        document.body.appendChild(authOverlay)
      }

      $('authBlockMessage').textContent = message
    } else {
      if (authOverlay) {
        authOverlay.remove()
        authOverlay = null
      }

      if (mainScreen) mainScreen.inert = false
    }
  }

  function applyOfflineGrace() {
    const now = Date.now()
    let lastVerifiedToken = null

    try {
      lastVerifiedToken = localStorage.getItem(AUTH_LAST_TOKEN_KEY)
    } catch (e) {
      console.error('Auth token validation read error:', e)
    }

    const graceValid =
      lastVerifiedToken === authToken &&
      lastVerifiedAt > 0 &&
      now >= lastVerifiedAt &&
      now - lastVerifiedAt <= AUTH_OFFLINE_GRACE_MS

    if (graceValid) {
      setAuthLocked(false)
    } else {
      setAuthLocked(
        true,
        'Non Ã¨ possibile verificare lâ€™autorizzazione. Ãˆ necessaria una connessione Internet e una verifica valida per utilizzare lâ€™app.'
      )
    }
  }

  function clearOfflineAuthorization() {
    lastVerifiedAt = 0

    try {
      localStorage.removeItem(AUTH_LAST_OK_KEY)
      localStorage.removeItem(AUTH_LAST_TOKEN_KEY)
    } catch (e) {
      console.error('Auth storage cleanup error:', e)
    }
  }

  async function verifyAuthToken() {
    if (authCheckPromise) return authCheckPromise

    const check = (async () => {
      if (!authToken) {
        setAuthLocked(
          true,
          'Token di accesso assente. Per utilizzare HJ Penalty devi aprire lâ€™app attraverso un link di distribuzione valido.'
        )
        return
      }

      if (!navigator.onLine) {
        applyOfflineGrace()
        return
      }

      const controller = new AbortController()
      const timeoutId = setTimeout(
        () => controller.abort(),
        AUTH_TIMEOUT_MS
      )

      try {
        const url = `${WORKER_VERIFY_URL}?token=${encodeURIComponent(authToken)}`

        const response = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = await response.json()

        if (data.success === true && data.valid === true) {
          lastVerifiedAt = Date.now()

          try {
            localStorage.setItem(
              AUTH_LAST_OK_KEY,
              String(lastVerifiedAt)
            )
            localStorage.setItem(
              AUTH_LAST_TOKEN_KEY,
              authToken
            )
          } catch (e) {
            console.error('Auth storage write error:', e)
          }

          setAuthLocked(false)
          return
        }

        if (data.success === true && data.valid === false) {
          clearOfflineAuthorization()

          const reason = typeof data.reason === 'string'
            ? data.reason
            : 'NON_VALIDO'

          setAuthLocked(
            true,
            `Questo link di accesso non Ã¨ valido (${reason}). L'utilizzo dell'applicazione Ã¨ stato sospeso dall'amministratore.`
          )
          return
        }

        throw new Error('Risposta di verifica non valida')
      } catch (e) {
        console.error('Token verification error:', e)
        applyOfflineGrace()
      } finally {
        clearTimeout(timeoutId)
      }
    })()

    authCheckPromise = check

    try {
      await check
    } finally {
      authCheckPromise = null
    }
  }

  // Recupera il token dal link oppure dalla memoria locale.
  try {
    const params = new URLSearchParams(window.location.search)
    const suppliedToken = params.get('token')

    if (suppliedToken) {
      authToken = suppliedToken

      try {
        localStorage.setItem('hj_auth_token', authToken)
      } catch (e) {
        console.error('Auth token storage error:', e)
      }

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname + window.location.hash
      )
    } else {
      authToken = localStorage.getItem('hj_auth_token')
    }
  } catch (e) {
    console.error('Auth token retrieval error:', e)
    authToken = null
  }

  // L'app parte sempre bloccata fino alla verifica dell'autorizzazione.
  setAuthLocked(
    true,
    authToken
      ? 'Verifica dellâ€™autorizzazione in corsoâ€¦'
      : 'Token di accesso assente. Per utilizzare HJ Penalty devi aprire lâ€™app attraverso un link di distribuzione valido.'
  )


  // Verifica immediata all'avvio.
  verifyAuthToken()

  // Verifica quando Safari torna in primo piano.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) verifyAuthToken()
  })

  window.addEventListener('pageshow', () => {
    verifyAuthToken()
  })

  // Verifica immediata al ripristino della connessione.
  window.addEventListener('online', () => {
    verifyAuthToken()
  })

  // Verifica periodica ogni 5 minuti.
  setInterval(() => {
    if (!document.hidden) verifyAuthToken()
  }, AUTH_CHECK_INTERVAL_MS)
}
