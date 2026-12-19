# Gestire lwb.one, senza essere uno sviluppatore

Il sito pubblico è in inglese. Il pannello locale è in italiano e funziona solo sul tuo computer.

## Ogni volta che vuoi lavorare sul sito

1. Apri la cartella `lwb.one` in VS Code.
2. Apri **Terminale → Nuovo terminale**.
3. Scrivi questo comando e premi Invio:

   ```bash
   npm run manage
   ```

4. Apri **http://127.0.0.1:4323** nel browser. L’anteprima del sito è su **http://127.0.0.1:4321**.
5. Lascia il terminale aperto mentre lavori. Quando hai finito, torna al terminale e premi **Ctrl+C**. Se l’anteprima era già aperta prima del pannello, rimane in esecuzione.

Non serve WordPress, un database o un account per il pannello. Le modifiche vengono salvate nei file del progetto. Il pannello locale non viene incluso nella cartella pubblicabile `dist/`.

## Scrivere un articolo

1. Seleziona **Blog → Nuovo articolo**.
2. Scrivi titolo e descrizione in inglese; scegli data e categoria.
3. L’indirizzo viene proposto dal titolo. Una volta creato il contenuto, rimane fisso per conservare i collegamenti.
4. Scrivi il testo. I pulsanti sopra il campo aiutano con titoli, grassetto, link ed elenchi.
5. Lascia **Mantieni in bozza** selezionato finché non è pronto.
6. Premi **Salva in locale**, poi apri l’anteprima.
7. Quando vuoi pubblicarlo, togli la spunta dalla bozza, salva e segui i passaggi GitHub sotto.

Una bozza appare nell’anteprima di sviluppo, ma non nella versione di produzione. La data ordina gli articoli: una data futura non programma la pubblicazione. Per tenerlo nascosto usa sempre la bozza.

## Scrivere la filosofia

Seleziona **Filosofia**, sostituisci il testo provvisorio con le tue parole e salva. Il pannello modifica `src/content/pages/philosophy.md`.

## Gestire lo store

Seleziona **Store → Nuovo prodotto** e inserisci titolo, descrizione, prezzo in euro, legno, dimensioni e finitura. Puoi caricare una foto JPG, PNG o WebP fino a 8 MB e descriverla per chi usa un lettore di schermo. Rimuovi i dati GPS delle foto prima di caricarle.

Gli stati del pezzo sono:

- **In lavorazione**: visibile quando pubblicato, senza acquisto.
- **Disponibile**: acquistabile se checkout e ID BTCPay sono configurati.
- **Venduto**: rimane in vetrina con l’acquisto disabilitato.

La bozza è indipendente dallo stato. I tre prodotti di esempio restano bozze: sostituiscili con i tuoi pezzi; non sono inventario reale. Per togliere un contenuto dal sito senza cancellarlo, rimettilo in bozza e pubblica il cambiamento.

Le foto sono conservate in `src/content/bottega/images/`. Sostituire una foto non cancella la precedente: puoi conservarla e rimuoverla manualmente quando sei certo che non serva ad altri prodotti.

**Sito e BTCPay sono due posti diversi.** Il pannello modifica la vetrina; prodotti, prezzi, inventario, ordini e pagamenti si gestiscono anche in BTCPay. Usa lo stesso ID prodotto e lo stesso prezzo in entrambi. L’inventario BTCPay è quello che impedisce di vendere più volte un pezzo unico. Dopo una vendita, aggiorna il pezzo a “venduto” e pubblica il cambiamento.

## Salva, commit, push: cosa cambia

- **Salva in locale** modifica solo il file sul computer.
- **Commit** registra una versione dei file nel repository locale.
- **Push** invia i commit al repository GitHub configurato.
- **Deploy** mette online il sito. Va configurato sul servizio di hosting: un push da solo non basta.

Nel pannello seleziona **Salva e invia a GitHub**:

1. Controlla l’elenco dei file: sono quelli che entreranno nel commit.
2. Premi **Controlla sito e test**. Attendi il risultato.
3. Scrivi una breve descrizione, ad esempio `Add a walnut cutting board`.
4. Premi **Crea commit locale** e conferma i file elencati.
5. Premi **Push a GitHub** e conferma l’invio.

Il pannello usa la tua identità e autenticazione Git già configurate. Non cambia l’autore, non forza i push, non riscrive la cronologia e non include `.env`, dipendenze o anteprime. Se ci sono conflitti o file già in staging, si ferma per conservare il lavoro esistente. Se il push viene rifiutato, non usare `--force`: controlla la situazione con `git status` e chiedi assistenza per integrare le modifiche remote.

Se cambi un file dopo il controllo, il pannello richiede un nuovo controllo prima del commit. Se un file viene modificato mentre lo stai scrivendo, il salvataggio si interrompe senza sovrascriverlo: copia il testo che vuoi conservare, riapri la scheda e integra le modifiche.

## Repository GitHub

Il repository del progetto è **https://github.com/Lwb89dev/lwb.one**. La destinazione Git si chiama `origin`.

Su un altro computer, dopo aver installato Git e la versione di Node indicata in `package.json`:

```bash
git clone https://github.com/Lwb89dev/lwb.one.git
cd lwb.one
npm ci
npm run manage
```

Il clone crea una nuova cartella: non clonare sopra una copia che contiene già modifiche. `npm ci` installa le dipendenze esatte del lockfile. Per fare push serve un’autenticazione Git valida sul computer; il pannello non chiede né conserva password o token GitHub.

Se devi collegare una copia locale che non ha ancora `origin`, dalla cartella del progetto esegui:

```bash
git remote add origin https://github.com/Lwb89dev/lwb.one.git
```

Non eseguire questo comando se `origin` è già configurato. La guida di autenticazione è nella [documentazione GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github).

## Mettere il sito online

L’hosting non è ancora scelto. Qualunque servizio statico compatibile con Astro dovrà usare:

- repository: `Lwb89dev/lwb.one`;
- branch: quello mostrato nel pannello;
- comando di installazione: `npm ci`;
- comando di build: `npm run build`;
- cartella da pubblicare: **`dist`**;
- versione di Node compatibile con `package.json`.

Pubblica soltanto `dist`, mai la cartella del progetto o il pannello locale. Il progetto usa `https://lwb.one` come indirizzo canonico: il dominio e il relativo DNS vanno collegati all’hosting scelto. Per un indirizzo diverso, aggiorna `site` in `astro.config.mjs`; un hosting sotto un sottopercorso richiede anche la configurazione dei percorsi.

Quando il servizio è collegato a GitHub e configurato per pubblicare a ogni push, il punto 5 del flusso quotidiano avvierà anche la messa online. Finché questo collegamento non esiste, il push aggiorna solo GitHub.

## Cambiare il design o i testi della homepage

Il pannello copre articoli, filosofia, prodotti, foto e pagamenti. Per il layout e i testi della homepage usa VS Code, oppure chiedi una modifica:

| Cosa vuoi cambiare             | File                               |
| ------------------------------ | ---------------------------------- |
| Sezioni della homepage         | `src/pages/index.astro`            |
| Apertura e galleria            | `src/components/Showcase.astro`    |
| Immagini del sito              | [Guida alle immagini](IMMAGINI.md) |
| Layout e footer                | `src/layouts/Base.astro`           |
| Menu in alto e destinazioni    | `src/components/Orbit.astro`       |
| Stile del menu                 | `src/styles/orbit.css`             |
| Colori e stile generale        | `src/styles/global.css`            |
| Nome del sito e profilo GitHub | `src/site.config.ts`               |
| Pagina spedizioni e condizioni | `src/pages/buying-guide.astro`     |
| Pagamenti                      | Pannello → Pagamenti Bitcoin       |

Non inserire chiavi private, seed o password nei file del sito. Le sole impostazioni BTCPay richieste qui sono URL pubblico e ID dell’app.
