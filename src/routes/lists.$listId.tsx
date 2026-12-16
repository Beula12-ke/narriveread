import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Marketplace } from "@/components/marketplace";
import { CoverImage } from "@/components/cover-image";
import { useCoverUrls } from "@/lib/covers";
import { pageHead } from "@/lib/page-head";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/lists/$listId")({
  head: () =>
    pageHead("Shared reading list — Narriva Read", "A shared reading list from Narriva Read."),
  component: PublicList,
});

type PublicBook = {
  id: string;
  title: string;
  author: string;
  cover_url: string | null;
};

type PublicItem = { books: PublicBook | null };

function PublicList() {
  const { listId } = useParams({ from: "/lists/$listId" });

  const { data, isLoading } = useQuery({
    queryKey: ["public-list", listId],
    staleTime: 30_000,
    queryFn: async () => {
      const { data: list, error: listError } = await supabase
        .from("reading_lists")
        .select("id, name, is_public")
        .eq("id", listId)
        .maybeSingle();
      if (listError) throw listError;
      if (!list || !list.is_public) return { list: null, items: [] as PublicItem[] };

      const { data: items, error: itemsError } = await supabase
        .from("reading_list_items")
        .select("books(id,title,author,cover_url)")
        .eq("list_id", listId);
      if (itemsError) throw itemsError;
      return { list, items: (items ?? []) as unknown as PublicItem[] };
    },
  });

  const coverPaths = (data?.items ?? [])
    .map((item) => item.books?.cover_url)
    .filter((path): path is string => Boolean(path));
  const covers = useCoverUrls(coverPaths);

  return (
    <Marketplace>
      <div className="mx-auto max-w-5xl px-4 py-8">
        {isLoading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : !data?.list ? (
          <div className="mx-auto max-w-md text-center">
            <p className="font-semibold">This list is private or doesn't exist</p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{data.list.name}</h1>
            <p className="text-sm text-muted-foreground">Shared reading list</p>
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
              {data.items.map((item) => {
                const book = item.books;
                if (!book) return null;
                return (
                  <Link
                    key={book.id}
                    to="/listen/$bookId"
                    params={{ bookId: book.id }}
                    className="card-hover block overflow-hidden rounded-lg border"
                  >
                    <CoverImage
                      src={covers.get(book.cover_url ?? "")}
                      title={book.title}
                      className="aspect-[2/3] w-full"
                    />
                    <div className="p-2">
                      <p className="line-clamp-1 text-sm font-medium">{book.title}</p>
                      <p className="line-clamp-1 text-xs text-muted-foreground">{book.author}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Marketplace>
  );
}
