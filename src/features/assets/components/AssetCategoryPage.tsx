import { AddButton } from "@/components/shared/AddButton";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Archive } from "lucide-react";
import { toast } from "sonner";
import { Money } from "@/components/shared/Money";
import { TopBar } from "@/components/shared/TopBar";
import { AnimatedMoney } from "@/components/shared/AnimatedMoney";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { HistoryTable } from "@/features/transactions/components/HistoryTable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { ASSET_CATEGORIES, type AssetCategoryId } from "@/features/portfolio/categories";
import { GrowthCard } from "@/features/portfolio/components/GrowthCard";
import { useGrowth } from "@/features/portfolio/hooks/use-growth";
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { useTranslation } from "@/shared/i18n";
import { useDisplayMoney } from "@/hooks/use-display-money";
import { useMoneyFormat } from "@/hooks/use-money-format";
import { formatPercent } from "@/shared/lib/format";
import { formatDate } from "@/shared/i18n/utils";
import { DISPLAY_CURRENCIES } from "@/hooks/use-display-currency";
import {
  accruedInterest,
  daysToMaturity,
  totalInterest,
  type DepositCapitalization,
} from "../logic/deposit";
import {
  CRYPTO_CLASSES,
  EARN_KINDS,
  estimateYearlyEarnings,
  earnedThisMonth,
  groupCoins,
  suggestCryptoClass,
  type CryptoClass,
  type EarnKind,
} from "../logic/crypto";
import { Skeleton } from "@/components/ui/skeleton";
import { iconForType } from "./asset-type-icons";
import {
  CoinDetailsDialog,
  CoinRow,
  CryptoTiles,
  EditEarnDialog,
  earnLine,
  formatQty,
  type EarnView,
} from "./CryptoParts";
import { getCryptoInsights } from "@/features/analytics/logic/crypto-insights";
import { findMergeTarget } from "../logic/merge";
import { moveFromValueChange } from "@/features/analytics/logic/contributions";
import {
  archiveAsset,
  addEarnPosition,
  closeEarnPosition,
  createAsset,
  listAssetsByCategory,
  listEarnPositions,
  TYPE_CHOICES,
  updateAssetDetails,
  updateAssetValue,
  recordContribution,
  type AssetItem,
  type EarnPosition,
} from "../services/assets";

type Category = Exclude<AssetCategoryId, "real_estate">;

/** Suggestions for "where it is kept"; people can type anything. */
const SOURCE_SUGGESTIONS: Record<Category, string[]> = {
  financial: ["Interactive Brokers", "Revolut", "Freetrade", "eToro"],
  crypto: ["Binance", "Coinbase", "Kraken", "Ledger", "MetaMask"],
  deposits: ["Bank", "Revolut", "Wise"],
  cash: ["Bank", "PayPal", "Wise", "Revolut", "Cash at home"],
  other: [],
};

/** One page for every non-real-estate category: a calm list, one simple "add" flow. */
export function AssetCategoryPage({
  categoryId,
  startAdding = false,
}: {
  categoryId: Category;
  startAdding?: boolean;
}) {
  const { t, bcp47 } = useTranslation();
  const qc = useQueryClient();
  const { summary } = usePortfolio();
  const interestEarned = useGrowth("all").data?.depositInterest ?? 0;
  const category = ASSET_CATEGORIES.find((c) => c.id === categoryId)!;
  const own = summary.categories.find((c) => c.id === categoryId);

  const listQ = useQuery({
    queryKey: ["assets", categoryId],
    queryFn: () => listAssetsByCategory(categoryId),
  });
  const [adding, setAdding] = useState(startAdding);
  const [editing, setEditing] = useState<AssetItem | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["assets", categoryId] });
    qc.invalidateQueries({ queryKey: ["asset-totals"] });
    qc.invalidateQueries({ queryKey: ["portfolio-growth"] });
  };

  const archive = useMutation({
    mutationFn: archiveAsset,
    onSuccess: () => {
      refresh();
      toast.success(t("assets.archived"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [tab, setTab] = useState<"all" | CryptoClass | "earn">("all");
  const [addingEarn, setAddingEarn] = useState(false);
  const [sourceFilter, setSourceFilter] = useState("");
  const all = listQ.data ?? [];
  // Values are stored in each asset's own currency; show them in the chosen display currency.
  const { format: formatMoney, convert, wanted } = useDisplayMoney(all.map((a) => a.currency));
  const { money: ownMoney } = useMoneyFormat();
  const earnQ = useQuery({
    queryKey: ["earn"],
    queryFn: listEarnPositions,
    enabled: categoryId === "crypto",
  });
  const positions = earnQ.data ?? [];
  const showEarn = categoryId === "crypto" && tab === "earn";
  const byTab =
    categoryId !== "crypto" || tab === "all" || tab === "earn"
      ? all
      : all.filter((a) => a.cryptoClass === tab);
  const sources = [...new Set(all.map((a) => a.source).filter((x): x is string => !!x))].sort();
  const items = sourceFilter ? byTab.filter((a) => a.source === sourceFilter) : byTab;

  /** What an Earn position is worth: its share of the coin's current value. */
  const positionValue = (pos: EarnPosition) => {
    const coin = all.find((a) => a.id === pos.assetId);
    return coin?.value != null && coin.quantity
      ? (coin.value * pos.quantity) / coin.quantity
      : null;
  };
  const isCrypto = categoryId === "crypto";
  /** An asset's value in the display currency, or null while its rate is loading. */
  const shown = (a: AssetItem) => (a.value == null ? null : convert(a.value, a.currency));
  const moneyShown = (v: number) => ownMoney(v, wanted, bcp47);
  const earnViews: EarnView[] = positions.map((p) => {
    const coin = all.find((a) => a.id === p.assetId);
    const v = positionValue(p);
    return { ...p, value: v == null || !coin ? null : convert(v, coin.currency) };
  });
  const now = new Date();
  const earnTotal = earnViews.reduce((sum, x) => sum + (x.value ?? 0), 0);
  const yearlyEarn = earnViews.reduce(
    (sum, x) => sum + estimateYearlyEarnings(x.value, x.apyPct),
    0,
  );
  const monthEarn = earnViews.reduce(
    (sum, x) => sum + earnedThisMonth(x.value, x.apyPct, x.startDate, now),
    0,
  );
  const groups = isCrypto ? groupCoins(items, (a) => shown(a) ?? 0) : [];
  const insights = getCryptoInsights(
    {
      coins: all.map((a) => ({
        id: a.id,
        value: shown(a) ?? 0,
        cryptoClass: a.cryptoClass ?? suggestCryptoClass(a.symbol),
      })),
      earn: earnViews.map((x) => ({
        value: x.value ?? 0,
        apyPct: x.apyPct,
        startDate: x.startDate,
      })),
    },
    now,
  );
  const coinCount = new Set(all.map((a) => a.symbol?.toUpperCase() ?? a.name)).size;
  const [openCoin, setOpenCoin] = useState<string | null>(null);
  const openGroup = isCrypto
    ? (groupCoins(all, (a) => shown(a) ?? 0).find((g) => g.key === openCoin) ?? null)
    : null;
  const [editingEarn, setEditingEarn] = useState<EarnView | null>(null);
  const closeEarn = async (pos: EarnView) => {
    try {
      await closeEarnPosition(pos.id);
      qc.invalidateQueries({ queryKey: ["earn"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const depositCurrencies = new Set(all.filter((a) => a.deposit).map((a) => a.currency));
  const depositCurrency = depositCurrencies.size === 1 ? [...depositCurrencies][0] : null;
  const yearlyInterest = all.reduce(
    (sum, a) => sum + (a.deposit ? estimateYearlyEarnings(a.value, a.deposit.ratePct) : 0),
    0,
  );

  return (
    <>
      <TopBar
        title={t(category.labelKey)}
        description={t("cat.pageDesc")}
        action={<AddButton onClick={() => setAdding(true)} />}
      />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {isCrypto ? (
          <CryptoTiles
            insights={insights}
            portfolioShare={own?.share ?? 0}
            coins={coinCount}
            money={moneyShown}
          />
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 sm:gap-4">
              <KpiCard
                label={t("cat.value")}
                value={<AnimatedMoney value={own?.value ?? 0} durationMs={450} />}
                hint={t("cat.assetsCount", { n: own?.count ?? 0 })}
              />
              <KpiCard
                delay={60}
                label={t("cat.share")}
                value={formatPercent((own?.share ?? 0) * 100, 0)}
                hint={
                  categoryId === "deposits" && interestEarned > 0 ? (
                    <>
                      {t("growth.interest")}: <Money value={interestEarned} />
                    </>
                  ) : (
                    t("dash.allCategories")
                  )
                }
              />
            </section>

            <GrowthCard category={categoryId} />
          </>
        )}

        {sources.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {["", ...sources].map((x) => (
              <Button
                key={x || "all"}
                size="sm"
                variant={sourceFilter === x ? "default" : "outline"}
                className="rounded-full"
                onClick={() => setSourceFilter(x)}
              >
                {x || t("source.all")}
              </Button>
            ))}
          </div>
        )}

        {categoryId === "crypto" && (
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
            <TabsList className="h-auto flex-wrap justify-start rounded-xl">
              <TabsTrigger value="all">{t("crypto.tab.all")}</TabsTrigger>
              {CRYPTO_CLASSES.map((c) => (
                <TabsTrigger key={c} value={c}>
                  {t(`crypto.class.${c}` as never)}
                </TabsTrigger>
              ))}
              <TabsTrigger value="earn">{t("crypto.tab.earn")}</TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        {categoryId === "deposits" && depositCurrency && yearlyInterest > 0 && (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            {t("deposit.interestEstimate", {
              amount: formatMoney(yearlyInterest, depositCurrency, bcp47),
            })}
          </p>
        )}

        {showEarn ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {positions.length > 0
                  ? t("crypto.earnMonthSummary", {
                      month: moneyShown(monthEarn),
                      total: moneyShown(earnTotal),
                      yearly: moneyShown(yearlyEarn),
                    })
                  : t("crypto.earnEmpty")}
              </p>
              <Button
                variant="outline"
                className="rounded-xl"
                disabled={all.length === 0}
                onClick={() => setAddingEarn(true)}
              >
                <Plus className="mr-1.5 size-4" />
                {t("crypto.addToEarn")}
              </Button>
            </div>
            <ul className="space-y-3">
              {earnViews.map((pos) => {
                const coin = all.find((a) => a.id === pos.assetId);
                return (
                  <li
                    key={pos.id}
                    className="surface-card animate-rise flex items-center gap-2 rounded-card py-2 pr-3 pl-2"
                  >
                    <button
                      type="button"
                      onClick={() => setEditingEarn(pos)}
                      className="flex min-w-0 flex-1 items-center gap-4 rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {[
                            coin?.symbol ?? coin?.name,
                            formatQty(pos.quantity),
                            pos.platform,
                            `${pos.apyPct}%`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[
                            t(`crypto.earn.${pos.kind}` as never),
                            earnLine(pos, now, moneyShown, t, bcp47),
                            pos.endDate && daysToMaturity(pos.endDate, now) != null
                              ? t("deposit.daysLeft", { n: daysToMaturity(pos.endDate, now) ?? 0 })
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <p className="text-right text-base font-semibold tabular-nums">
                        {pos.value == null ? "—" : moneyShown(pos.value)}
                      </p>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("crypto.closeEarn")}
                      onClick={() => closeEarn(pos)}
                    >
                      <Archive className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : listQ.isLoading ? (
          <ul className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className="surface-card flex items-center gap-4 rounded-card px-5 py-4">
                <Skeleton className="size-11 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/5" />
                </div>
                <Skeleton className="h-5 w-20" />
              </li>
            ))}
          </ul>
        ) : items.length === 0 ? (
          <div className="surface-card animate-rise flex flex-col items-center rounded-card px-6 py-12 text-center">
            <span
              className="flex size-14 items-center justify-center rounded-2xl bg-muted"
              style={{ color: category.color }}
            >
              <category.icon className="size-6" strokeWidth={1.7} />
            </span>
            <h2 className="mt-5 text-lg font-semibold tracking-tight">
              {t("cat.emptyTitle", { name: t(category.labelKey).toLowerCase() })}
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">{t("assets.emptyBody")}</p>
            <Button onClick={() => setAdding(true)} className="mt-5 rounded-xl">
              <Plus className="mr-1.5 size-4" />
              {t("assets.add")}
            </Button>
          </div>
        ) : isCrypto ? (
          <ul className="space-y-3">
            {groups.map((g) => {
              const values = g.entries.map(shown);
              const value = values.some((v) => v == null)
                ? null
                : values.reduce<number>((s, v) => s + (v ?? 0), 0);
              const coinEarn = earnViews.filter((p) => g.entries.some((e) => e.id === p.assetId));
              const earnValue = coinEarn.reduce((s, p) => s + (p.value ?? 0), 0);
              const earnApy =
                coinEarn.length === 0
                  ? null
                  : earnValue > 0
                    ? coinEarn.reduce((s, p) => s + (p.value ?? 0) * p.apyPct, 0) / earnValue
                    : (coinEarn[0]?.apyPct ?? null);
              return (
                <CoinRow
                  key={g.key}
                  group={g}
                  value={value}
                  earnApy={earnApy}
                  money={moneyShown}
                  color={category.color}
                  icon={
                    <TypeIcon
                      icon={iconForType(g.entries[0]?.typeKey ?? "crypto", category.icon)}
                    />
                  }
                  onOpen={() => setOpenCoin(g.key)}
                />
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-3">
            {items.map((a) => (
              <li
                key={a.id}
                className="surface-card animate-rise flex items-center gap-4 rounded-card px-5 py-4"
              >
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted"
                  style={{ color: category.color }}
                >
                  <TypeIcon icon={iconForType(a.typeKey, category.icon)} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {a.deposit
                      ? [
                          a.deposit.bank,
                          `${a.deposit.ratePct}%`,
                          depositLine(a.deposit, t, bcp47, a.currency, formatMoney),
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : a.symbol
                        ? `${a.symbol} · ${a.quantity ?? 0}`
                        : t(`asset.type.${a.typeKey}` as never)}
                    {a.source && !a.deposit ? ` · ${a.source}` : ""}
                  </p>
                </div>
                <p className="text-right text-base font-semibold tabular-nums">
                  {a.value == null ? "—" : formatMoney(a.value, a.currency, bcp47)}
                  {a.value != null && a.currency.toUpperCase() !== wanted && (
                    <span className="block text-[11px] font-normal text-muted-foreground">
                      {ownMoney(a.value, a.currency, bcp47)}
                    </span>
                  )}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("assets.edit")}
                  onClick={() => setEditing(a)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("assets.archive")}
                  onClick={() => archive.mutate(a.id)}
                >
                  <Archive className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t("hist.recent")}</h2>
          <HistoryTable category={categoryId} limit={5} />
        </section>
      </main>

      <AddAssetDialog
        open={adding}
        category={categoryId}
        knownSources={sources}
        existing={all}
        onClose={() => setAdding(false)}
        onDone={refresh}
      />
      <AddEarnDialog
        open={addingEarn}
        coins={all}
        knownSources={sources}
        onClose={() => setAddingEarn(false)}
        onDone={() => qc.invalidateQueries({ queryKey: ["earn"] })}
      />
      {isCrypto && (
        <>
          <CoinDetailsDialog
            group={editing || editingEarn ? null : openGroup}
            earn={earnViews}
            valueOf={shown}
            money={moneyShown}
            onClose={() => setOpenCoin(null)}
            onEdit={setEditing}
            onArchive={(a) => archive.mutate(a.id)}
            onEditEarn={setEditingEarn}
            onCloseEarn={closeEarn}
          />
          <EditEarnDialog
            position={editingEarn}
            coin={all.find((a) => a.id === editingEarn?.assetId) ?? null}
            onClose={() => setEditingEarn(null)}
            onDone={() => qc.invalidateQueries({ queryKey: ["earn"] })}
          />
        </>
      )}
      <EditAssetDialog
        asset={editing}
        category={categoryId}
        knownSources={sources}
        onClose={() => setEditing(null)}
        onDone={refresh}
      />
    </>
  );
}

function TypeIcon({ icon: Icon }: { icon: React.ElementType }) {
  return <Icon className="size-5" strokeWidth={1.7} />;
}

/** Free text for where something is kept; names used before and common ones are one tap away. */
function SourceField({
  label,
  value,
  onChange,
  suggestions,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
}) {
  const { t } = useTranslation();
  const shown = suggestions
    .filter((x) => x.toLowerCase() !== value.trim().toLowerCase())
    .slice(0, 8);
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        placeholder={t("source.placeholder")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {shown.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {shown.map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => onChange(x)}
              className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Term of a deposit or Earn plan: open-ended, or an end date with the days left shown live. */
function TermField({
  openEnded,
  onOpenEnded,
  endDate,
  onEndDate,
}: {
  openEnded: boolean;
  onOpenEnded: (v: boolean) => void;
  endDate: string;
  onEndDate: (v: string) => void;
}) {
  const { t } = useTranslation();
  const days = openEnded || !endDate ? null : daysToMaturity(endDate, new Date());
  return (
    <div className="col-span-2 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label>{t("deposit.openEnded")}</Label>
        <Switch checked={openEnded} onCheckedChange={onOpenEnded} />
      </div>
      {!openEnded && (
        <div className="space-y-1.5">
          <Label>{t("deposit.endDateShort")}</Label>
          <Input type="date" value={endDate} onChange={(e) => onEndDate(e.target.value)} />
          {days != null && (
            <p className="text-xs text-muted-foreground">
              {days >= 0 ? t("deposit.daysLeft", { n: days }) : t("deposit.matured")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function AddAssetDialog({
  open,
  category,
  knownSources,
  existing,
  onClose,
  onDone,
}: {
  open: boolean;
  category: Category;
  knownSources: string[];
  existing: AssetItem[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t, bcp47 } = useTranslation();
  const { money: ownMoney } = useMoneyFormat();
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState("USD");
  const hasSymbol = category === "financial" || category === "crypto";
  const isCrypto = category === "crypto";
  const isDeposit = category === "deposits";
  const typeChoices = TYPE_CHOICES[category] ?? [];
  const [typeKey, setTypeKey] = useState<string>("");
  const [bank, setBank] = useState("");
  const [source, setSource] = useState("");
  const [openEnded, setOpenEnded] = useState(true);
  const [rate, setRate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [cap, setCap] = useState<DepositCapitalization>("none");
  const [cls, setCls] = useState<CryptoClass | null>(null); // null = follow the ticker
  const effectiveClass = cls ?? suggestCryptoClass(symbol);

  const reset = () => {
    setName("");
    setSymbol("");
    setQuantity("");
    setValue("");
    setCurrency("USD");
    setCls(null);
    setTypeKey("");
    setBank("");
    setRate("");
    setEndDate("");
    setStartDate("");
    setCap("none");
    setSource("");
    setOpenEnded(true);
  };

  // Cash and cards collect amounts in one asset instead of creating duplicates.
  const mergeTarget =
    category === "cash"
      ? findMergeTarget(existing, {
          typeKey: typeKey || typeChoices[0],
          currency,
          name,
          source,
        })
      : null;

  const save = useMutation({
    mutationFn: async () => {
      if (mergeTarget) {
        await updateAssetValue(
          mergeTarget.id,
          Math.round(((mergeTarget.value ?? 0) + Number(value)) * 100) / 100,
          mergeTarget.currency,
        );
        // Added money is a top-up, not profit.
        const move = moveFromValueChange(0, Number(value));
        if (move) await recordContribution(mergeTarget.id, move, mergeTarget.currency);
        return mergeTarget.name;
      }
      await createAsset({
        category,
        name: name.trim() || source.trim(),
        typeKey: typeKey || typeChoices[0],
        currency,
        value: Number(value),
        source: source.trim() || undefined,
        symbol: symbol.trim() || undefined,
        quantity: quantity ? Number(quantity) : undefined,
        cryptoClass: isCrypto ? effectiveClass : undefined,
        deposit: isDeposit
          ? {
              bank,
              ratePct: Number(rate) || 0,
              startDate: startDate || undefined,
              endDate: openEnded ? undefined : endDate || undefined,
              capitalization: cap,
            }
          : undefined,
      });
      return null;
    },
    onSuccess: (mergedInto) => {
      onDone();
      toast.success(mergedInto ? t("assets.addedTo", { name: mergedInto }) : t("assets.added"));
      reset();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid =
    (name.trim().length > 0 ||
      !!mergeTarget ||
      (category === "cash" && source.trim().length > 0)) &&
    Number(value) >= 0 &&
    value !== "";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("assets.add")}</DialogTitle>
          <DialogDescription>{t("assets.addDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {typeChoices.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t("assets.type")}</Label>
              <Select value={typeKey || typeChoices[0]} onValueChange={setTypeKey}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {typeChoices.map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(`asset.type.${k}` as never)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>{t("assets.name")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          {hasSymbol && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("assets.symbol")}</Label>
                <Input value={symbol} onChange={(e) => setSymbol(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("assets.quantity")}</Label>
                <Input
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>
          )}
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="space-y-1.5">
              <Label>{mergeTarget ? t("assets.addAmount") : t("assets.worthToday")}</Label>
              <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("settings.currency")}</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISPLAY_CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <SourceField
            label={t("source.label")}
            value={source}
            onChange={setSource}
            suggestions={[...new Set([...knownSources, ...SOURCE_SUGGESTIONS[category]])]}
          />
          {mergeTarget && (
            <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
              {t("assets.mergeNote", {
                name: mergeTarget.name,
                current: ownMoney(mergeTarget.value ?? 0, mergeTarget.currency, bcp47),
              })}
            </p>
          )}
          {isDeposit && (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>{t("deposit.bank")}</Label>
                <Input value={bank} onChange={(e) => setBank(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("deposit.rate")}</Label>
                <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("deposit.startDate")}</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <TermField
                openEnded={openEnded}
                onOpenEnded={setOpenEnded}
                endDate={endDate}
                onEndDate={setEndDate}
              />
              <div className="space-y-1.5">
                <Label>{t("deposit.capitalization")}</Label>
                <Select value={cap} onValueChange={(v) => setCap(v as DepositCapitalization)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["none", "monthly", "quarterly", "yearly", "at_maturity"] as const).map(
                      (c) => (
                        <SelectItem key={c} value={c}>
                          {t(`deposit.cap.${c}` as never)}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {isCrypto && (
            <>
              <div className="space-y-1.5">
                <Label>{t("crypto.kind")}</Label>
                <Select value={effectiveClass} onValueChange={(v) => setCls(v as CryptoClass)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CRYPTO_CLASSES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t(`crypto.class.${c}` as never)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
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

function EditAssetDialog({
  asset,
  category,
  knownSources,
  onClose,
  onDone,
}: {
  asset: AssetItem | null;
  category: Category;
  knownSources: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const typeChoices = TYPE_CHOICES[category] ?? [];
  const [name, setName] = useState("");
  const [typeKey, setTypeKey] = useState("");
  const [source, setSource] = useState("");
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [value, setValue] = useState("");
  const [ownMoney, setOwnMoney] = useState(false);
  const [bank, setBank] = useState("");
  const [rate, setRate] = useState("");
  const [openEnded, setOpenEnded] = useState(true);
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    if (!asset) return;
    // Cash and cards only change when money moves, so that is the likely reason.
    setOwnMoney(category === "cash");
    setName(asset.name);
    setTypeKey(asset.typeKey);
    setSource(asset.source ?? "");
    setSymbol(asset.symbol ?? "");
    setQuantity(asset.quantity != null ? String(asset.quantity) : "");
    setValue(asset.value != null ? String(asset.value) : "");
    setBank(asset.deposit?.bank ?? "");
    setRate(asset.deposit ? String(asset.deposit.ratePct) : "");
    setOpenEnded(!asset.deposit?.endDate);
    setEndDate(asset.deposit?.endDate ?? "");
  }, [asset]);

  const save = useMutation({
    mutationFn: async () => {
      if (!asset) return;
      await updateAssetDetails(asset, {
        name,
        typeKey: typeChoices.length > 0 ? typeKey : undefined,
        source,
        symbol: asset.symbol != null ? symbol : undefined,
        quantity: quantity ? Number(quantity) : undefined,
        deposit: asset.deposit
          ? { bank, ratePct: Number(rate) || 0, endDate: openEnded ? null : endDate || null }
          : undefined,
      });
      // A new valuation only when the value really changed, so history stays clean.
      if (value !== "" && Number(value) !== asset.value) {
        await updateAssetValue(asset.id, Number(value), asset.currency);
        // Own money going in or out is a contribution, not profit or loss.
        const move = ownMoney ? moveFromValueChange(asset.value, Number(value)) : null;
        if (move) await recordContribution(asset.id, move, asset.currency);
      }
    },
    onSuccess: () => {
      onDone();
      toast.success(t("assets.valueUpdated"));
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!asset} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{asset?.name}</DialogTitle>
          <DialogDescription>{t("assets.editDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {typeChoices.length > 0 && (
            <div className="space-y-1.5">
              <Label>{t("assets.type")}</Label>
              <Select value={typeKey} onValueChange={setTypeKey}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {typeChoices.map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(`asset.type.${k}` as never)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>{t("assets.name")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {asset?.symbol != null && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("assets.symbol")}</Label>
                <Input value={symbol} onChange={(e) => setSymbol(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("assets.quantity")}</Label>
                <Input
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>
              {t("assets.worthToday")} ({asset?.currency})
            </Label>
            <Input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          {value !== "" && Number(value) !== asset?.value && (
            <label className="flex items-start justify-between gap-3 rounded-xl bg-muted/40 p-3 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">{t("assets.ownMoney")}</span>
                <span className="block text-xs text-muted-foreground">
                  {t("assets.ownMoneyHint")}
                </span>
              </span>
              <Switch checked={ownMoney} onCheckedChange={setOwnMoney} />
            </label>
          )}
          <SourceField
            label={t("source.label")}
            value={source}
            onChange={setSource}
            suggestions={[...new Set([...knownSources, ...SOURCE_SUGGESTIONS[category]])]}
          />
          {asset?.deposit && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("deposit.bank")}</Label>
                <Input value={bank} onChange={(e) => setBank(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("deposit.rate")}</Label>
                <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
              </div>
              <TermField
                openEnded={openEnded}
                onOpenEnded={setOpenEnded}
                endDate={endDate}
                onEndDate={setEndDate}
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            disabled={name.trim() === "" || value === "" || save.isPending}
            onClick={() => save.mutate()}
          >
            {t("assets.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddEarnDialog({
  open,
  coins,
  knownSources,
  onClose,
  onDone,
}: {
  open: boolean;
  coins: AssetItem[];
  knownSources: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [assetId, setAssetId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [kind, setKind] = useState<EarnKind>("flexible");
  const [platform, setPlatform] = useState("");
  const [apy, setApy] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [openEnded, setOpenEnded] = useState(true);
  const withCoins = coins.filter((c) => c.symbol && c.quantity);

  const save = useMutation({
    mutationFn: () =>
      addEarnPosition({
        assetId,
        quantity: Number(quantity),
        kind,
        platform,
        apyPct: Number(apy) || 0,
        startDate: startDate || undefined,
        endDate: openEnded ? undefined : endDate || undefined,
      }),
    onSuccess: () => {
      onDone();
      toast.success(t("assets.added"));
      setAssetId("");
      setQuantity("");
      setPlatform("");
      setApy("");
      setEndDate("");
      setStartDate("");
      setOpenEnded(true);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("crypto.addToEarn")}</DialogTitle>
          <DialogDescription>{t("crypto.addToEarnDesc")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>{t("crypto.coin")}</Label>
            <Select value={assetId} onValueChange={setAssetId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {withCoins.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.symbol} ({c.quantity})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("assets.quantity")}</Label>
            <Input
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("crypto.earnType")}</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as EarnKind)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EARN_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(`crypto.earn.${k}` as never)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("crypto.apy")}</Label>
            <Input inputMode="decimal" value={apy} onChange={(e) => setApy(e.target.value)} />
          </div>
          <div className="col-span-2">
            <SourceField
              label={t("crypto.platform")}
              value={platform}
              onChange={setPlatform}
              suggestions={[...new Set([...knownSources, ...SOURCE_SUGGESTIONS.crypto])]}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("deposit.startDate")}</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <TermField
            openEnded={openEnded}
            onOpenEnded={setOpenEnded}
            endDate={endDate}
            onEndDate={setEndDate}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            disabled={!assetId || !(Number(quantity) > 0) || save.isPending}
            onClick={() => save.mutate()}
          >
            {t("assets.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "+X so far · +Y at maturity · N days left" for a deposit card. */
function depositLine(
  d: NonNullable<AssetItem["deposit"]>,
  t: (key: never, vars?: Record<string, string | number>) => string,
  locale: string,
  currency: string,
  formatMoney: (v: number, c: string, l: string) => string,
): string | null {
  if (!d.startDate)
    return d.endDate ? t("deposit.until" as never, { date: formatDate(d.endDate, locale) }) : null;
  const terms = {
    principal: d.principal,
    ratePct: d.ratePct,
    startDate: d.startDate,
    endDate: d.endDate,
    capitalization: d.capitalization,
  };
  const now = new Date();
  const parts = [
    t("deposit.earned" as never, {
      amount: formatMoney(accruedInterest(terms, now), currency, locale),
    }),
  ];
  const total = totalInterest(terms);
  if (total != null)
    parts.push(t("deposit.atMaturity" as never, { amount: formatMoney(total, currency, locale) }));
  const days = daysToMaturity(d.endDate, now);
  if (days != null)
    parts.push(
      days >= 0 ? t("deposit.daysLeft" as never, { n: days }) : t("deposit.matured" as never),
    );
  return parts.join(" · ");
}
