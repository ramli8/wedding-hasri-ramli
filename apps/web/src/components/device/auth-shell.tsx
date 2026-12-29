import { Link, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/context/theme-provider";
import { cn } from "@/lib/utils";

/**
 * Halaman masuk admin dan pasang perangkat: latar cokelat undangan, nama mempelai bertulisan tangan
 * seperti di sampul, lalu isian di kartu putih.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <main className="grid min-h-svh place-items-center bg-bar px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-bar-foreground">
        <div className="flex w-full max-w-[25rem] flex-col gap-3 py-8">
          <p className="mb-3 text-center font-script text-[4rem] leading-[1.1]">
            Hasri &amp; Ramli
          </p>
          {children}
        </div>
      </main>
    </ThemeProvider>
  );
}

export function AuthCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-[22px] border border-transparent bg-card p-5 text-card-foreground dark:border-border",
        className,
      )}
      {...props}
    />
  );
}

/** Tautan bergaris di atas latar cokelat (pindah ke alat lain). */
export function AuthLink({
  to,
  icon: Icon,
  className,
  children,
}: {
  to: LinkProps["to"];
  icon: LucideIcon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "press flex h-14 items-center justify-center gap-2.5 rounded-[14px] border-[1.5px] border-white/35 px-3 font-semibold transition-colors hover:bg-white/10",
        className,
      )}
    >
      <Icon className="size-5" aria-hidden />
      {children}
    </Link>
  );
}
