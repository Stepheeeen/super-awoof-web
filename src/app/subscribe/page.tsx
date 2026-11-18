"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import axios from "axios";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ToastProvider, useToast } from "@/context/ToastContext";
import { baseUrl } from "@/lib/constants";
import { attributionPayload } from "@/lib/attribution";

/**
 * MVAS landing page for paid traffic.
 *
 * Subscription is billed by the carrier and is completed outside the browser,
 * by SMS keyword or USSD. The number is collected here so the click that paid
 * for this visitor can be banked against it: MTN's billing callback carries
 * only an MSISDN, so without this step the subscription cannot be attributed.
 */

const PLANS = [
  { pcode: "2223", name: "Daily", price: 200, validity: "1 day", coins: 5 },
  { pcode: "2224", name: "Weekly", price: 500, validity: "7 days", coins: 20 },
  { pcode: "2225", name: "Monthly", price: 700, validity: "30 days", coins: 50 },
];

function SubscribeForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [pcode, setPcode] = useState("2223");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [instructions, setInstructions] = useState<{
    msg: string;
    shortCode: string;
    keyword: string;
    // The carrier checkout page, when one is configured for this plan. It is
    // the primary route but not a universal one, so it is offered alongside
    // the dial and text instructions rather than replacing them.
    redirectUrl?: string | null;
    // A checkout page exists for this plan but was withheld because the
    // visitor is not on MTN's network. Switching to mobile data gets it.
    needsMobileData?: boolean;
    // Which plan they picked. The dial code opens a menu that cannot know
    // their choice, so the page has to tell them what to select.
    planLabel?: string;
  } | null>(null);

  const selected = PLANS.find((p) => p.pcode === pcode) ?? PLANS[1];

  const handleSubscribe = async () => {
    if (fullName.trim().length < 3) {
      showToast("Please enter your full name.", "error");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 11) {
      showToast("Please enter a valid 10 or 11-digit MTN number.", "error");
      return;
    }

    // Held until they confirm they have subscribed: the account cannot be
    // created until MTN tells us the charge went through.
    try {
      localStorage.setItem("subscribeFullName", fullName.trim());
      localStorage.setItem("subscribePhone", cleanPhone);
    } catch {
      // Storage unavailable; the details stay in component state for this visit.
    }

    // Sent whether or not there is a click to attribute. An organic visitor
    // still needs the trxId the endpoint mints, because that is what the
    // checkout callback echoes back to tell us which number subscribed.
    const attribution = attributionPayload();

    try {
      setLoading(true);
      const response = await axios.post(`${baseUrl}/mno/subscribe`, {
        phone: cleanPhone,
        pcode,
        ...attribution,
      });
      const data = response.data?.data ?? response.data;

      try {
        localStorage.setItem("subscribeTrxId", data.trxId || "");
      } catch {
        // Only used for support lookups; not worth failing the handoff.
      }

      // Both routes are shown. The checkout page bills in the browser and is
      // the quicker path, but the carrier's anti-fraud layer refuses requests
      // that do not arrive over its own network, so a visitor on Wi-Fi needs
      // the dial and text instructions to be right there rather than hidden
      // behind a failed redirect.
      setInstructions({
        msg: data.msg,
        shortCode: data.shortCode ?? "20138",
        keyword: data.keyword ?? "SA1",
        redirectUrl: data.redirectUrl ?? null,
        needsMobileData: !!data.checkoutNeedsMobileData,
        planLabel: `${selected.name} (\u20a6${selected.price})`,
      });
    } catch (error: unknown) {
      const message =
        (axios.isAxiosError(error) &&
          (error.response?.data?.message || error.response?.data?.error)) ||
        "Could not start your subscription. Please try again.";
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  /**
   * Creates the account once the subscriber says they have paid.
   *
   * Registration is only accepted after MTN's billing callback has landed, so
   * this doubles as the check that the subscription actually went through. A
   * rejection usually means the callback has not arrived yet rather than
   * anything being wrong, so it is phrased as "try again in a moment".
   */
  const handleConfirmedSubscription = async () => {
    let name = fullName.trim();
    let number = phone.replace(/\D/g, "");
    try {
      name = name || localStorage.getItem("subscribeFullName") || "";
      number = number || localStorage.getItem("subscribePhone") || "";
    } catch {
      // fall back to whatever is in component state
    }

    if (!name || !number) {
      showToast("Please enter your name and number first.", "error");
      return;
    }

    try {
      setConfirming(true);
      await axios.post(`${baseUrl}/account/register`, {
        fullname: name,
        phone: number,
      });

      try {
        localStorage.setItem("pendingPhone", number);
        localStorage.removeItem("pendingEmail");
        localStorage.setItem("verifyEndpoint", "/account/verify");
        localStorage.setItem("isNewAccount", "true");
      } catch {
        // The OTP screen reads these; without storage it will ask again.
      }

      showToast("Subscription confirmed! Check your SMS for the code.", "success");
      setTimeout(() => router.push("/auth/otp"), 900);
    } catch (error: unknown) {
      const message =
        (axios.isAxiosError(error) &&
          (error.response?.data?.message || error.response?.data?.error)) ||
        "";

      // Already registered: they are a returning user, so send them to sign in.
      if (message.toLowerCase().includes("already exists")) {
        showToast("You already have an account — signing you in.", "success");
        setTimeout(() => router.push("/auth/signin"), 900);
        return;
      }

      showToast(
        "We haven't received your subscription from MTN yet. Give it a moment and tap again.",
        "error",
      );
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="w-full grid grid-cols-1 md:grid-cols-2" style={{ maxWidth: 1100 }}>
        {/* Left – Branding */}
        <div
          className="desktop-only"
          style={{ flexDirection: "column", justifyContent: "center", padding: "60px 48px", gap: 32 }}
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
              Spin.<br />Win.<br />Repeat.
            </h1>
            <p style={{ fontSize: 16, color: "rgba(255,255,255,0.45)", lineHeight: 1.7, maxWidth: 340 }}>
              Subscribe on MTN and get coins every cycle to play with.
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 16 }}>
            {["Charged to your MTN airtime", "Coins credited automatically", "Stop anytime"].map((f) => (
              <div key={f} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green)" }}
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
          style={{
            padding: "32px 24px",
            display: "flex",
            flexDirection: "column",
            gap: 20,
            width: "100%",
            maxHeight: "90dvh",
            overflowY: "auto",
          }}
        >
          <div className="mobile-only text-center mb-2 flex-col">
            <h1 className="font-display" style={{ fontSize: 32, color: "white", marginBottom: 8 }}>
              Start playing
            </h1>
            <p style={{ fontSize: 14, color: "var(--muted)" }}>Subscribe with your MTN number</p>
          </div>

          <div className="desktop-only flex-col">
            <h2 className="font-display" style={{ fontSize: 24, color: "white", marginBottom: 4 }}>
              Subscribe
            </h2>
            <p style={{ fontSize: 13, color: "var(--muted)" }}>Billed to your MTN airtime</p>
          </div>

          {instructions ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <p style={{ fontSize: 15, color: "white", lineHeight: 1.6 }}>{instructions.msg}</p>

              {instructions.redirectUrl ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <Button
                    text={`Subscribe now · \u20a6${selected.price}`}
                    onClick={() => {
                      window.location.href = instructions.redirectUrl as string;
                    }}
                  />
                  <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6, textAlign: "center" }}>
                    One tap, billed to your MTN airtime. No code to dial.
                  </p>
                </div>
              ) : null}

              {instructions.needsMobileData ? (
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    lineHeight: 1.6,
                    textAlign: "center",
                  }}
                >
                  On MTN mobile data you can subscribe in one tap. Turn off
                  Wi-Fi and reload this page, or just dial the code below.
                </p>
              ) : null}

              {/* The SMS keyword, shown only when the online route is not
                  available on this connection or for this plan. The USSD code
                  used to lead here and has been removed: it did not work. */}
              <div
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  padding: 20,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  {instructions.redirectUrl ? "Or subscribe by SMS" : "Subscribe by SMS"}
                </div>
                <div className="font-display" style={{ fontSize: 26, color: "var(--green)" }}>
                  {instructions.keyword} to {instructions.shortCode}
                </div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Send <strong style={{ color: "white" }}>{instructions.keyword}</strong> as a text
                  message to <strong style={{ color: "white" }}>{instructions.shortCode}</strong>
                </div>
                {instructions.planLabel ? (
                  <div style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                    Choose <strong style={{ color: "white" }}>{instructions.planLabel}</strong> when
                    the menu replies — the keyword cannot pick your plan for you.
                  </div>
                ) : null}
              </div>
              <a
                href={`sms:${instructions.shortCode}${smsBodySeparator()}body=${encodeURIComponent(instructions.keyword)}`}
                style={{
                  textAlign: "center",
                  fontSize: 14,
                  color: "var(--green)",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Open messages
              </a>

              <Button
                text="I have subscribed"
                onClick={handleConfirmedSubscription}
                isLoading={confirming}
              />

              <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6, textAlign: "center" }}>
                Tap this once your subscription is confirmed by SMS. We'll send
                you a code to finish setting up your account.
              </p>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 500 }}>Choose a plan</span>
                {PLANS.map((plan) => {
                  const active = plan.pcode === pcode;
                  return (
                    <button
                      key={plan.pcode}
                      onClick={() => setPcode(plan.pcode)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "14px 16px",
                        borderRadius: 12,
                        cursor: "pointer",
                        textAlign: "left",
                        background: active ? "rgba(0,200,120,0.08)" : "transparent",
                        border: `1px solid ${active ? "var(--green)" : "var(--border)"}`,
                      }}
                    >
                      <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <span style={{ fontSize: 15, color: "white", fontWeight: 700 }}>{plan.name}</span>
                        <span style={{ fontSize: 12, color: "var(--muted)" }}>
                          {plan.coins} coins · {plan.validity}
                        </span>
                      </span>
                      <span className="font-display" style={{ fontSize: 18, color: active ? "var(--green)" : "white" }}>
                        ₦{plan.price}
                      </span>
                    </button>
                  );
                })}
              </div>

              <Input
                label="Full Name"
                placeholder="Your full name"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onEnter={handleSubscribe}
              />

              <Input
                label="MTN Phone Number"
                placeholder="0803 000 0000"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onEnter={handleSubscribe}
              />

              <Button
                text={`Subscribe for ₦${selected.price}`}
                onClick={handleSubscribe}
                isLoading={loading}
              />

              <p style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.6, textAlign: "center" }}>
                MTN numbers only. Renews every {selected.validity} until you stop.
                Text STOP to 20138 to cancel.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


/**
 * iOS expects `sms:<number>&body=`, Android expects `sms:<number>?body=`.
 * Getting it wrong on iOS opens a blank message with no recipient.
 */
const smsBodySeparator = () =>
  typeof navigator !== "undefined" && /iP(hone|ad|od)/.test(navigator.userAgent)
    ? "&"
    : "?";

export default function SubscribePage() {
  return (
    <ToastProvider>
      <SubscribeForm />
    </ToastProvider>
  );
}
