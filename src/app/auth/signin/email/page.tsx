"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import axios from "axios";
import { Input, PasswordInput } from "@/components/Input";
import { Button } from "@/components/Button";
import { ToastProvider, useToast } from "@/context/ToastContext";
import { baseUrl, setTokens, setUser } from "@/lib/constants";
import { apiErrorMessage } from "@/lib/apiError";

function SignInEmailForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      showToast("Please fill in all fields.", "error");
      return;
    }
    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!isEmailValid) {
      showToast("Please enter a valid email address.", "error");
      return;
    }
    try {
      setLoading(true);
      const response = await axios.post(`${baseUrl}/account/login`, { email: email.trim(), password });
      setUser(response.data.account);
      setTokens(response.data.accessToken, response.data.refreshToken);
      localStorage.setItem("loginTimestamp", Date.now().toString());
      showToast("Welcome back!", "success");
      setTimeout(() => router.push("/dashboard"), 1000);
    } catch (error: any) {
      const msg = apiErrorMessage(error, "An error occurred. Try again.");
      if (msg === "Please verify your account in order to login") {
        showToast("Account unverified. Sending verification code...", "error");
        try {
          await axios.post(`${baseUrl}/account/send-otp`, { emailOrPhone: email });
          localStorage.setItem("pendingEmail", email);
          localStorage.removeItem("pendingPhone");
          localStorage.setItem("verifyEndpoint", "/account/verify");
          localStorage.setItem("isNewAccount", "true");
          showToast("Verification code sent to your email!", "success");
          setTimeout(() => router.push("/auth/otp"), 1200);
        } catch (otpErr: any) {
          showToast(apiErrorMessage(otpErr, "Failed to send verification code. Try again."), "error");
        }
      } else {
        showToast(msg, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      {/* Two-column layout on large screens */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2" style={{ maxWidth: 1100 }}>
        {/* Left – Branding */}
        <div
          className="desktop-only"
          style={{
            flexDirection: "column",
            justifyContent: "center",
            padding: "60px 48px",
            gap: 32,
          }}
        >
          <Image
            src="/images/favicon.png"
            alt="Super Awoof"
            width={72}
            height={72}
            style={{ borderRadius: 20, height: "auto" }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <h1 className="font-display" style={{ fontSize: 48, lineHeight: 1.1, color: "white" }}>
              Welcome<br />back.
            </h1>
            <p style={{ fontSize: 16, color: "rgba(255,255,255,0.45)", lineHeight: 1.7, maxWidth: 340 }}>
              Log in to your account and continue your winning streak on Super Awoof.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 16 }}>
            {["Cash out to your bank", "Coins every cycle", "Stop anytime"].map((f) => (
              <div key={f} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 8, height: 8, borderRadius: "50%",
                    background: "var(--green)",
                  }}
                  className="pulse-dot"
                />
                <span style={{ fontSize: 14, color: "rgba(255,255,255,0.5)", fontWeight: 500 }}>{f}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right – Form */}
        <div
          className="card auth-form-card"
          style={{ padding: "32px 24px", display: "flex", flexDirection: "column", gap: 24, width: "100%", maxHeight: "90dvh", overflowY: "auto" }}
        >
          {/* Mobile Welcome Message */}
          <div className="mobile-only text-center mb-2 flex-col">
            <h1 className="font-display" style={{ fontSize: 32, color: "white", marginBottom: 8 }}>
              Welcome back
            </h1>
            <p style={{ fontSize: 14, color: "var(--muted)" }}>Enter your credentials to sign in</p>
          </div>

          <div className="desktop-only flex-col">
            <h2 className="font-display" style={{ fontSize: 24, color: "white", marginBottom: 4 }}>
              Sign In
            </h2>
            <p style={{ fontSize: 13, color: "var(--muted)" }}>Enter your credentials to continue</p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <Input
              label="Email Address"
              placeholder="you@example.com"
              type="email"
              inputMode="email"
              autoComplete="email"
              onEnter={handleLogin}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <PasswordInput
              label="Password"
              placeholder="Your password"
              autoComplete="current-password"
              onEnter={handleLogin}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Button text="Sign In" onClick={handleLogin} isLoading={loading} />
            <button
              onClick={() => router.push("/auth/signin")}
              style={{
                background: "none", border: "none", cursor: "pointer",
                fontSize: 13, color: "var(--muted)", textAlign: "center",
              }}
            >
              Use phone number instead
            </button>
          </div>

          <div
            style={{
              borderTop: "1px solid var(--border)",
              paddingTop: 24,
              textAlign: "center",
              fontSize: 14,
              color: "var(--muted)",
            }}
          >
            New to Super Awoof?{" "}
            <button
              onClick={() => router.push("/auth/signup")}
              style={{
                background: "none", border: "none", cursor: "pointer",
                color: "var(--green)", fontWeight: 700,
              }}
            >
              Create account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignInEmailPage() {
  return (
    <ToastProvider>
      <SignInEmailForm />
    </ToastProvider>
  );
}
