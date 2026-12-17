"use client";

import { Moon, Sun } from "lucide-react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  function toggleTheme(event: React.MouseEvent<HTMLButtonElement>) {
    const apply = () => setTheme(resolvedTheme === "light" ? "dark" : "light");
    if (!event.detail || !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }

    // Capture the new theme, including SVGs and logos, in a single paint.
    document.startViewTransition(() => flushSync(apply));
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          data-theme-switch=""
          variant="outline"
          size="icon"
          className={className}
          aria-label="Toggle dark and light mode"
          onClick={toggleTheme}
        >
          <Sun className="hidden dark:block" />
          <Moon className="dark:hidden" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Dark / light mode</TooltipContent>
    </Tooltip>
  );
}
