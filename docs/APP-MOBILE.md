# App sul telefono (PWA)

Il gestionale è anche l'app per il telefono: stesso codice, stesso database, nessuna app negli store.

## Cosa fa

| Funzione | Dove | Note |
|---|---|---|
| Installazione | `/installa` (pagina pubblica, senza dati) | iPhone: Safari → Condividi → Aggiungi alla schermata Home. Android: pulsante «Installa l'app» o menu di Chrome |
| Modalità campo | `/campo` | Scheda compilabile senza rete. «Invia» mette la scheda in coda sul telefono; parte da sola al ritorno della rete (all'apertura dell'app e all'evento `online`) |
| Pagina senza rete | `/offline` | Mostrata quando si apre una pagina che richiede la rete |
| Notifiche push | `/installa` (sezione per referenti e admin) | Avviso «Nuova scheda da valutare» ai referenti della zona e agli admin. Su iPhone solo con app installata (iOS 16.4+) |
| Contatore sull'icona | Tutte le pagine (referenti e admin) | Numero di schede da valutare, dove il sistema lo supporta |

## Privacy (dati di minori)

- Il service worker (`public/sw.js`) salva solo i file statici e due pagine senza dati: `/campo` (modulo vuoto) e `/offline`. Le pagine con dati e le chiamate `/api` passano sempre dalla rete.
- Sul telefono restano solo: bozze della scheda, coda di invio, elenco atleti della zona con **solo codice, squadra, categoria e reparto** (`/api/campo/atleti`). Mai nome, data di nascita, foto o video.
- Questi dati si cancellano: dopo l'invio, al logout (con avviso se ci sono schede non inviate) e comunque dopo 7 giorni (`src/lib/pwa/local-data.ts`).
- Le notifiche non contengono nomi o dati degli atleti (passano dai server di Apple/Google/Mozilla). Al logout il dispositivo viene disiscritto.
- Ogni scheda in coda ha un `clientId`: se arriva due volte, il server aggiorna la stessa scheda invece di duplicarla.

## Configurazione

Variabili d'ambiente per le notifiche (senza, le notifiche restano disattivate):

```
VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
```

Generazione: `npx web-push generate-vapid-keys`. Cambiare le chiavi disattiva le iscrizioni esistenti: gli utenti devono riattivare le notifiche.

Aggiornamenti: a ogni modifica di `public/sw.js` cambiare `VERSION`, così le vecchie cache vengono eliminate.
