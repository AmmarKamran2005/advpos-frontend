"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { vizoResolver } from "@/lib/zod-resolver";
import { z } from "zod";
import axios from "axios";
import {
  Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ArrowRight, ShieldCheck,
  PackageCheck, BookCheck,
} from "lucide-react";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Toaster, toast } from "@/components/ui/toaster";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  saveSession,
  fetchMustChangePassword,
  API_BASE_URL,
  type SessionUser,
} from "@/components/providers/session-provider";
import { VizoLogo, PRODUCT_NAME } from "@/components/brand/vizo-logo";
import { CorewellCredit } from "@/components/brand/corewell-credit";
import { cn } from "@/lib/utils";
import s from "./login.module.css";

/* Stagger index for the entrance animation (login.module.css .rise). */
const at = (i: number) => ({ "--i": i }) as React.CSSProperties;

const LoginSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  remember: z.boolean().optional(),
});

type LoginForm = z.infer<typeof LoginSchema>;

/**
 * One sign-in for everybody (the owner, 12 Dec).
 *
 * The page used to open with four "Choose your panel" cards and a button that
 * read "Sign in as <role>". Picking a card never decided anything -- the
 * account's own role, from the API, always chose where the person landed --
 * so the cards were a step with no effect. Now there is an email, a password
 * and "Sign in"; the role that comes back with the session (user.homePath)
 * opens the right panel.
 */
function LoginForm() {
  const router = useRouter();

  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  /* Bumped on every failed attempt so the error box shakes again, not only the first time. */
  const [attempt, setAttempt] = React.useState(0);

  const form = useForm<LoginForm>({
    resolver: vizoResolver(LoginSchema),
    defaultValues: { email: "", password: "", remember: true },
  });

  async function onSubmit(data: LoginForm) {
    setServerError(null);
    try {
      const res = await axios.post<{ token: string; expiresAt: string; user: SessionUser }>(
        `${API_BASE_URL}/auth/login`,
        { email: data.email, password: data.password }
      );

      const { token, user } = res.data;
      /* "Keep me signed in" unticked = session cookies, gone when the browser closes. */
      saveSession(token, user, data.remember !== false);

      /* A temporary password (new account, or reset by the Super Admin) is
         replaced before anything else. */
      if (await fetchMustChangePassword(token)) {
        toast.success(`Welcome, ${user.fullName}`, { description: "Choose your own password to continue." });
        router.replace("/setup");
        return;
      }

      toast.success(`Signed in as ${user.fullName}`, { description: `${user.roleLabel} panel` });

      /* middleware puts the path the user actually wanted on ?next= when it
         bounced them here; otherwise use the landing page the role carries
         in the database. */
      const next = searchParams.get("next");
      router.replace(next && next.startsWith("/") ? next : user.homePath || "/dashboard");
    } catch (err) {
      let message = "Something went wrong signing in. Try again.";
      console.log("Login error", err);
      if (axios.isAxiosError(err)) {
        if (err.response) {
          if (err.response.status === 423) {
            router.push("/locked");
            return;
          }
          message =
            (err.response.data as { message?: string } | undefined)?.message ??
            "That email and password do not match any account.";
        } else {
          message = "Cannot reach the server. Check that the API is running.";
        }
      }
      setServerError(message);
      setAttempt((n) => n + 1);
      toast.error("Sign-in failed", { description: message });
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white dark:bg-navy-950 font-sans text-navy-900 dark:text-white antialiased">
      {/* ── LEFT: brand + form ────────────────────────────────── */}
      <div className="flex flex-col px-6 py-8 sm:px-10 lg:px-14 xl:px-20 relative">
        <div className={cn("flex items-center justify-between", s.rise)} style={at(0)}>
          <div className="flex items-center gap-3">
            <VizoLogo height={48} priority />
            <div className="hidden sm:block border-l border-slate-200 dark:border-navy-800 pl-3">
              <div className="text-base font-bold leading-none">
                Vizo <span className="text-brand-yellow">Sales</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Sales · Inventory · Accounting
              </div>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex-1 flex flex-col justify-center w-full max-w-md mx-auto py-10">
          <div className={cn("mb-8", s.rise)} style={at(1)}>
            <h1 className="text-4xl font-bold tracking-tight">Welcome back</h1>
            <p className="text-base text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              Sign in to {PRODUCT_NAME} with your work email and password.
            </p>
          </div>

          {serverError && (
            <div key={attempt} role="alert" className={cn("mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-danger/5 border border-danger/30 text-sm", s.shake)}>
              <AlertCircle className="size-4 text-danger flex-shrink-0 mt-0.5" />
              <div className="text-danger-dark dark:text-danger-light">{serverError}</div>
            </div>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className={cn("space-y-5", s.rise)} style={at(2)} noValidate>
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel required className="text-sm">Email address</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Mail className="size-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <Input
                        type="email"
                        placeholder="you@vizo.com.pk"
                        autoComplete="email"
                        autoFocus
                        className="h-12 pl-11 text-base rounded-xl tabular"
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between mb-1.5">
                    <FormLabel required className="!mb-0 text-sm">Password</FormLabel>
                    <Link href="/forgot-password" className="text-sm text-brand-yellow-700 dark:text-brand-yellow hover:underline font-medium">
                      Forgot password?
                    </Link>
                  </div>
                  <FormControl>
                    <div className="relative">
                      <Lock className="size-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className="h-12 pl-11 pr-12 text-base rounded-xl tabular"
                        {...field}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 text-slate-400"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="remember" render={({ field }) => (
                <FormItem className="flex items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} id="remember" />
                  </FormControl>
                  <Label htmlFor="remember" className="cursor-pointer text-sm font-normal">
                    Keep me signed in
                  </Label>
                </FormItem>
              )} />

              <Button
                type="submit"
                variant="accent"
                size="lg"
                className={cn("w-full h-12 rounded-xl text-base font-semibold [&_svg]:size-5", s.shine)}
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? (
                  <><Loader2 className="animate-spin" /> Signing in…</>
                ) : (
                  <>Sign in <ArrowRight /></>
                )}
              </Button>
            </form>
          </Form>

          <div className={cn("mt-6 flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200/70 dark:border-navy-800 p-3.5", s.rise)} style={at(3)}>
            <ShieldCheck className="size-4 text-success flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Your account opens your own panel — Sales, Order Department, Accounts
              or Admin — on its own. Trouble signing in? Ask your administrator.
            </p>
          </div>
        </div>

        {/* The year is today's -- the page is prerendered, so the build year
            may differ for a moment after New Year; suppressHydrationWarning
            covers exactly that. */}
        <footer
          className={cn("pt-5 border-t border-slate-200 dark:border-navy-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-2xs text-slate-400 dark:text-slate-500", s.rise)}
          style={at(4)}
        >
          <div suppressHydrationWarning>© {new Date().getFullYear()} {PRODUCT_NAME}</div>
          <CorewellCredit />
        </footer>
      </div>

      {/* ── RIGHT: what each panel does ──────────────────────── */}
      <div className="hidden lg:flex relative bg-navy-900 text-white overflow-hidden">
        <div className={cn("absolute inset-0 opacity-[0.05]", s.grid)}
             style={{ backgroundImage: "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)", backgroundSize: "64px 64px" }} />
        <div className={cn("absolute top-1/4 -right-20 w-96 h-96 bg-brand-yellow/15 rounded-full blur-3xl", s.orb1)} />
        <div className={cn("absolute bottom-1/4 -left-10 w-72 h-72 bg-brand-yellow/10 rounded-full blur-3xl", s.orb2)} />
        <div className={cn("absolute top-10 left-1/3 w-56 h-56 bg-sky-400/10 rounded-full blur-3xl", s.orb3)} />

        {/* Two small cards drifting over the panel: what the system does all day.
            ILLUSTRATIONS, not data -- they used to show an order number and a
            rupee amount that looked live and were made up. Now they name the
            two things the app does and carry a moving bar, nothing more. */}
        <div aria-hidden className={cn("absolute top-14 right-16 z-10 hidden xl:block", s.fadeScale)} style={at(6)}>
          <div className={cn("w-60 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-md shadow-2xl", s.float)}>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="size-7 rounded-lg bg-success/15 flex items-center justify-center">
                <PackageCheck className="size-4 text-success" />
              </span>
              Orders packed &amp; dispatched
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className={cn("h-full w-full rounded-full bg-success/80", s.grow, s.shimmerBar)} />
            </div>
          </div>
        </div>
        <div aria-hidden className={cn("absolute bottom-16 right-24 z-10 hidden xl:block", s.fadeScale)} style={at(8)}>
          <div className={cn("w-60 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-md shadow-2xl", s.float2)}>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="size-7 rounded-lg bg-brand-yellow/15 flex items-center justify-center">
                <BookCheck className="size-4 text-brand-yellow" />
              </span>
              Collections posted to the ledger
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className={cn("h-full w-full rounded-full bg-brand-yellow/80", s.grow, s.shimmerBar)} />
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col justify-center p-12 xl:p-16 w-full">
          <div className="max-w-lg">
            <div className={cn("inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-yellow/10 border border-brand-yellow/20 text-brand-yellow text-xs font-semibold uppercase tracking-wider mb-8", s.rise)} style={at(1)}>
              <span className="size-1.5 rounded-full bg-brand-yellow animate-pulse-soft" />
              One system, four panels
            </div>
            <h2 className={cn("text-4xl xl:text-5xl font-bold leading-[1.15] tracking-tight", s.rise)} style={at(2)}>
              Everyone works in the <span className={s.accentText}>same place</span>.
            </h2>
            <p className={cn("text-base text-slate-300 mt-6 leading-relaxed", s.rise)} style={at(3)}>
              An order starts with Sales, gets packed by the Order Department, and
              lands with Accounts — without a single message leaving the building.
            </p>

            <ol className="relative mt-10 space-y-5">
              {/* the thread that joins the three steps, drawn once */}
              <span aria-hidden className="absolute left-4 top-4 bottom-4 w-px bg-white/10" />
              <span aria-hidden className={cn("absolute left-4 top-4 bottom-4 w-px bg-gradient-to-b from-brand-yellow via-brand-yellow/70 to-brand-yellow/20", s.flowLine)} />
              <FlowStep
                n={1}
                title="Sales"
                body="Takes the order on the phone, sees live stock and the customer's balance before promising anything."
              />
              <FlowStep
                n={2}
                title="Order Department"
                body="Picks it up the moment it's placed, checks stock, packs it, and books the delivery."
              />
              <FlowStep
                n={3}
                title="Accounts"
                body="Records the money, keeps the ledgers, and closes the books."
              />
            </ol>
          </div>
        </div>
      </div>

      <Toaster />
    </div>
  );
}

function FlowStep({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className={cn("relative flex gap-4", s.rise)} style={at(3 + n)}>
      <div className="relative size-8 flex-shrink-0">
        <span aria-hidden className={cn("absolute inset-0 rounded-full bg-brand-yellow/30", s.ping)} style={at(n)} />
        <div className="relative size-8 rounded-full bg-navy-900 border border-brand-yellow/40 flex items-center justify-center tabular text-sm font-bold text-brand-yellow">
          {n}
        </div>
      </div>
      <div>
        <div className="text-sm font-semibold text-white">{title}</div>
        <p className="text-sm text-slate-300 mt-0.5 leading-relaxed">{body}</p>
      </div>
    </li>
  );
}

function AuthLoading() {
  return (
    <div className="min-h-screen bg-white dark:bg-navy-950 flex items-center justify-center">
      <div className="size-8 border-2 border-slate-200 dark:border-navy-700 border-t-brand-yellow rounded-full animate-spin" />
    </div>
  );
}

export default function LoginPage() {
  /* useSearchParams() bails out of prerendering unless it is under a
     boundary, so the page shell is the boundary and the form is the child. */
  return (
    <React.Suspense fallback={<AuthLoading />}>
      <LoginForm />
    </React.Suspense>
  );
}
