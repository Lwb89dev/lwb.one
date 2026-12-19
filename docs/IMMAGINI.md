# Immagini del sito

Le tre immagini di ambientazione sono generate con lo strumento integrato ImageGen e salvate in WebP. La galleria si sfoglia con le frecce. Le foto dei prodotti in vendita si caricano separatamente dal pannello locale.

## Come sostituirle

1. Prepara una foto orizzontale in WebP, larga circa 1940 pixel, con il soggetto a destra e lo spazio a sinistra abbastanza scuro da leggere il testo.
2. Sostituisci il file in `src/assets/` mantenendo il nome indicato qui sotto. Se cambia il soggetto, aggiorna anche `label` e `alt` in `src/components/Showcase.astro`.
3. Controlla la home e la pagina associata con `npm run dev`, anche restringendo la finestra. Su telefono il ritaglio privilegia la parte destra della foto.
4. Le modifiche al tema e alla galleria si pubblicano da Git. Il pannello locale gestisce i contenuti e le foto dei singoli prodotti.

## Prompt originali

### `src/assets/plane.webp` — apertura e filosofia

Ultra wide 2.4:1 horizontal, cinematic editorial still life photograph for a master woodworker, shot on film. Absolutely real, tactile, beautiful chiaroscuro. A single classic vintage Stanley-style No. 4 smoothing hand plane resting on a thick figured oak plank on a worn workbench, surrounded by loose, paper-thin, luminous curly wood shavings. Black cast iron metal, bright steel edges, patinated brass adjuster, polished dark rosewood tote and knob, sharp intricate details. The plane is seen from a low oblique angle close up, the front knob toward the left and rear handle toward the right. Strong warm slanting natural daylight from an unseen window to the right catches curled shavings and wood pores. Dramatic dark chocolate brown workshop background, gently out of focus. Composition is very important: place the entire large hand plane on the RIGHT HALF centered at 73% across the frame and 54% down; keep it fully in frame with breathing space above and below. The entire left 46 percent is VERY dark quiet out-of-focus negative space, a receding shadowy bench, deep warm blacks in the left and top of the frame. Subtle dust in the air. Muted natural wood tones and honey highlights, restrained color grading, no orange filter. Wide landscape photograph edge to edge, no text, no legible branding, no graphic overlays, no border, no people, no split screen.

### `src/assets/bench.webp` — banco e blog

Cinematic fine art photograph, panoramic 2.4:1 horizontal, quiet documentary interior of a small traditional furniture maker's workshop. Natural morning light spilling through one tall multi-pane window at the far RIGHT onto a worn solid oak workbench with a large wooden leg vise, a few short planks, a small wooden mallet, some loose wood shavings. In the background beautiful rows of Japanese chisels and hand saws hanging on wood paneling. Dark and intimate tones, honest, textured, warm caramel and tobacco earth palette, soft atmospheric film look, understated and peaceful. Medium-wide shot from standing height. Main subject, workbench with vise and tools, framed around 70% across and 55% down, leave the left 42 percent of the photograph in deep quiet shadow behind an out-of-focus foreground of dark vertical wooden boards at left. The right half must be beautiful also when cropped to a square. No people, no text, no legible marks, no overlays, no borders, no logos.

### `src/assets/joinery.webp` — incastro e negozio

A panoramic 2.4:1 horizontal cinematic editorial photography still life of a woodworker's exquisite dovetail joinery, in real raking natural light from upper right. Macro close up of one crisp corner of a handmade open rectangular box with perfectly interlocking through dovetails of dark walnut and light honey maple, resting on a dark, used, wood workbench. Box has simple thin, straight, clean edges, fine sanded satin grain, exquisitely crafted. Authentic close texture, beautiful tactile contrast, rich but quiet earthy tones. The nearest joined corner of the box is centered at 72% across and at 52% height. Shot from slightly above corner height to see inside, three-quarter angle. The left 42 percent of frame VERY DARK empty shadowy out of focus workshop negative space. Right half of frame should also work cropped to square. Dark shadows with a warm caramel glow on the maple. Shot for a high-end furniture editorial, analogue look. No people, no other products, no text, no graphic overlays, no frame, no logos.
