import { ShieldCheck, Lock, EyeOff } from "lucide-react";
import { useTranslation } from "@/i18n";

export function TrustSection() {
  const { t } = useTranslation();
  const features = [
    { icon: Lock, t: t("trust.encrypted.t"), d: t("trust.encrypted.d") },
    { icon: EyeOff, t: t("trust.private.t"), d: t("trust.private.d") },
    { icon: ShieldCheck, t: t("trust.yours.t"), d: t("trust.yours.d") },
  ];
  return (
    <section className="mt-24 rounded-3xl border bg-gradient-to-br from-card via-card to-muted/40 p-8 sm:p-12">
      <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:items-start">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="size-7" />
        </div>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("trust.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            {t("trust.body")}
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {features.map((f) => (
              <li key={f.t} className="rounded-xl border bg-background/60 p-4 backdrop-blur">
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
