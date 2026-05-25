import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/app/Logo";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[oklch(0.18_0.02_264)] p-10 text-[oklch(0.97_0.005_264)] lg:flex">
        <Link to="/" className="relative z-10 inline-flex">
          <Logo />
        </Link>
        <div className="absolute inset-0 opacity-30">
          <div className="absolute -left-24 top-1/3 size-[420px] rounded-full bg-[oklch(0.42_0.11_165)] blur-3xl" />
          <div className="absolute -bottom-32 right-0 size-[380px] rounded-full bg-[oklch(0.55_0.14_160)] blur-3xl" />
        </div>
        <div className="relative z-10 max-w-md">
          <p className="text-xs uppercase tracking-[0.18em] text-[oklch(0.74_0.14_160)]">
            Investment intelligence
          </p>
          <h2 className="mt-4 text-balance text-3xl font-semibold leading-tight">
            Track every property like a private banker tracks a fund.
          </h2>
          <p className="mt-4 text-sm text-[oklch(0.78_0.02_264)]">
            Cash flow, ROI, cap rate, occupancy — at a glance, in real time, in your
            currency.
          </p>
        </div>
        <div className="relative z-10 text-xs text-[oklch(0.78_0.02_264)]">
          © {new Date().getFullYear()} Profito
        </div>
      </div>
      <div className="flex items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-10 inline-flex lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          )}
          <div className="mt-8">{children}</div>
          {footer && (
            <div className="mt-6 text-center text-sm text-muted-foreground">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
