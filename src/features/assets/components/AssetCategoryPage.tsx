import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Archive } from "lucide-react";
import { toast } from "sonner";
import { TopBar } from "@/components/shared/TopBar";
import { AnimatedMoney } from "@/components/shared/AnimatedMoney";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
import { usePortfolio } from "@/features/portfolio/hooks/use-portfolio";
import { useTranslation } from "@/shared/i18n";
import { formatMoney, formatPercent } from "@/shared/lib/format";
import { formatDate } from "@/shared/i18n/utils";
import { DISPLAY_CURRENCIES } from "@/hooks/use-display-currency";
import {
  CRYPTO_CLASSES,
  EARN_KINDS,
  estimateYearlyEarnings,
  suggestCryptoClass,
  type CryptoClass,
  type EarnKind,
} from "../logic/crypto";
import {
  archiveAsset,
  createAsset,
  listAssetsByCategory,
  updateAssetValue,
  type AssetItem,
} from "../services/assets";

type Category = Exclude<AssetCategoryId, "real_estate">;

/** One page for every non-real-estate category: a calm list, one simple "add" flow. */
export function AssetCategoryPage({ categoryId }: { categoryId: Category }) {
  const { t, bcp47 } = useTranslation();
  const qc = useQueryClient();
  const { summary } = usePortfolio();
  const category = ASSET_CATEGORIES.find((c) => c.id === categoryId)!;
  const own = summary.categories.find((c) => c.id === categoryId);

  const listQ = useQuery({
    queryKey: ["assets", categoryId],
    queryFn: () => listAssetsByCategory(categoryId),
  });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<AssetItem | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["assets", categoryId] });
    qc.invalidateQueries({ queryKey: ["asset-totals"] });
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
  const all = listQ.data ?? [];
  const items =
    categoryId !== "crypto" || tab === "all"
      ? all
      : tab === "earn"
        ? all.filter((a) => a.earn)
        : all.filter((a) => !a.earn && a.cryptoClass === tab);
  const depositCurrencies = new Set(all.filter((a) => a.deposit).map((a) => a.currency));
  const depositCurrency = depositCurrencies.size === 1 ? [...depositCurrencies][0] : null;
  const yearlyInterest = all.reduce(
    (sum, a) => sum + (a.deposit ? estimateYearlyEarnings(a.value, a.deposit.ratePct) : 0),
    0,
  );
  const earnCurrencies = new Set(all.filter((a) => a.earn).map((a) => a.currency));
  const earnCurrency = earnCurrencies.size === 1 ? [...earnCurrencies][0] : null; // no mixing of currencies
  const yearlyEarn = all.reduce(
    (sum, a) => sum + (a.earn ? estimateYearlyEarnings(a.value, a.earn.apyPct) : 0),
    0,
  );

  return (
    <>
      <TopBar
        title={t(category.labelKey)}
        description={t("cat.pageDesc")}
        action={
          <Button onClick={() => setAdding(true)} className="rounded-xl">
            <Plus className="mr-1.5 size-4" />
            {t("assets.add")}
          </Button>
        }
      />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <section className="grid grid-cols-2 gap-3 sm:gap-4">
          <KpiCard
            label={t("cat.value")}
            value={<AnimatedMoney value={own?.value ?? 0} />}
            hint={t("cat.assetsCount", { n: own?.count ?? 0 })}
          />
          <KpiCard
            delay={60}
            label={t("cat.share")}
            value={formatPercent((own?.share ?? 0) * 100, 0)}
            hint={t("dash.allCategories")}
          />
        </section>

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

        {categoryId === "crypto" && tab === "earn" && earnCurrency && (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            {t("crypto.earnEstimate", { amount: formatMoney(yearlyEarn, earnCurrency ?? "USD", bcp47) })}
          </p>
        )}

        {items.length === 0 && !listQ.isLoading ? (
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
                  <category.icon className="size-5" strokeWidth={1.7} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {a.deposit
                      ? [
                          a.deposit.bank,
                          `${a.deposit.ratePct}%`,
                          a.deposit.endDate
                            ? t("deposit.until", { date: formatDate(a.deposit.endDate, bcp47) })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : a.earn
                      ? [
                          t(`crypto.earn.${a.earn.kind}` as never),
                          a.earn.platform,
                          `${a.earn.apyPct}%`,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : a.symbol
                        ? `${a.symbol} · ${a.quantity ?? 0}`
                        : t(`asset.type.${a.typeKey}` as never)}
                  </p>
                </div>
                <p className="text-right text-base font-semibold tabular-nums">
                  {a.value == null ? "—" : formatMoney(a.value, a.currency, bcp47)}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("assets.updateValue")}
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
      </main>

      <AddAssetDialog
        open={adding}
        category={categoryId}
        onClose={() => setAdding(false)}
        onDone={refresh}
      />
      <UpdateValueDialog asset={editing} onClose={() => setEditing(null)} onDone={refresh} />
    </>
  );
}

function AddAssetDialog({
  open,
  category,
  onClose,
  onDone,
}: {
  open: boolean;
  category: Category;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState("USD");
  const hasSymbol = category === "financial" || category === "crypto";
  const isCrypto = category === "crypto";
  const isDeposit = category === "deposits";
  const [bank, setBank] = useState("");
  const [rate, setRate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [cls, setCls] = useState<CryptoClass | null>(null); // null = follow the ticker
  const [earnOn, setEarnOn] = useState(false);
  const [earnKind, setEarnKind] = useState<EarnKind>("staking");
  const [platform, setPlatform] = useState("");
  const [apy, setApy] = useState("");
  const effectiveClass = cls ?? suggestCryptoClass(symbol);

  const reset = () => {
    setName("");
    setSymbol("");
    setQuantity("");
    setValue("");
    setCurrency("USD");
    setCls(null);
    setEarnOn(false);
    setEarnKind("staking");
    setPlatform("");
    setApy("");
    setBank("");
    setRate("");
    setEndDate("");
  };

  const save = useMutation({
    mutationFn: () =>
      createAsset({
        category,
        name: name.trim(),
        currency,
        value: Number(value),
        symbol: symbol.trim() || undefined,
        quantity: quantity ? Number(quantity) : undefined,
        cryptoClass: isCrypto ? effectiveClass : undefined,
        earn:
          isCrypto && earnOn
            ? { kind: earnKind, platform, apyPct: Number(apy) || 0 }
            : undefined,
        deposit: isDeposit
          ? { bank, ratePct: Number(rate) || 0, endDate: endDate || undefined }
          : undefined,
      }),
    onSuccess: () => {
      onDone();
      toast.success(t("assets.added"));
      reset();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = name.trim().length > 0 && Number(value) >= 0 && value !== "";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("assets.add")}</DialogTitle>
          <DialogDescription>{t("assets.addDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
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
              <Label>{t("assets.worthToday")}</Label>
              <Input
                inputMode="decimal"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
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
                <Label>{t("deposit.endDate")}</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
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
              <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{t("crypto.earnToggle")}</p>
                  <p className="text-xs text-muted-foreground">{t("crypto.earnToggleDesc")}</p>
                </div>
                <Switch checked={earnOn} onCheckedChange={setEarnOn} />
              </div>
              {earnOn && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>{t("crypto.earnType")}</Label>
                    <Select value={earnKind} onValueChange={(v) => setEarnKind(v as EarnKind)}>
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
                  <div className="col-span-2 space-y-1.5">
                    <Label>{t("crypto.platform")}</Label>
                    <Input value={platform} onChange={(e) => setPlatform(e.target.value)} />
                  </div>
                </div>
              )}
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

function UpdateValueDialog({
  asset,
  onClose,
  onDone,
}: {
  asset: AssetItem | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");

  const save = useMutation({
    mutationFn: () => updateAssetValue(asset!.id, Number(value), asset!.currency),
    onSuccess: () => {
      onDone();
      toast.success(t("assets.valueUpdated"));
      setValue("");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!asset} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{asset?.name}</DialogTitle>
          <DialogDescription>{t("assets.updateValueDesc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>
            {t("assets.worthToday")} ({asset?.currency})
          </Label>
          <Input
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={value === "" || save.isPending} onClick={() => save.mutate()}>
            {t("assets.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
