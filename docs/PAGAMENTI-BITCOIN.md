# Attivare Bitcoin: Lightning e on-chain

Il sito è predisposto per usare il checkout BTCPay senza forzare un singolo metodo di pagamento. Il pulsante “Pay with Bitcoin” apre l’invoice del prodotto; BTCPay offre i metodi che hai attivato nel suo store.

**Stato iniziale:** checkout disabilitato. Non è stato creato un server BTCPay, collegato un wallet o effettuato un pagamento reale.

## 1. Scegli e prepara l’istanza BTCPay

Serve un’istanza BTCPay, ospitata da te o da un servizio che scegli. Questa configurazione è separata dall’hosting statico del sito. Segui la [guida ufficiale BTCPay](https://docs.btcpayserver.org/Guide/) per creare il tuo store.

Nel tuo store configura **entrambi**:

- **Bitcoin on-chain**, collegando il wallet tramite gli strumenti di BTCPay;
- **Lightning**, con uno dei metodi supportati dall’istanza.

Il pannello locale del sito non deve ricevere seed, chiavi private, password, connessioni al nodo o API key. La [documentazione wallet](https://docs.btcpayserver.org/Wallet/) e la [guida Lightning](https://docs.btcpayserver.org/LightningNetwork/) descrivono le opzioni e le relative responsabilità.

## 2. Crea l’app Point of Sale

Nello store BTCPay crea un’app **Point of Sale** e aggiungi i prodotti:

- prezzo fisso in EUR;
- stesso ID del campo “ID prodotto in BTCPay” nel pannello locale;
- inventario coerente con i pezzi disponibili, `1` per un pezzo unico;
- nessuna modifica libera del prezzo da parte del cliente; controlla sconti e mance prima dell’apertura.

La vetrina invia l’ID del prodotto, **non il prezzo**: l’importo autorevole viene deciso da BTCPay. Consulta la [documentazione delle app](https://docs.btcpayserver.org/Apps/).

## 3. Spedizioni e liquidazione

Configura un modulo per l’indirizzo del cliente e collegalo al checkout del Point of Sale. Definisci le spese di spedizione e verifica il totale sul checkout. Il [Form Builder](https://docs.btcpayserver.org/Forms/) supporta raccolta dei dati e aggiustamenti per la spedizione.

Definisci anche la politica di conferma Bitcoin dello store. Per l’on-chain, “transazione inviata” o “processing” non significa “settled”: attendi lo stato di liquidazione prima di spedire. Lightning usa la propria conferma del pagamento. Le [impostazioni dello store](https://docs.btcpayserver.org/FAQ/Stores/) spiegano stati e conferme.

Pubblica condizioni, spedizioni, resi e informativa per i dati del cliente nella pagina `src/pages/buying-guide.astro` prima di aprire le vendite.

## 4. Collega il sito

Avvia `npm run manage`, apri **Pagamenti Bitcoin** e inserisci:

1. URL pubblico HTTPS della tua istanza, ad esempio `https://pay.example.com`;
2. ID dell’app Point of Sale, non l’ID dello store.

Non servono credenziali. Il sito salva soltanto questi valori pubblici in `src/data/shop.json`.

Prima di esporre prodotti reali, prepara un prodotto di prova con un piccolo prezzo e inventario adeguato. Per provarlo nell’anteprima locale, puoi lasciare il prodotto in bozza e attivare il checkout **solo nella copia locale**, senza commit o push.

## 5. Verifica prima di pubblicare

- Il prodotto corretto viene caricato, con prezzo, eventuale spedizione e importo finale attesi.
- Il checkout offre sia Bitcoin on-chain sia Lightning.
- Un piccolo acquisto con ciascun metodo raggiunge lo stato settled in BTCPay.
- I dati di spedizione sono disponibili nell’ordine.
- Un articolo venduto non può essere acquistato una seconda volta oltre l’inventario consentito.
- Le condizioni e i dati dello store sono completi.

Il semplice test del pulsante non verifica wallet, liquidità, liquidazione, inventario o spedizione. Queste prove richiedono l’istanza reale e i tuoi strumenti di pagamento.

Dopo le verifiche abilita il checkout nel pannello, salva e segui il flusso controllo → commit → push. Le modifiche sono pubbliche soltanto dopo il deploy sull’hosting.

## Gestione ordinaria

Controlla ordini e stato delle invoice in BTCPay. Aggiorna disponibilità e prezzi anche nel pannello del sito. Per pagamenti scaduti, parziali o invalidi, controlla l’invoice in BTCPay prima di richiedere un altro pagamento. I rimborsi non sono gestiti automaticamente dal sito statico.
