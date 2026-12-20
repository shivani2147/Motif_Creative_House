import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { apiPost } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import { beginSession } from "@/lib/session";
import type { AdminMe } from "@/lib/types";
import { useMe } from "@/components/admin/AdminLayout";

export default function AdminLogin() {
  const nav = useNavigate();
  const loc = useLocation();
  const { data: me } = useMe();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const login = useMutation({
    mutationFn: () => apiPost<AdminMe>("/auth/login", { username, password }),
    onSuccess: () => {
      beginSession();
      const from = (loc.state as { from?: string } | null)?.from;
      nav(from && from.startsWith("/admin") ? from : "/admin", { replace: true });
    },
  });
  if (me) return <Navigate to="/admin" replace />;
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ivory px-4">
      <meta name="robots" content="noindex, nofollow" />
      <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-cream blur-3xl" />
      <div className="relative w-full max-w-sm">
        <p className="text-center font-serif text-4xl tracking-[0.18em]">MOTIF</p>
        <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.24em] text-gold">Private studio access</p>
        <form
          className="mt-10 space-y-5 rounded-lg border border-line bg-white p-7 shadow-[0_20px_40px_-20px_rgba(31,30,29,0.12)]"
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate();
          }}
          data-testid="admin-login-form"
        >
          <div className="flex items-center gap-2 text-sm text-stone">
            <LockKeyhole className="h-4 w-4 text-gold" /> Owner sign-in
          </div>
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input id="username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} data-testid="admin-login-username-input" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="admin-login-password-input" />
          </div>
          {login.isError && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive" data-testid="admin-login-error">
              {errorMessage(login.error, "Sign-in failed")}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={login.isPending} data-testid="admin-login-submit-button">
            {login.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <a href="/" className="mt-6 block text-center text-xs text-stone hover:text-gold" data-testid="admin-login-back-link">
          ← Back to website
        </a>
      </div>
      <Toaster position="bottom-right" />
    </div>
  );
}
