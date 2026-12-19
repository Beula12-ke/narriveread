import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useNavigate,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";

import appCss from "../styles.css?url";
import { AccountProvider, useAccount } from "@/components/account-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { WelcomeModal } from "@/components/welcome-modal";
import { Footer } from "@/components/footer";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export function HeaderSearch() {
  const navigate = useNavigate();
  const routerQ = useRouterState({ select: (s) => String(s.location.search?.q ?? "") });
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(routerQ);
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    if (document.activeElement !== inputRef.current) setQ(routerQ);
  }, [routerQ]);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (debounced === "") return;
    void navigate({
      to: "/explore",
      search: (prev) => ({ ...prev, q: debounced }),
      replace: true,
    });
  }, [debounced, navigate]);

  function submit() {
    const value = q.trim();
    void navigate({
      to: "/explore",
      search: (prev) => ({ ...prev, q: value }),
      replace: true,
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) void navigate({ to: "/explore", search: { q } });
      }}
      className="relative hidden w-72 items-center md:flex"
      role="search"
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground"
      />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search title, author..."
        aria-label="Search books"
        autoComplete="off"
        className="h-10 w-full rounded-full border bg-card pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Narriva Read — Audiobook studio" },
      { name: "description", content: "Your books, read aloud. Narriva Read audiobook studio." },
      { property: "og:title", content: "Narriva Read — Audiobook studio" },
      {
        property: "og:description",
        content: "Your books, read aloud. Narriva Read audiobook studio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://narrivaread.com/og-image.png" },
      { name: "twitter:image", content: "https://narrivaread.com/og-image.png" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Work+Sans:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const onScroll = () => {
      const header = document.querySelector("header");
      if (header) {
        header.classList.toggle("scrolled", window.scrollY > 20);
      }
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('narriva-theme') || 'dark';
                  if (['light','dark','eye'].indexOf(t) === -1) t = 'dark';
                  document.documentElement.classList.add(t);
                  document.documentElement.dataset.theme = t;
                  document.documentElement.style.colorScheme = t === 'dark' ? 'dark' : 'light';
                } catch (e) {}
              })();
            `,
          }}
        />
        <HeadContent />
      </head>
      <body>
        <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur">
          {children}
        </header>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { user } = useAccount();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <ThemeProvider>
        <AccountProvider>
          <Outlet />
          {user && <WelcomeModal />}
          <Footer />
          <div className="fixed bottom-4 right-4 z-40 rounded-full border bg-card/90 p-1 shadow-lg backdrop-blur-md">
            <ThemeToggle />
          </div>
          <Toaster />
        </AccountProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
