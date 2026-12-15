import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type Row = {
  created_at: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
};

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function AdminActivityTimeline() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-activity"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_activity", { _limit: 20 });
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
            <span className="text-xs text-muted-foreground">· {timeAgo(row.created_at)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
