"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Button } from "@/components/Button";
import { baseUrl } from "@/lib/constants";

/**
 * Shown when a subscriber's cycle has run out.
 *
 * The moment a subscription lapses is the moment the player is most likely to
 * leave, and until now the only thing waiting for them was an empty coin
 * balance. This puts the way back in front of them: pick a plan, confirm, and
 * either tap straight through to the carrier checkout or dial the code.
 *
 * It never dismisses itself into nothing -- the player can close it and keep
 * looking around, which matters because a modal that traps someone is worse
 * than no modal at all.
 */

const PLANS = [
  { pcode: "2223", name: "Daily", price: 200, validity: "1 day", coins: 5 },
  { pcode: "2224", name: "Weekly", price: 500, validity: "7 days", coins: 20 },
  { pcode: "2225", name: "Monthly", price: 700, validity: "30 days", coins: 50 },
];

type Instructions = {
  msg: string;
  shortCode: string;
  keyword: string;
  redirectUrl?: string | null;
  needsMobileData?: boolean;
};

interface ResubscribeModalProps {
  visible: boolean;
  onClose: () => void;
  /** The player's MSISDN, so they never have to type it again. */
  phone?: string;
  /** True when they had a subscription that has now lapsed. */
  lapsed?: boolean;
}

export const ResubscribeModal = ({
  visible,
  onClose,
  phone,
  lapsed = true,
}: ResubscribeModalProps) => {
  const router = useRouter();
  const [pcode, setPcode] = useState("2223");
  const [loading, setLoading] = useState(false);
  const [instructions, setInstructions] = useState<Instructions | null>(null);
  const [error, setError] = useState("");

  if (!visible) return null;

  const selected = PLANS.find((p) => p.pcode === pcode) ?? PLANS[0];

  const renew = async () => {
    // Without a number on file there is nothing to subscribe, so hand over to
    // the full page rather than failing here.
    if (!phone) {
      router.push("/subscribe");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await axios.post(`${baseUrl}/mno/subscribe`, {
        phone: phone.replace(/\D/g, "").replace(/^234/, "0"),
        pcode,
      });
      const data = res.data?.data ?? res.data;

      setInstructions({
        msg: data.msg,
        shortCode: data.shortCode ?? "20138",
        keyword: data.keyword ?? "SA1",
        redirectUrl: data.redirectUrl ?? null,
        needsMobileData: !!data.checkoutNeedsMobileData,
      });
    } catch (e: unknown) {
      const message =
        (axios.isAxiosError(e) &&
          (e.response?.data?.message || e.response?.data?.error)) ||
        "Could not start that just now. Please try again.";
      setError(String(message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card animate-fade-in"
        onClick={(e) => e.stopPropagation()}
        style={{ padding: "28px 24px", gap: 18, display: "flex", flexDirection: "column" }}
      >
        <div style={{ textAlign: "center" }}>
          <h3 className="font-display" style={{ fontSize: 24, color: "white", marginBottom: 6 }}>
            {lapsed ? "Your subscription has ended" : "Out of coins"}
          </h3>
          <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6 }}>
            {instructions
              ? instructions.msg
              : "Pick a plan to get your coins back and keep playing."}
          </p>
        </div>

        {!instructions ? (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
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
                      padding: "12px 14px",
                      borderRadius: 12,
                      cursor: "pointer",
                      textAlign: "left",
                      minHeight: 44,
                      background: active ? "rgba(0,200,120,0.08)" : "transparent",
                      border: `1px solid ${active ? "var(--green)" : "var(--border)"}`,
                    }}
                  >
                    <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <span style={{ fontSize: 14, color: "white", fontWeight: 700 }}>
                        {plan.name}
                      </span>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>
                        {plan.coins} coins · {plan.validity}
                      </span>
                    </span>
                    <span
                      className="font-display"
                      style={{ fontSize: 17, color: active ? "var(--green)" : "white" }}
                    >
                      &#8358;{plan.price}
                    </span>
                  </button>
                );
              })}
            </div>

            {error ? (
              <p style={{ fontSize: 12, color: "var(--danger)", textAlign: "center" }}>{error}</p>
            ) : null}

            <Button
              text={`Renew for ₦${selected.price}`}
              onClick={renew}
              isLoading={loading}
            />
          </>
        ) : (
          <>
            {instructions.redirectUrl ? (
              <Button
                text="Continue to subscribe"
                onClick={() => {
                  window.location.href = instructions.redirectUrl as string;
                }}
              />
            ) : null}

            <div
              style={{
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 16,
                display: "flex",
                flexDirection: "column",
                gap: 8,
                textAlign: "center",
              }}
            >
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                {instructions.redirectUrl ? "Or subscribe by SMS" : "Subscribe by SMS"}
              </span>
              <span className="font-display" style={{ fontSize: 23, color: "var(--green)" }}>
                {instructions.keyword} to {instructions.shortCode}
              </span>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                Send <strong style={{ color: "white" }}>{instructions.keyword}</strong> to{" "}
                <strong style={{ color: "white" }}>{instructions.shortCode}</strong>, and choose{" "}
                <strong style={{ color: "white" }}>
                  {selected.name} (&#8358;{selected.price})
                </strong>
              </span>
            </div>

            {instructions.needsMobileData ? (
              <p style={{ fontSize: 11, color: "var(--muted)", textAlign: "center", lineHeight: 1.6 }}>
                On MTN mobile data you can subscribe in one tap. Turn off Wi-Fi
                and try again, or dial the code above.
              </p>
            ) : null}

            <a
              href={`sms:${instructions.shortCode}${
                typeof navigator !== "undefined" &&
                /iP(hone|ad|od)/.test(navigator.userAgent)
                  ? "&"
                  : "?"
              }body=${encodeURIComponent(instructions.keyword)}`}
              style={{
                textAlign: "center",
                fontSize: 13,
                color: "var(--green)",
                fontWeight: 700,
                textDecoration: "none",
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              Open messages
            </a>
          </>
        )}

        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 13,
            color: "var(--muted)",
            minHeight: 44,
          }}
        >
          Not now
        </button>
      </div>
    </div>
  );
};
