import { editionPaths, type Volume } from '../../../../lib/books';

export const getStaticPaths = editionPaths;

export function GET({ props }: { props: { volume: Volume } }) {
  const { pages, book } = props.volume;
  return Response.json(
    pages.map(({ url, title, short, chapter, excerpt }) => ({
      url,
      name: title,
      short,
      group: chapter?.name ?? book.title,
      excerpt,
    })),
  );
}
