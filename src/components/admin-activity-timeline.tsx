import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";

type Row = {
  created_at: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
};

export function AdminActivityTimeline() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-activity"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_activity_timeline")
        .select("created_at, actor_email, action, target_type, target_id")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading activity…</p>;
  if (!data || data.length === 0) {
    return <p className="text-sm text-muted-foreground">No activity yet.</p>;
  }

  return (
    <div className="rounded-lg border">
      <div className="border-b px-4 py-3">
        <h3 className="font-semibold">Recent admin activity</h3>
      </div>
      <ul className="divide-y">
        {data.map((row, i) => (
          <li key={`${row.created_at}-${i}`} className="px-4 py-3 text-sm">
            <span className="font-medium">{row.actor_email || "system"}</span>{" "}
            <span className="text-muted-foreground">{row.action}</span>{" "}
            <span>{row.target_type}</span>{" "}
            <span className="text-xs text-muted-foreground">
              · {formatDistanceToNow(new Date(row.created_at), { addSuffix: true })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
