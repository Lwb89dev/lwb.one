import shop from './data/shop.json';
// Public settings only. These values may be included in the HTML.

export const SITE = {
  name: 'lwb.one',
  title: 'lwb.one — Wood, code & a curious mind',
  description:
    'An independent corner of the internet for woodworking, Linux, open source, and things made with care.',
};

export const CATEGORIE = {
  woodworking: 'Woodworking',
  linux: 'Linux',
  'field-notes': 'Field notes',
} as const;

export type Categoria = keyof typeof CATEGORIE;

export const GITHUB = { username: 'Lwb89dev', label: 'LWB' };

export const SHOP = shop;
