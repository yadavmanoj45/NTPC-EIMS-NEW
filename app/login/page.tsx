"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import NtpcLogo from "@/components/branding/NtpcLogo";
import MotionCard from "@/components/ui/MotionCard";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
  ArrowRight,
  ShieldCheck,
  Zap,
} from "lucide-react";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msLoading, setMsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const errParam = searchParams?.get("error");
    if (errParam === "access_requested") {
      setInfoMsg(
        "Your Microsoft account registration request has been submitted for Administrator review and approval."
      );
    } else if (errParam === "microsoft_unauthorized") {
      setError(
        "Your Microsoft account is authenticated, but you are not authorized to access NML ELECTRIC IMS. Please request system access."
      );
    } else if (errParam === "account_deactivated") {
      setError("Your user account is deactivated. Please contact your System Administrator.");
    } else if (errParam === "microsoft_config_missing") {
      setError(
        "Microsoft SSO is not configured on this server. Please sign in with your email and password."
      );
    } else if (errParam === "microsoft_denied") {
      setError("Microsoft authentication request was cancelled or denied.");
    } else if (errParam === "state_mismatch" || errParam === "token_exchange_failed") {
      setError("Microsoft authentication failed. Please try again.");
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();
      if (data.success) {
        setIsSuccess(true);
        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 250);
      } else {
        setError(data.error || "Invalid credentials. Please check your email and password.");
        setLoading(false);
      }
    } catch (err: any) {
      setError(err.message || "Unable to connect to authentication server. Please try again.");
      setLoading(false);
    }
  };

  const handleMicrosoftLogin = () => {
    setMsLoading(true);
    window.location.href = "/api/auth/microsoft";
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between items-center p-4 sm:p-6 lg:p-8 font-sans selection:bg-[#EAF4FF] selection:text-[#002B5C]">
      {/* 1. REALISTIC ELECTRICAL SUBSTATION FULL-SCREEN BACKGROUND WITH SUBTLE LIVE WALLPAPER ANIMATION */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <Image
          src="/substation-wallpaper.png"
          alt="Electrical Substation Infrastructure"
          fill
          priority
          className="object-cover object-center animate-subtle-zoom transform-gpu"
        />
        {/* Professional Dark Blue PSU Overlay: rgba(0, 43, 92, 0.65) */}
        <div className="absolute inset-0 bg-[#002B5C]/65 bg-gradient-to-tr from-[#002B5C]/85 via-[#003B73]/75 to-[#005BAC]/55 backdrop-brightness-90"></div>
        {/* Subtle grid accent overlay */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#FFFFFF_1px,transparent_1px)] [background-size:24px_24px]"></div>
      </div>

      {/* 2. TOP BRANDING BAR (Desktop & Mobile) */}
      <div className="relative z-10 w-full max-w-6xl flex items-center justify-between pt-2">
        {/* Left PSU Enterprise Slogan */}
        <div className="hidden sm:flex items-center gap-3 text-white/90 text-xs font-semibold tracking-wider">
          <div className="w-1 h-8 bg-[#005BAC] rounded-full"></div>
          <div>
            <div className="italic text-sm font-medium">Powering a Sustainable Tomorrow</div>
            <div className="text-[10px] text-white/70 uppercase tracking-widest font-mono">NTPC Electrical Infrastructure Platform</div>
          </div>
        </div>

        {/* Right Portal Badge */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-white bg-[#005BAC]/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/30 shadow-md flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            NTPC / NML Portal
          </span>
        </div>
      </div>

      {/* 3. CENTERED GLASSMORPHISM LOGIN CARD WITH ENTRANCE STAGGER & SUBTLE 3D TILT */}
      <div className={`relative z-10 my-auto w-full max-w-[460px] space-y-5 animate-login-card transition-all duration-300 ${isSuccess ? "opacity-0 scale-95" : ""}`}>
        {/* Official NTPC Logo Emblem Placement Above Login Card */}
        <div className="flex flex-col items-center justify-center space-y-2 text-center text-white login-stagger-1">
          <NtpcLogo variant="blue" className="transform hover:scale-105 transition-transform duration-300" />

          <div className="pt-1">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow-md nml-branding-reveal">
              NML ELECTRIC IMS
            </h1>
            <p className="text-xs text-white/80 font-medium tracking-wide scada-shimmer-text">
              Electrical Inventory Management System
            </p>
          </div>
        </div>

        {/* Glassmorphic Card Container: bg-white/90, backdrop-blur-md, border white/40 */}
        <MotionCard
          maxTilt={2}
          scale={1.005}
          className="bg-white/90 backdrop-blur-md border-white/40 shadow-2xl rounded-3xl p-6 sm:p-9 text-[#002B5C] transition-all login-stagger-2"
        >
          <div className="text-center pb-4 border-b border-[#003B73]/15 login-stagger-3">
            <h2 className="text-xl font-extrabold text-[#002B5C] tracking-tight">
              Welcome Back
            </h2>
            <p className="text-xs text-[#003B73]/80 font-medium mt-1">
              Sign in to access the system
            </p>
          </div>

          {/* Feedback Banners */}
          {error && (
            <div className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-start gap-2.5 animate-in fade-in duration-200 scada-shake-error">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="font-semibold">{error}</div>
            </div>
          )}

          {infoMsg && (
            <div className="mt-4 p-3.5 bg-[#EAF4FF] border border-[#005BAC]/30 rounded-2xl text-xs text-[#003B73] flex items-start gap-2.5 animate-in fade-in duration-200">
              <CheckCircle className="w-4 h-4 text-[#005BAC] shrink-0 mt-0.5" />
              <div className="font-semibold">{infoMsg}</div>
            </div>
          )}

          {/* Microsoft Account Primary Auth Button */}
          <div className="mt-5 space-y-4">
            <button
              type="button"
              onClick={handleMicrosoftLogin}
              disabled={loading || msLoading}
              className="w-full bg-white hover:bg-[#F0F6FE] active:bg-[#E2EEFE] text-[#002B5C] font-bold text-sm py-3 px-4 rounded-xl border border-[#003B73]/30 shadow-md hover:shadow-lg hover:border-[#005BAC] transition-all flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer group scada-btn-magnetic login-stagger-4"
            >
              {msLoading ? (
                <div className="w-5 h-5 border-2 border-[#005BAC] border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <svg width="20" height="20" viewBox="0 0 23 23" className="w-5 h-5 shrink-0 transition-transform group-hover:scale-105">
                  <path fill="#F25022" d="M1 1h10v10H1z" />
                  <path fill="#7FBA00" d="M12 1h10v10H12z" />
                  <path fill="#00A4EF" d="M1 12h10v10H1z" />
                  <path fill="#FFB900" d="M12 12h10v10H12z" />
                </svg>
              )}
              <span className="tracking-wide text-sm font-bold">Continue with Microsoft</span>
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-4 login-stagger-4">
              <div className="border-t border-[#003B73]/20 w-full"></div>
              <span className="bg-white/90 px-3 text-[11px] font-bold text-[#003B73]/70 uppercase tracking-wider absolute rounded-full">
                OR
              </span>
            </div>

            {/* Email / Username & Password Credentials Form */}
            <form onSubmit={handleSubmit} className="space-y-4 login-stagger-5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Email / Username <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email or username"
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#002B5C] placeholder-[#003B73]/50 focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all scada-input-focus scada-input-lift"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73]">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-bold text-[#005BAC] hover:text-[#003B73] hover:underline transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-[#002B5C] placeholder-[#003B73]/50 focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all scada-input-focus scada-input-lift"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-[#003B73]/60 hover:text-[#002B5C] p-1 rounded-md transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* PSU Blue Primary Submit Button (#005BAC) */}
              <button
                type="submit"
                disabled={loading || msLoading}
                className="w-full bg-[#005BAC] hover:bg-[#004A8F] active:bg-[#003B73] text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer scada-btn-magnetic group"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Authenticating Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4 scada-icon-right" />
                  </>
                )}
              </button>
            </form>

            {/* Access Request Registration Link */}
            <div className="pt-3 border-t border-[#003B73]/15 flex items-center justify-between text-xs font-medium">
              <span className="text-[#003B73]/70">Need employee system access?</span>
              <Link
                href="/register"
                className="font-bold text-[#005BAC] hover:text-[#003B73] transition-colors scada-link-underline"
              >
                Request Access
              </Link>
            </div>
          </div>
        </MotionCard>

        {/* Security Compliance Footer */}
        <div className="text-center text-[11px] font-semibold text-white/90 flex items-center justify-center gap-1.5 drop-shadow-md">
          <ShieldCheck className="w-4 h-4 text-sky-300" />
          <span>Authorized Personnel Only • NTPC / NML Enterprise Operations</span>
        </div>
      </div>

      {/* 4. BOTTOM FOOTER SUSTAINABILITY SLOGAN */}
      <div className="relative z-10 w-full max-w-6xl flex items-center justify-between pb-2 text-[#EAF4FF] text-[11px] font-medium tracking-wider">
        <div className="hidden md:block opacity-80">
          Official Electrical Substation Control & Material Management System
        </div>
        <div className="ml-auto font-bold tracking-widest text-right flex items-center gap-1.5 opacity-90">
          <span className="uppercase text-[10px] bg-white/10 px-2 py-0.5 rounded border border-white/20">SUSTAIN</span>
          <span className="text-white/80">PEOPLE • PLANET • PROSPERITY</span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#002B5C] flex items-center justify-center text-white">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm font-semibold">Loading NTPC Portal...</span>
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
