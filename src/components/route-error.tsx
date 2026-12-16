import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: { error: unknown; reset?: () => void }) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div className="mx-auto w-full max-w-lg rounded-lg border border-destructive/50 bg-card p-6 text-center">
      <p className="font-semibold">Couldn't load this page</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      <Button
        className="mt-4"
        onClick={() => {
          if (reset) reset();
          else window.location.reload();
        }}
      >
        Try again
      </Button>
    </div>
  );
}
