import { useEffect, useState } from "react";
import { Mail, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const DISMISS_KEY = "profito.verifyEmail.dismissed";

export function VerifyEmailBanner() {
  const [email, setEmail] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<boolean>(true);
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      // ignore
    }
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      setEmail(u.email ?? null);
      setConfirmed(!!u.email_confirmed_at);
    });
  }, []);

  if (confirmed || dismissed || !email) return null;

  const onResend = async () => {
    setSending(true);
    const { error } = await supabase.auth.resend({ type: "signup", email });
    setSending(false);
    if (error) {
      toast.error("Couldn't send verification email", { description: error.message });
      return;
    }
    toast.success("Verification email sent", {
      description: `Check ${email} for the link.`,
    });
  };

  const onDismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-primary/5 px-4 py-3 text-sm">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Mail className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">Verify your email to secure your portfolio</p>
        <p className="text-xs text-muted-foreground">
          Enables cloud sync and account recovery. You can keep using Profito in the meantime.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={onResend} disabled={sending}>
          {sending ? <Loader2 className="size-3.5 animate-spin" /> : "Resend link"}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="size-8"
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}
