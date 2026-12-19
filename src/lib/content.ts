import { getCollection } from 'astro:content';

// Le bozze si vedono con `npm run dev`, mai nella build da pubblicare.
const visibile = (bozza: boolean) => import.meta.env.DEV || !bozza;

export async function getPost() {
  const post = await getCollection('blog', ({ data }) => visibile(data.bozza));
  return post.sort((a, b) => b.data.pubblicato.valueOf() - a.data.pubblicato.valueOf());
}

const ORDINE_STATO = { disponibile: 0, 'in-lavorazione': 1, venduto: 2 };

export async function getPezzi() {
  const pezzi = await getCollection('bottega', ({ data }) => visibile(data.bozza));
  return pezzi.sort(
    (a, b) =>
      ORDINE_STATO[a.data.stato] - ORDINE_STATO[b.data.stato] ||
      a.data.titolo.localeCompare(b.data.titolo, 'en'),
  );
}

export const formattaData = (data: Date) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(data);

export const formattaEuro = (valore: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(valore);

export const NOME_STATO = {
  disponibile: 'Available',
  'in-lavorazione': 'In the making',
  venduto: 'Sold',
};
