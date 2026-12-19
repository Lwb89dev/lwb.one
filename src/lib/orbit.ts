import type { CollectionEntry } from "astro:content";

export interface OrbitEntry {
  title: string;
  description: string;
  href: string;
  kind: "Note" | "Woodwork" | "Page";
  draft: boolean;
}

const entryPath = (section: string, id: string) =>
  `/${section}/${id.split("/").map(encodeURIComponent).join("/")}/`;

export function buildOrbit({
  pathname,
  posts,
  pieces,
  categories,
}: {
  pathname: string;
  posts: CollectionEntry<"blog">[];
  pieces: CollectionEntry<"bottega">[];
  categories: Record<string, string>;
}) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const currentPost = posts.find((post) => entryPath("blog", post.id) === path);
  const currentPiece = pieces.find(
    (piece) => entryPath("store", piece.id) === path,
  );
  const others = posts.filter((post) => post.id !== currentPost?.id);
  const sameTopic = currentPost
    ? others.filter(
        (post) => post.data.categoria === currentPost.data.categoria,
      )
    : [];
  const recent = (sameTopic.length ? sameTopic : others).slice(0, 3);
  const topics = Object.entries(categories)
    .map(([id, title]) => ({
      id,
      title,
      count: posts.filter((post) => post.data.categoria === id).length,
    }))
    .filter((topic) => topic.count > 0);
  const relatedPieces = pieces
    .filter((piece) => piece.id !== currentPiece?.id)
    .slice(0, 2);
  const entries: OrbitEntry[] = [
    {
      title: "Philosophy",
      description: "My philosophy, in my own words.",
      href: "/philosophy/",
      kind: "Page",
      draft: false,
    },
    ...posts.map(({ id, data }) => ({
      title: data.titolo,
      description: `${categories[data.categoria] ?? ""} ${data.descrizione}`,
      href: entryPath("blog", id),
      kind: "Note" as const,
      draft: data.bozza,
    })),
    ...pieces.map(({ id, data }) => ({
      title: data.titolo,
      description: `${data.essenza} ${data.descrizione}`,
      href: entryPath("store", id),
      kind: "Woodwork" as const,
      draft: data.bozza,
    })),
  ];
  return { currentPost, currentPiece, recent, topics, relatedPieces, entries };
}

const normalized = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function searchOrbit(entries: OrbitEntry[], query: string, limit = 6) {
  const terms = normalized(query.trim().slice(0, 100))
    .split(/\s+/)
    .filter(Boolean);
  if (!terms.length) return [];
  return entries
    .filter((entry) => {
      const haystack = normalized(
        `${entry.title} ${entry.description} ${entry.kind}`,
      );
      return terms.every((term) => haystack.includes(term));
    })
    .slice(0, Math.max(0, Math.min(20, limit)));
}
