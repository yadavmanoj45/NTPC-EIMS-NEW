"use client";

import React, { useState } from "react";
import NtpcLogo from "@/components/branding/NtpcLogo";
import { Mail, ArrowLeft, CheckCircle, ShieldCheck, KeyRound, AlertCircle } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-center items-center p-4 font-sans selection:bg-[#EAF4FF] selection:text-[#002B5C]">
      {/* Electrical Substation Background */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <Image
          src="/substation-wallpaper.png"
          alt="Electrical Substation Infrastructure"
          fill
          priority
          className="object-cover object-center animate-subtle-zoom transform-gpu"
        />
        <div className="absolute inset-0 bg-[#002B5C]/75 bg-gradient-to-tr from-[#002B5C]/90 via-[#003B73]/80 to-[#005BAC]/60"></div>
      </div>

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Official NTPC Logo Emblem */}
        <div className="flex flex-col items-center justify-center text-center">
          <NtpcLogo variant="blue" />
        </div>

        {/* Main Content Box */}
        <div className="bg-white/90 backdrop-blur-md p-6 sm:p-8 rounded-3xl shadow-2xl border border-white/40 text-[#002B5C]">
          <div className="text-center pb-4 mb-4 border-b border-[#003B73]/15">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#005BAC] bg-[#EAF4FF] px-3 py-1 rounded-full border border-[#005BAC]/20 inline-block mb-2">
              Security Assistance
            </span>
            <h1 className="text-xl font-extrabold text-[#002B5C]">Password Reset Request</h1>
            <p className="text-xs text-[#003B73]/80 font-medium mt-1">
              Enterprise Electrical Inventory Management System
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="font-semibold">{error}</div>
            </div>
          )}

          {submitted ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-12 h-12 bg-[#EAF4FF] text-[#005BAC] rounded-full flex items-center justify-center mx-auto border border-[#005BAC]/30">
                <CheckCircle className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#002B5C]">Reset Request Submitted</h2>
              <p className="text-xs text-[#003B73]/80 leading-relaxed font-medium">
                If an account matches <span className="font-bold text-[#002B5C]">{email}</span>, password reset instructions or Administrator notification has been dispatched.
              </p>
              <div className="p-3.5 bg-[#EAF4FF]/60 border border-[#005BAC]/20 rounded-2xl text-[11px] text-[#003B73] text-left space-y-1 font-medium">
                <div className="font-bold text-[#002B5C] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#005BAC]" />
                  Need immediate access?
                </div>
                <div>Contact NML System Administrator or Electrical Maintenance Helpdesk directly.</div>
              </div>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="w-full bg-[#005BAC] hover:bg-[#004A8F] text-white font-bold text-xs py-3 px-4 rounded-xl shadow-md transition-all inline-flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" /> Return to Login
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                setLoading(true);
                setTimeout(() => {
                  setSubmitted(true);
                  setLoading(false);
                }, 600);
              }}
              className="space-y-4"
            >
              <p className="text-xs text-[#003B73]/80 leading-relaxed font-medium">
                Enter your registered corporate email or username. We will process your account recovery request via System Administrator approval.
              </p>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Corporate Email / Username <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. employee@nmlelectric.in"
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#002B5C] placeholder-[#003B73]/50 focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#005BAC] hover:bg-[#004A8F] active:bg-[#003B73] text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Processing Request...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Send Reset Request</span>
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#005BAC] hover:text-[#003B73] hover:underline transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
                </Link>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-[11px] font-semibold text-white/90 flex items-center justify-center gap-1.5 drop-shadow-md">
          <ShieldCheck className="w-4 h-4 text-sky-300" />
          <span>NTPC / NML Enterprise Operations Security</span>
        </div>
      </div>
    </div>
  );
}
