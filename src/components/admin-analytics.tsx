import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

type Kpis = {
  total_books: number;
  total_users: number;
  active_memberships: number;
  listening_seconds: number;
  purchases_paid: number;
  revenue_total: number;
  pending_reviews: number;
  pending_applications: number;
  contact_last_7d: number;
};

function fmtMinutes(seconds: number) {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function AdminAnalytics() {
  const { data: kpis, isLoading: kLoading } = useQuery({
    queryKey: ["admin-kpis"],
    staleTime: 60_000,
    queryFn: async () => {
      // @ts-expect-error admin_kpis not in generated types
      const { data, error } = await supabase.rpc("admin_kpis").single();
      if (error) throw error;
      return data as unknown as Kpis;
    },
  });

  const { data: signups = [] } = useQuery({
    queryKey: ["admin-signups"],
    staleTime: 60_000,
    queryFn: async () => {
      // @ts-expect-error admin_signups_daily not in generated types
      const { data, error } = await supabase.rpc("admin_signups_daily", { _days: 30 });
      if (error) throw error;
      return (data ?? []) as unknown as { day: string; count: number }[];
    },
  });

  const { data: listening = [] } = useQuery({
    queryKey: ["admin-listening"],
    staleTime: 60_000,
    queryFn: async () => {
      // @ts-expect-error admin_listening_daily not in generated types
      const { data, error } = await supabase.rpc("admin_listening_daily", { _days: 30 });
      if (error) throw error;
      return (data ?? []) as unknown as { day: string; seconds: number }[];
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin-categories"],
    staleTime: 60_000,
    queryFn: async () => {
      // @ts-expect-error admin_books_by_category not in generated types
      const { data, error } = await supabase.rpc("admin_books_by_category");
      if (error) throw error;
      return (data ?? []) as unknown as { category: string; count: number }[];
    },
  });

  const { data: topReads = [] } = useQuery({
    queryKey: ["admin-top-reads"],
    staleTime: 60_000,
    queryFn: async () => {
      // @ts-expect-error admin_top_books_by_reads not in generated types
      const { data, error } = await supabase.rpc("admin_top_books_by_reads", { _limit: 10 });
      if (error) throw error;
      return (data ?? []) as unknown as {
        id: string;
        title: string;
        author: string;
        read_count: number;
        rating: number;
      }[];
    },
  });

  const { data: topRated = [] } = useQuery({
    queryKey: ["admin-top-rated"],
    staleTime: 60_000,
    queryFn: async () => {
      // @ts-expect-error admin_top_books_by_rating not in generated types
      const { data, error } = await supabase.rpc("admin_top_books_by_rating", { _limit: 10 });
      if (error) throw error;
      return (data ?? []) as unknown as {
        id: string;
        title: string;
        author: string;
        rating: number;
        rating_count: number;
      }[];
    },
  });

  if (kLoading || !kpis) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <KpiCard label="Published books" value={kpis.total_books} />
        <KpiCard label="Total users" value={kpis.total_users} />
        <KpiCard label="Active memberships" value={kpis.active_memberships} />
        <KpiCard label="Listening time" value={fmtMinutes(kpis.listening_seconds)} />
        <KpiCard
          label="Paid purchases"
          value={kpis.purchases_paid}
          sub={`KES ${Number(kpis.revenue_total).toLocaleString()}`}
        />
        <KpiCard
          label="Pending reviews"
          value={kpis.pending_reviews}
          highlight={kpis.pending_reviews > 0}
        />
        <KpiCard
          label="Pending applications"
          value={kpis.pending_applications}
          highlight={kpis.pending_applications > 0}
        />
        <KpiCard label="Contact (7d)" value={kpis.contact_last_7d} />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sign-ups (last 30 days)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={signups}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tickFormatter={(v) => v.slice(5)} fontSize={11} />
                <YAxis fontSize={11} allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#e8a537"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Listening minutes (last 30 days)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={listening.map((r) => ({ day: r.day, minutes: Math.round(r.seconds / 60) }))}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tickFormatter={(v) => v.slice(5)} fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="minutes"
                  stroke="#e8a537"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Books by category</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" fontSize={11} allowDecimals={false} />
                  <YAxis type="category" dataKey="category" fontSize={11} width={120} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#e8a537" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top books by reads</CardTitle>
          </CardHeader>
          <CardContent>
            {topReads.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reads yet.</p>
            ) : (
              <ul className="divide-y text-sm">
                {topReads.map((b, i) => (
                  <li key={b.id} className="flex items-center justify-between py-2">
                    <span className="truncate">
                      <span className="text-muted-foreground mr-2">#{i + 1}</span>
                      {b.title}
                    </span>
                    <span className="ml-2 shrink-0 text-muted-foreground">
                      {b.read_count} reads · ★ {b.rating}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top rated books</CardTitle>
          </CardHeader>
          <CardContent>
            {topRated.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Need at least 3 ratings per book to appear here.
              </p>
            ) : (
              <ul className="divide-y text-sm">
                {topRated.map((b, i) => (
                  <li key={b.id} className="flex items-center justify-between py-2">
                    <span className="truncate">
                      <span className="text-muted-foreground mr-2">#{i + 1}</span>
                      {b.title}
                    </span>
                    <span className="ml-2 shrink-0 text-muted-foreground">
                      ★ {b.rating} ({b.rating_count})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: number | string;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "border-primary" : undefined}>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}
