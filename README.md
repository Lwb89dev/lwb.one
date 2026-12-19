# lwb.one

An English-language personal website built with Astro: a Markdown blog, an editable philosophy page, a handmade store, and a window into LWB’s public GitHub projects. The static site has no backend, tracking, or external font requests.

## Local development

Use the Node version required by `package.json` and the existing dependencies.

```bash
npm run manage   # local content dashboard + development preview
npm run dev      # http://localhost:4321; includes clearly marked drafts
npm test         # checkout logic tests
npm run build    # Astro/TypeScript checks and production files in dist/
npm run preview  # preview the production build
```

## Orbit navigation

Orbit replaces the old sidebar with six permanent navigation tiles. It stays fixed on the left on desktop and becomes a fixed, compact navigation grid at the bottom on smaller screens. While the page scrolls, Orbit slides out of view and returns after 300 ms without scrolling. Keyboard focus and an active search keep it accessible. Search runs locally over the published content; no navigation preference is stored.

## Local content dashboard

Run `npm run manage` and open **http://127.0.0.1:4323**. The Italian-language local dashboard edits posts, the philosophy, products and photos, and public BTCPay settings. It also provides separate, explicit steps for checks, a local commit, and a push using your configured Git identity. It binds only to loopback and is excluded from the public build.

Start with [the local management guide](docs/GESTIONE-LOCALE.md) and [the Bitcoin activation guide](docs/PAGAMENTI-BITCOIN.md).

## Write your philosophy

Edit **`src/content/pages/philosophy.md`**. Replace the placeholder heading and text with your own words. Markdown headings, links, lists, and quotations are supported. The page lives at `/philosophy/`.

## Publish a blog post

Add a Markdown file in `src/content/blog/`. Its filename becomes its URL.

```yaml
---
titolo: A new note from the workbench
descrizione: A short description for the journal and RSS feed.
pubblicato: 2026-12-19
categoria: woodworking  # woodworking | linux | field-notes
bozza: false           # true = development only
---
```

The existing content field names remain compatible with the original project. All public text is English. Posts are sorted by publication date. Topic pages and the RSS feed update automatically.

## Add a store piece

Add a Markdown file in `src/content/bottega/`. The `esempio-*` files are draft examples and never appear in the production build.

Fields: `titolo`, `descrizione`, `prezzoEur`, `stato` (`disponibile`, `in-lavorazione`, `venduto`), `essenza`, and optional `misure`, `finitura`, `foto`, `fotoAlt`, `btcpayId`, `bozza`.

Place photographs beside the Markdown file and reference them with `foto: ./board.jpg`. Without a photograph, a wood-grain illustration is shown. Remove location metadata before publishing images.

Store URLs use `/store/`. A purchase button is shown only when the piece is available, has a `btcpayId`, and checkout is configured and enabled. BTCPay lets the customer select Lightning or on-chain.

## GitHub

The public account and display label are configured in `src/site.config.ts`. Selected public projects in `src/data/github.ts` render immediately, including with JavaScript disabled. When the section approaches the viewport, the browser requests the most recently pushed public repositories from GitHub’s public API. No token is needed. Requests omit credentials and referrers. If GitHub is unavailable or rate-limited, the selected projects and profile links remain usable.

## Enable Bitcoin checkout: Lightning and on-chain

1. Set up BTCPay Server with both Bitcoin on-chain and Lightning payment methods enabled.
2. Create a store and a **Point of Sale** app.
3. Create one item per piece. Match its ID to `btcpayId`, set its EUR price, and use inventory `1` for unique pieces.
4. Disable discounts and tips; configure checkout to collect shipping details.
5. Enter the public BTCPay URL and POS app ID in the local dashboard under Bitcoin payments. Settings are stored in `src/data/shop.json`; checkout starts disabled.
6. Publish shipping, returns, seller details, and privacy terms in `src/pages/buying-guide.astro` before opening the store.
7. Complete small test purchases using both Lightning and on-chain, check settlement, shipping information and inventory, then enable checkout before opening real sales.

The authoritative price is the price configured in BTCPay; keep Markdown display prices aligned. After a sale, set `stato: venduto` and rebuild.

## Deployment

The source repository is [Lwb89dev/lwb.one](https://github.com/Lwb89dev/lwb.one). A Git push updates the repository; publishing the public site also requires a configured hosting provider.

`npm run build` generates static files in `dist/`. Deploy them to your static host. The original `/info/`, `/bottega/`, `/come-si-compra/`, and Italian topic URLs remain as static redirects.
