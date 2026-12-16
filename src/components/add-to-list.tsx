import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAccount } from "@/components/account-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BookmarkPlus } from "lucide-react";

type List = { id: string; name: string };

export function AddToList({ bookId }: { bookId: string }) {
  const qc = useQueryClient();
  const { user } = useAccount();

  const { data: lists = [] } = useQuery({
    queryKey: ["reading-lists", user?.id],
    enabled: Boolean(user),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reading_lists")
        .select("id, name")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as List[];
    },
  });

  const add = useMutation({
    mutationFn: async (listId: string) => {
      const { error } = await supabase
        .from("reading_list_items")
        .upsert({ list_id: listId, book_id: bookId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Added to list");
      qc.invalidateQueries({ queryKey: ["reading-lists", user?.id] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't add"),
  });

  async function createList() {
    const name = prompt("List name");
    if (!name?.trim() || !user) return;
    const { data, error } = await supabase
      .from("reading_lists")
      .insert({ user_id: user.id, name: name.trim() })
      .select("id")
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data) add.mutate(data.id);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Save to list"
          className="rounded-full p-2 hover:bg-muted"
          onClick={(e) => e.stopPropagation()}
        >
          <BookmarkPlus className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuLabel>Save to…</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {lists.length === 0 ? (
          <DropdownMenuItem onSelect={createList}>+ New list</DropdownMenuItem>
        ) : (
          <>
            {lists.map((l) => (
              <DropdownMenuItem key={l.id} onSelect={() => add.mutate(l.id)}>
                {l.name}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={createList}>+ New list</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
