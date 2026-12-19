import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    titolo: z.string(),
    descrizione: z.string(),
    pubblicato: z.coerce.date(),
    categoria: z.enum(['woodworking', 'linux', 'field-notes']),
    bozza: z.boolean().default(false),
  }),
});

const bottega = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/bottega' }),
  schema: ({ image }) =>
    z.object({
      titolo: z.string(),
      descrizione: z.string(),
      prezzoEur: z.number().positive(),
      stato: z.enum(['disponibile', 'in-lavorazione', 'venduto']),
      essenza: z.string(),
      misure: z.string().optional(),
      finitura: z.string().optional(),
      foto: image().optional(),
      fotoAlt: z.string().optional(),
      /** Deve coincidere con l'ID dell'articolo nel Point of Sale di BTCPay. */
      btcpayId: z.string().optional(),
      bozza: z.boolean().default(false),
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string() }),
});

export const collections = { blog, bottega, pages };
