import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-provider";

type Notification = {
  id: string;
  title: string;
  body?: string | null;
  read?: boolean;
};

export function NotificationBell() {
  const { user } = useAccount();
  const { data = [], isError } = useQuery({
    queryKey: ["notifications"],
    staleTime: 30_000,
    enabled: Boolean(user),
    queryFn: async (): Promise<Notification[]> => {
      const { data, error } = await supabase.rpc("notifications");
      if (error) throw error;
      return (data ?? []) as Notification[];
    },
  });
  const unread = data.filter((notification) => !notification.read).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="marketOutline"
          size="icon"
          className="relative"
          aria-label={unread > 0 ? `Notifications (${unread} unread)` : "Notifications"}
          title="Notifications"
        >
          <Bell />
          {unread > 0 && (
            <span className="absolute right-1 top-1 size-2 rounded-full bg-market-gold ring-2 ring-market-surface" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 && <span className="text-xs text-muted-foreground">{unread} unread</span>}
          </div>
          {!user ? (
            <p className="p-2 text-sm text-muted-foreground">Sign in to see your notifications.</p>
          ) : isError ? (
            <p className="p-2 text-sm text-muted-foreground">
              Notifications aren't available right now.
            </p>
          ) : data.length === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            data.slice(0, 5).map((notification) => (
              <div
                key={notification.id}
                className="flex items-start gap-3 rounded-md p-2 transition-colors hover:bg-accent"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{notification.title}</span>
                  {notification.body && (
                    <span className="block text-xs text-muted-foreground">{notification.body}</span>
                  )}
                </span>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
