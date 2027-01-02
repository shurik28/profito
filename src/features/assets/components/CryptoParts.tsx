import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Archive, ChevronRight, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import type { CryptoInsights } from "@/features/analytics/logic/crypto-insights";
import { useTranslation } from "@/shared/i18n";
import { formatPercent } from "@/shared/lib/format";
import { formatDate } from "@/shared/i18n/utils";
import { cn } from "@/shared/lib/utils";
import { earnedSinceStart, earnedThisMonth, type CoinGroup } from "../logic/crypto";
import { updateEarnPosition, type AssetItem, type EarnPosition } from "../services/assets";

const pct = (x: number) => formatPercent(x * 100, 0);

/** The three crypto tiles: how much, how risky, what it earns. */
export function CryptoTiles({
  insights,
  portfolioShare,
  coins,
  money,
}: {
  insights: CryptoInsights;
  portfolioShare: number;
  coins: number;
  /** Formats an amount that is already in the display currency. */
  money: (v: number) => string;
}) {
  const { t } = useTranslation();
  const hasEarn = insights.earnValue > 0;
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      <KpiCard
        className="col-span-2 sm:col-span-1"
        tone="navy"
        label={t("crypto.tile.total")}
        value={money(insights.total)}
        hint={t("crypto.tile.totalHint", { pct: pct(portfolioShare), n: coins })}
      />
      <KpiCard
        delay={60}
        label={t("crypto.tile.stable")}
        tooltip={t("crypto.tile.stableTip")}
        value={pct(insights.stableShare)}
        hint={
          <span className="flex w-full flex-col gap-1.5">
            <RiskBar insights={insights} />
            <span>
              {t("crypto.tile.stableHint", {
                btc: pct(insights.bitcoinShare),
                alt: pct(insights.altcoinShare),
              })}
            </span>
          </span>
        }
      />
      <KpiCard
        delay={120}
        label={t("crypto.tile.earn")}
        tooltip={t("crypto.estimateTip")}
        value={hasEarn ? `+${money(insights.monthEarned)}` : "—"}
        hint={
          hasEarn
            ? t("crypto.tile.earnHint", {
                yearly: money(insights.yearlyEarned),
                apy: formatPercent(insights.averageApy, 1),
              })
            : t("crypto.tile.earnEmpty")
        }
      />
    </section>
  );
}

/** Stable / Bitcoin / altcoins as one thin bar. */
function RiskBar({ insights }: { insights: CryptoInsights }) {
  const parts = [
    { share: insights.stableShare, cls: "bg-success" },
    { share: insights.bitcoinShare, cls: "bg-amber-500" },
    { share: insights.altcoinShare, cls: "bg-rose-500" },
  ];
  return (
    <span className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
      {parts.map((p, i) =>
        p.share > 0 ? (
          <span key={i} className={p.cls} style={{ width: `${p.share * 100}%` }} />
        ) : null,
      )}
    </span>
  );
}

export type EarnView = EarnPosition & {
  /** Worth of the coins in Earn, in the display currency (null while a rate loads). */
  value: number | null;
};

/** One row per coin; the exchanges are listed underneath in small print. */
export function CoinRow({
  group,
  value,
  earnApy,
  money,
  icon,
  color,
  onOpen,
}: {
  group: CoinGroup<AssetItem>;
  value: number | null;
  /** Average Earn rate for this coin, if any of it earns. */
  earnApy: number | null;
  money: (v: number) => string;
  icon: React.ReactNode;
  color: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const places = [...new Set(group.entries.map((e) => e.source).filter(Boolean))];
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="surface-card animate-rise flex w-full items-center gap-4 rounded-card px-5 py-4 text-left transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted"
          style={{ color }}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {group.symbol ?? group.name}
            {group.symbol && group.name.toUpperCase() !== group.symbol && (
              <span className="ml-1.5 text-sm font-normal text-muted-foreground">{group.name}</span>
            )}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {[
              formatQty(group.quantity),
              places.length > 0 ? places.join(" · ") : null,
              earnApy != null ? t("crypto.inEarn", { apy: formatPercent(earnApy, 1) }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <p className="text-right text-base font-semibold tabular-nums">
          {value == null ? "—" : money(value)}
        </p>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

/** Tap a coin: where it sits, what earns, and the edit and hide actions for each place. */
export function CoinDetailsDialog({
  group,
  earn,
  valueOf,
  money,
  onClose,
  onEdit,
  onArchive,
  onEditEarn,
  onCloseEarn,
}: {
  group: CoinGroup<AssetItem> | null;
  earn: EarnView[];
  /** An entry's value in the display currency. */
  valueOf: (a: AssetItem) => number | null;
  money: (v: number) => string;
  onClose: () => void;
  onEdit: (a: AssetItem) => void;
  onArchive: (a: AssetItem) => void;
  onEditEarn: (p: EarnView) => void;
  onCloseEarn: (p: EarnView) => void;
}) {
  const { t, bcp47 } = useTranslation();
  const now = new Date();
  const total = group?.entries.reduce((s, e) => s + (valueOf(e) ?? 0), 0) ?? 0;
  return (
    <Dialog open={!!group} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] overflow-x-hidden overflow-y-auto rounded-2xl p-4 sm:max-w-md sm:p-6 [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{group?.symbol ?? group?.name}</DialogTitle>
          <DialogDescription>
            {group &&
              t("crypto.details.total", { qty: formatQty(group.quantity), value: money(total) })}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {group?.entries.map((a) => {
            const positions = earn.filter((p) => p.assetId === a.id);
            const inEarn = positions.reduce((s, p) => s + p.quantity, 0);
            const free = (a.quantity ?? 0) - inEarn;
            const v = valueOf(a);
            return (
              <li key={a.id} className="min-w-0 rounded-2xl bg-muted/40 p-3 sm:p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{a.source ?? t("crypto.noPlace")}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatQty(a.quantity ?? 0)}
                      {positions.length > 0 && free > 1e-9
                        ? ` · ${t("crypto.free", { qty: formatQty(free) })}`
                        : ""}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{v == null ? "—" : money(v)}</p>
                </div>
                {positions.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {positions.map((p) => (
                      <li
                        key={p.id}
                        className="flex min-w-0 items-center gap-2 rounded-xl bg-background/70 px-3 py-2"
                      >
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="truncate font-medium text-foreground">
                            {[
                              t(`crypto.earn.${p.kind}` as never),
                              formatQty(p.quantity),
                              formatPercent(p.apyPct, 2),
                            ].join(" · ")}
                          </p>
                          <p className="break-words text-muted-foreground">
                            {earnLine(p, now, money, t, bcp47)}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={t("crypto.editEarn")}
                          onClick={() => onEditEarn(p)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={t("crypto.closeEarn")}
                          onClick={() => onCloseEarn(p)}
                        >
                          <Archive className="size-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => onEdit(a)}
                  >
                    <Pencil className="mr-1.5 size-3.5" />
                    {t("assets.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="rounded-xl text-muted-foreground"
                    onClick={() => onArchive(a)}
                  >
                    <Archive className="mr-1.5 size-3.5" />
                    {t("assets.archive")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** "≈ +X this month · +Y since start · until date". */
export function earnLine(
  p: EarnView,
  now: Date,
  money: (v: number) => string,
  t: (key: never, vars?: Record<string, string | number>) => string,
  locale: string,
): string {
  const parts: string[] = [];
  if (p.value != null && p.apyPct > 0) {
    parts.push(
      t("crypto.earnMonth" as never, {
        amount: money(earnedThisMonth(p.value, p.apyPct, p.startDate, now)),
      }),
    );
    const since = earnedSinceStart(p.value, p.apyPct, p.startDate, now);
    if (since > 0) parts.push(t("crypto.earnSince" as never, { amount: money(since) }));
  }
  parts.push(
    p.endDate
      ? t("deposit.until" as never, { date: formatDate(p.endDate, locale) })
      : t("deposit.openEnded" as never),
  );
  return parts.join(" · ");
}

export function EditEarnDialog({
  position,
  coin,
  onClose,
  onDone,
}: {
  position: EarnView | null;
  coin: AssetItem | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [quantity, setQuantity] = useState("");
  const [apy, setApy] = useState("");
  const [platform, setPlatform] = useState("");
  const [openEnded, setOpenEnded] = useState(true);
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    if (!position) return;
    setQuantity(String(position.quantity));
    setApy(String(position.apyPct));
    setPlatform(position.platform ?? "");
    setOpenEnded(!position.endDate);
    setEndDate(position.endDate ?? "");
  }, [position]);

  const max = coin?.quantity ?? Infinity;
  const q = Number(quantity);
  const valid = q > 0 && q <= max + 1e-9 && apy !== "" && Number(apy) >= 0;

  const save = useMutation({
    mutationFn: () =>
      updateEarnPosition(position!.id, {
        quantity: q,
        apyPct: Number(apy),
        platform,
        endDate: openEnded ? null : endDate || null,
      }),
    onSuccess: () => {
      onDone();
      toast.success(t("assets.valueUpdated"));
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!position} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("crypto.editEarn")}
            {coin?.symbol ? ` · ${coin.symbol}` : ""}
          </DialogTitle>
          <DialogDescription>{t("crypto.editEarnDesc")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>{t("assets.quantity")}</Label>
            <Input
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
            {coin?.quantity != null && (
              <p
                className={cn(
                  "text-xs text-muted-foreground",
                  q > max + 1e-9 && "text-destructive",
                )}
              >
                {t("crypto.maxQty", { qty: formatQty(coin.quantity) })}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>{t("crypto.apy")}</Label>
            <Input inputMode="decimal" value={apy} onChange={(e) => setApy(e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>{t("crypto.platform")}</Label>
            <Input value={platform} onChange={(e) => setPlatform(e.target.value)} />
          </div>
          <div className="col-span-2 flex items-center justify-between gap-3">
            <Label>{t("deposit.openEnded")}</Label>
            <Switch checked={openEnded} onCheckedChange={setOpenEnded} />
          </div>
          {!openEnded && (
            <div className="col-span-2 space-y-1.5">
              <Label>{t("deposit.endDateShort")}</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={!valid || save.isPending} onClick={() => save.mutate()}>
            {t("assets.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Coin amounts: whole numbers stay short, small amounts keep enough digits to mean something. */
export function formatQty(q: number): string {
  const abs = Math.abs(q);
  const digits = abs >= 100 ? 2 : abs >= 1 ? 4 : 8;
  return Number(q.toFixed(digits)).toLocaleString("en-US", { maximumFractionDigits: digits });
}
