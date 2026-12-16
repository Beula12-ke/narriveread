import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Uploads a cover image into the uploader's own folder and returns its storage path. */
export async function uploadCover(userId: string, bookId: string, file: File): Promise<string> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Covers must be JPG, PNG or WebP images.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Covers must be 5 MB or smaller.");
  const path = `${userId}/${bookId}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("book-covers")
    .upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return path;
}

/** Short-lived viewing links for cover paths (covers live in a private bucket). */
export function useCoverUrls(paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))].sort();
  return (
    useQuery({
      queryKey: ["cover-urls", list.join("|")],
      enabled: list.length > 0,
      staleTime: 30 * 60 * 1000,
      queryFn: async () => {
        const { data, error } = await supabase.storage
          .from("book-covers")
          .createSignedUrls(list, 3600);
        if (error) throw error;
        return new Map<string, string>(
          data.filter((d) => d.signedUrl).map((d) => [d.path ?? "", d.signedUrl as string]),
        );
      },
    }).data ?? new Map<string, string>()
  );
}

export function useRoles(userId: string) {
  return useQuery({
    staleTime: 30_000,
    queryKey: ["roles", userId],
    queryFn: async () => {
      const [a, c, m] = await Promise.all([
        supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
        supabase.rpc("has_role", { _user_id: userId, _role: "contributor" }),
        supabase.rpc("is_active_member", { _user_id: userId }),
      ]);
      return { admin: Boolean(a.data), contributor: Boolean(c.data), member: Boolean(m.data) };
    },
  });
}
