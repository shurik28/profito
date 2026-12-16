import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, KeyRound } from "lucide-react";

import { SectionCard } from "@/components/shared/SectionCard";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useTranslation } from "@/shared/i18n";
import {
  createApiToken,
  investmentsApiUrl,
  listApiTokens,
  revokeApiToken,
} from "@/features/settings/services/api-tokens";

const QUERY_KEY = ["api-tokens"];

/** Settings card: a personal key that lets an assistant record investment trades. */
export function ApiAccessCard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const tokens = useQuery({ queryKey: QUERY_KEY, queryFn: listApiTokens });

  const create = useMutation({
    mutationFn: () => createApiToken("Claude"),
    onSuccess: (value) => {
      setSecret(value);
      setCopied(false);
      qc.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revoke = useMutation({
    mutationFn: revokeApiToken,
    onSuccess: () => {
      toast.success(t("settings.api.revoked"));
      qc.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const copy = async () => {
    if (!secret) return;
    await navigator.clipboard.writeText(`${investmentsApiUrl()}\n${secret}`);
    setCopied(true);
    toast.success(t("settings.api.copied"));
  };

  const fmt = (iso: string) => new Date(iso).toLocaleDateString();

  return (
    <SectionCard title={t("settings.api.title")} description={t("settings.api.desc")}>
      <div className="space-y-4">
        {secret ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
            <p className="text-sm font-medium">{t("settings.api.once")}</p>
            <code className="block break-all rounded-md bg-background p-3 text-xs">{secret}</code>
            <p className="text-xs text-muted-foreground">{t("settings.api.howTo")}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={copy}>
                {copied ? <Check className="mr-2 size-4" /> : <Copy className="mr-2 size-4" />}
                {t("settings.api.copy")}
              </Button>
              <Button variant="ghost" onClick={() => setSecret(null)}>
                {t("settings.api.done")}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" onClick={() => create.mutate()} disabled={create.isPending}>
            <KeyRound className="mr-2 size-4" />
            {t("settings.api.create")}
          </Button>
        )}

        {(tokens.data ?? []).length > 0 && (
          <ul className="space-y-2">
            {tokens.data!.map((tok) => (
              <li
                key={tok.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">
                    {tok.name} · <span className="font-mono text-xs">{tok.tokenPrefix}…</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {tok.lastUsedAt
                      ? t("settings.api.lastUsed", { date: fmt(tok.lastUsedAt) })
                      : t("settings.api.neverUsed")}
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                      {t("settings.api.revoke")}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("settings.api.revokeConfirm")}</AlertDialogTitle>
                      <AlertDialogDescription>{t("settings.api.revokeConfirmDesc")}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                      <AlertDialogAction onClick={() => revoke.mutate(tok.id)}>
                        {t("settings.api.revoke")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}
