import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../site.config';
import { getPost } from '../lib/content';

export async function GET(context: APIContext) {
  const post = await getPost();
  return rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site!,
    customData: '<language>en-gb</language>',
    items: post.map(({ id, data }) => ({
      title: data.titolo,
      description: data.descrizione,
      pubDate: data.pubblicato,
      link: `/blog/${id}/`,
    })),
  });
}
