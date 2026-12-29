import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Camera, Eye, EyeOff, HandCoins, Loader2, ScanLine } from "lucide-react";
import { type FormEvent, useState } from "react";
import { AuthCard, AuthLink, AuthShell } from "@/components/device/auth-shell";
import { BIG_INPUT, BigButton } from "@/components/device/controls";
import { Alert } from "@/components/kit/alert";
import { useDocumentTitle } from "@/lib/document-title";
import { api } from "../lib/api.js";
import { meQuery } from "../lib/queries.js";

/** Halaman masuk admin, dengan jalan pintas ke alat hari-H di bawahnya. */
export function LoginPage() {
  useDocumentTitle("Masuk");
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}

function LoginForm() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);

  const login = useMutation({
    mutationFn: api.login,
    meta: { toast: false },
    onSuccess: async (data) => {
      queryClient.setQueryData(meQuery.queryKey, data);
      await navigate({ to: "/admin" });
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    login.mutate({ email, password });
  }

  return (
    <>
      <AuthCard>
        <form onSubmit={onSubmit} className="grid gap-3">
          <h1 className="sr-only">Masuk</h1>
          <label className="grid gap-1.5 text-base font-semibold">
            Email
            <input
              type="email"
              autoComplete="username"
              // biome-ignore lint/a11y/noAutofocus: halaman ini hanya untuk masuk
              autoFocus
              required
              placeholder="nama@contoh.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${BIG_INPUT} font-normal`}
            />
          </label>
          <div className="grid gap-1.5">
            <label htmlFor="kata-sandi" className="text-base font-semibold">
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="kata-sandi"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${BIG_INPUT} pe-14`}
              />
              <button
                type="button"
                onClick={() => setShow((value) => !value)}
                aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={show}
                className="absolute end-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground"
              >
                {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </div>
          {login.error && <Alert tone="error">{login.error.message}</Alert>}
          <BigButton type="submit" disabled={login.isPending} className="mt-2">
            {login.isPending && <Loader2 className="size-5 animate-spin" aria-hidden />}
            {login.isPending ? "Memeriksa…" : "Masuk"}
          </BigButton>
        </form>
      </AuthCard>

      {/* Penjaga pintu, photobooth, dan meja buwuh tidak punya akun: perangkat dipasangkan dengan kode dari admin. */}
      <AuthLink to="/scan" icon={ScanLine}>
        Scanner pintu
      </AuthLink>
      <div className="grid grid-cols-2 gap-3">
        <AuthLink to="/booth" icon={Camera}>
          Photobooth
        </AuthLink>
        <AuthLink to="/buwuh" icon={HandCoins}>
          Meja buwuh
        </AuthLink>
      </div>
    </>
  );
}
