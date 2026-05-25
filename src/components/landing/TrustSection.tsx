import { ShieldCheck, Lock, EyeOff } from "lucide-react";

export function TrustSection() {
  return (
    <section className="mt-24 rounded-3xl border bg-gradient-to-br from-card via-card to-muted/40 p-8 sm:p-12">
      <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:items-start">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="size-7" />
        </div>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Your financial data stays yours.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Profito is built around privacy. Your portfolio information is
            securely protected and never shared with third parties.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Lock, t: "Encrypted", d: "Protected in transit and at rest." },
              { icon: EyeOff, t: "Private", d: "Visible only to you, on your account." },
              { icon: ShieldCheck, t: "Yours", d: "You own your data. Export anytime." },
            ].map((f) => (
              <li
                key={f.t}
                className="rounded-xl border bg-background/60 p-4 backdrop-blur"
              >
                <f.icon className="size-4 text-primary" />
                <div className="mt-2 text-sm font-medium">{f.t}</div>
                <div className="text-xs text-muted-foreground">{f.d}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
