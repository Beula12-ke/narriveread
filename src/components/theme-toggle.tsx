import { Moon, Sun, Eye } from "lucide-react";
import { useTheme, type Theme } from "./theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const OPTIONS: { value: Theme; label: string; icon: typeof Sun; hint: string }[] = [
  { value: "light", label: "Light", icon: Sun, hint: "Crisp daylight" },
  { value: "dark", label: "Dark", icon: Moon, hint: "Low light" },
  { value: "eye", label: "Eye protection", icon: Eye, hint: "Warm, low blue light" },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const current = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[1]!;
  const Icon = current.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Theme: ${current.label}. Change theme`}
          title={`Theme: ${current.label}`}
          className="rounded-full p-2 hover:bg-muted"
        >
          <Icon className="h-5 w-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {OPTIONS.map((o) => {
          const Icon = o.icon;
          const active = theme === o.value;
          return (
            <DropdownMenuItem
              key={o.value}
              onClick={() => setTheme(o.value)}
              className={active ? "bg-muted/50" : undefined}
            >
              <Icon className="mr-2 h-4 w-4" />
              <div className="flex-1">
                <div className="text-sm">{o.label}</div>
                <div className="text-xs text-muted-foreground">{o.hint}</div>
              </div>
              {active && <span className="text-xs text-primary">✓</span>}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
