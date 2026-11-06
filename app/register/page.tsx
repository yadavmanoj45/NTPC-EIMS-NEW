"use client";

import React, { useState } from "react";
import NtpcLogo from "@/components/branding/NtpcLogo";
import { User, Mail, Lock, Building, IdCard, AlertCircle, CheckCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    employeeId: "",
    name: "",
    email: "",
    password: "",
    department: "Electrical Maintenance",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || "Registration submitted for Admin approval!");
        setFormData({
          employeeId: "",
          name: "",
          email: "",
          password: "",
          department: "Electrical Maintenance",
        });
      } else {
        setError(data.error || "Registration failed");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-center items-center p-4 font-sans selection:bg-[#EAF4FF] selection:text-[#002B5C]">
      {/* Substation Background */}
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

      <div className="w-full max-w-md space-y-6 relative z-10 my-auto">
        {/* Official NTPC Logo Emblem */}
        <div className="flex flex-col items-center justify-center text-center">
          <NtpcLogo variant="blue" />
        </div>

        {/* Form Container */}
        <div className="bg-white/90 backdrop-blur-md p-6 sm:p-8 rounded-3xl shadow-2xl border border-white/40 text-[#002B5C]">
          <div className="text-center pb-4 mb-4 border-b border-[#003B73]/15">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#005BAC] bg-[#EAF4FF] px-3 py-1 rounded-full border border-[#005BAC]/20 inline-block mb-2">
              Access Request
            </span>
            <h1 className="text-xl font-extrabold text-[#002B5C]">Employee Access Registration</h1>
            <p className="text-xs text-[#003B73]/80 font-medium mt-1">
              Submit your employee credentials for Administrator verification
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="font-semibold">{error}</div>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-4 bg-[#EAF4FF] border border-[#005BAC]/30 rounded-2xl text-xs text-[#003B73] flex items-start gap-2.5">
              <CheckCircle className="w-5 h-5 text-[#005BAC] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{successMsg}</p>
                <p className="mt-1 text-[11px] text-[#003B73]/90 font-medium">
                  You will receive account access once an Administrator reviews and approves your registration request.
                </p>
                <div className="mt-3">
                  <Link href="/login" className="inline-flex items-center gap-1 font-bold text-[#005BAC] hover:underline">
                    <ArrowLeft className="w-3.5 h-3.5" /> Return to Login
                  </Link>
                </div>
              </div>
            </div>
          )}

          {!successMsg && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Employee ID <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    placeholder="e.g. EMP-10492"
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#002B5C] placeholder-[#003B73]/50 focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#002B5C] placeholder-[#003B73]/50 focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="e.g. rajesh@nmlelectric.in"
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#002B5C] placeholder-[#003B73]/50 focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Department <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Building className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full bg-[#EAF4FF]/50 border border-[#003B73]/25 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#002B5C] focus:outline-none focus:ring-2 focus:ring-[#005BAC] focus:bg-white font-medium transition-all"
                  >
                    <option value="Electrical Maintenance">Electrical Maintenance</option>
                    <option value="Substation Operations">Substation Operations</option>
                    <option value="Stores & Material">Stores & Material</option>
                    <option value="Instrumentation & Control">Instrumentation & Control</option>
                    <option value="Power Plant Operations">Power Plant Operations</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#003B73] mb-1.5">
                  Create Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#003B73]/60 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Minimum 6 characters"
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
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <span>Submit Registration Request</span>
                )}
              </button>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-[#003B73]/15 flex items-center justify-between text-xs font-medium">
            <span className="text-[#003B73]/70">Already registered?</span>
            <Link href="/login" className="font-bold text-[#005BAC] hover:text-[#003B73] hover:underline transition-colors">
              Back to Login
            </Link>
          </div>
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
