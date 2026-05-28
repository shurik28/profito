import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { useState } from "react";

export function GoogleButton({ label = "Continue with Google" }: { label?: string }) {
  const [loading, setLoading] = useState(false);
  const onClick = async () => {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/dashboard",
    });
    if (result.error) {
      toast.error(result.error.message);
      setLoading(false);
      return;
    }
    if (result.redirected) return;
    window.location.href = "/dashboard";
  };
  return (
    <Button type="button" variant="outline" className="w-full" onClick={onClick} disabled={loading}>
      <svg viewBox="0 0 24 24" className="size-4">
        <path
          fill="#EA4335"
          d="M12 11v3.4h4.8c-.2 1.3-1.6 3.7-4.8 3.7-2.9 0-5.2-2.4-5.2-5.3S9.1 7.5 12 7.5c1.6 0 2.7.7 3.3 1.3l2.3-2.2C16.1 5.2 14.2 4.3 12 4.3 7.7 4.3 4.3 7.8 4.3 12s3.4 7.7 7.7 7.7c4.5 0 7.4-3.2 7.4-7.6 0-.5 0-.8-.1-1.1H12z"
        />
      </svg>
      {label}
    </Button>
  );
}
