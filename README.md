# Hyrox Head Judge Penalty (HJ Penalty)

PWA per acquisire QR Code, barcode e testo OCR, gestire lo storico locale e condividere messaggi e immagini.

Applicazione: https://francescoravasi.github.io/HJ-Penalty/

## Sviluppo

Richiede Node.js 24 e npm. Eseguire `npm ci`, `npm run build`, `npm run preview`. Il prebuild prepara automaticamente le risorse OCR locali. Per lo sviluppo con `npm run dev`, eseguire prima `node scripts/prepare-ocr.mjs`.

## Pubblicazione

GitHub Actions compila e pubblica `dist` a ogni push su main, oppure su avvio manuale. Impostare Settings > Pages > Source: GitHub Actions.

## Dati e offline

Storico e impostazioni sono locali al browser e all'origine. Esportare lo storico prima di cambiare indirizzo o cancellare dati. Il funzionamento offline richiede il completamento della cache iniziale; la consegna dei messaggi tramite servizi esterni richiede connettività. Il sito e il repository sono pubblici.

Progetto indipendente; non implica affiliazione ufficiale con HYROX.
