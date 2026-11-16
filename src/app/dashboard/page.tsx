"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import axios from "axios";
import { SlotMachine } from "@/components/SlotMachine";
import { Modal } from "@/components/Modal";
import { OutOfSpinsModal } from "@/components/OutOfSpinsModal";
import { ToastProvider, useToast } from "@/context/ToastContext";
import { baseUrl, getUser, getAccessToken, setUser } from "@/lib/constants";
import { canDeposit, isVasSubscriber } from "@/lib/features";
import { WinnersTicker } from "@/components/WinnersTicker";
import { ResubscribeModal } from "@/components/ResubscribeModal";

function Dashboard() {
  const router = useRouter();
  const { showToast } = useToast();
  const [user, setUserState] = useState<any>(null);
  const [depositModal, setDepositModal] = useState(false);
  const [outOfSpinsModal, setOutOfSpinsModal] = useState(false);
  const [resubscribeModal, setResubscribeModal] = useState(false);

  /**
   * True when a carrier subscriber's cycle has run out.
   *
   * endOfSubscription is the carrier's own expiry, so this is the moment the
   * player stops receiving coins -- and the moment they are most likely to
   * drift away without a way back in front of them.
   */
  const subscriptionLapsed = (u: any): boolean => {
    if (!u || !isVasSubscriber(u)) return false;
    if (!u.endOfSubscription) return true;
    const ends = new Date(u.endOfSubscription).getTime();
    return Number.isFinite(ends) && ends < Date.now();
  };

  // Out of coins: players who can buy more see the balance/deposit modal, the
  // rest see the out-of-spins modal instead of being bounced to the wallet.
  const handleNoCoins = () => {
    // A lapsed subscriber needs a renewal, not a wallet. Offering anything
    // else here is the difference between a player coming back and not.
    if (subscriptionLapsed(user)) setResubscribeModal(true);
    else if (canDeposit(user)) setDepositModal(true);
    else setOutOfSpinsModal(true);
  };

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.push("/auth/signin");
      return;
    }
    setUserState(u);

    // Surfaced on arrival rather than waiting for them to press Spin and be
    // refused: the lapse is the reason they have nothing to play with.
    if (subscriptionLapsed(u) && (u.coins ?? 0) <= 0) {
      setResubscribeModal(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const handleSpin = async () => {
    if (!user || user.coins <= 0) {
      handleNoCoins();
      return null;
    }
    try {
      const token = getAccessToken();
      const response = await axios.post(
        `${baseUrl}/system/spin`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { isWin, reels, amount, coinsLeft } = response.data;
      
      const updatedUser = { ...user, coins: coinsLeft };
      setUserState(updatedUser);
      setUser(updatedUser);

      if (isWin) {
        showToast(`You won ₦${amount.toLocaleString()}!`, "success");
      }

      return { isWin, reels, amount };
    } catch (err: any) {
      console.error("Failed to spin:", err);
      showToast(err.response?.data?.message || "Failed to process spin. Try again.", "error");
      return null;
    }
  };

  return (
    <div className="app-screen pb-[112px] md:pb-4">
      {/* Top Bar */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 24px",
          borderBottom: "1px solid var(--border)",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Image src="/images/favicon.png" alt="Super Awoof" width={32} height={32} style={{ borderRadius: 10, height: "auto" }} className="md:hidden" />
          <div>
            <p className="font-display" style={{ fontSize: 16, color: "white", lineHeight: 1 }}>
              Good game 🎰
            </p>
            <p style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
              {user?.fullname ?? "Player"}
            </p>
          </div>
        </div>

        {/* Coin Balance */}
        <button
          onClick={() =>
            canDeposit(user) || (user?.coins ?? 0) <= 0
              ? handleNoCoins()
              : router.push("/dashboard/wallet")
          }
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "var(--gold-dim)",
            border: "1px solid rgba(245,166,35,0.2)",
            borderRadius: 12,
            padding: "8px 14px",
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
        >
          <Image src="/images/AwoofCoin.png" alt="Coins" width={20} height={20} />
          <div style={{ textAlign: "left" }}>
            <p style={{ fontSize: 9, color: "var(--gold)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", lineHeight: 1 }}>
              Balance
            </p>
            <p style={{ fontSize: 16, color: "white", fontWeight: 800, lineHeight: 1.2 }}>
              {user?.coins ?? 0}
            </p>
          </div>
        </button>
      </header>

      {/* Slot Machine Stage */}
      {/* A flex row by default, which was fine while the machine was its only
          child. Adding the winners ticker beside it laid the two out side by
          side and crushed the game into a corner, so the direction is now
          stated rather than relied upon. */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px 20px",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", width: "100%", marginBottom: 14 }}>
          <WinnersTicker />
        </div>

        <SlotMachine
          coins={user?.coins ?? 0}
          onNoCoins={handleNoCoins}
          onSpin={handleSpin}
        />
      </div>

      {/* Stats Row */}
      <div
        className="hidden md:grid"
        style={{
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 10,
          padding: "0 20px",
          flexShrink: 0,
        }}
      >
        {[
          { label: "Jackpot",    value: "₦50k", accent: "var(--green)" },
          { label: "Players",   value: "1.2k",    accent: "var(--gold)" },
          { label: "Top Win",  value: "₦5k",   accent: "var(--green)" },
        ].map((s) => (
          <div key={s.label} className="stat-card" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "16px 12px" }}>
            <p style={{ fontSize: 9, color: "var(--muted)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>
              {s.label}
            </p>
            <p className="font-display" style={{ fontSize: 16, color: "white" }}>
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Deposit Modal */}
      <Modal
        visible={depositModal}
        onClose={() => setDepositModal(false)}
        title={(user?.coins ?? 0) > 0 ? "Your Balance" : "You're out of coins"}
        /* Where more coins come from depends on who the player is. A web
           player buys them with a card; an MTN subscriber gets them when the
           subscription renews, and cannot buy them. Sending either one down
           the other's path is a dead end, so the action follows canDeposit. */
        confirmText={
          (user?.coins ?? 0) > 0
            ? canDeposit(user)
              ? "Buy Coins"
              : "Wallet"
            : canDeposit(user)
              ? "Buy Coins"
              : "Renew subscription"
        }
        cancelText={(user?.coins ?? 0) > 0 && !canDeposit(user) ? "Close" : "Wallet"}
        onConfirm={() => {
          setDepositModal(false);
          if (canDeposit(user)) {
            router.push("/dashboard/deposit");
            return;
          }
          router.push((user?.coins ?? 0) <= 0 ? "/subscribe" : "/dashboard/wallet");
        }}
        onCancel={() => {
          setDepositModal(false);
          router.push("/dashboard/wallet");
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0 32px 0" }}>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: 13, color: "var(--muted)", fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 16 }}>
              Available Coins
            </p>
            <p className="font-display" style={{ fontSize: 64, color: "white", lineHeight: 1 }}>
              {user?.coins ?? 0}
            </p>
            {(user?.coins ?? 0) <= 0 ? (
              <p style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6, marginTop: 14, maxWidth: 260 }}>
                {canDeposit(user)
                  ? "Top up your coins with your card to keep playing."
                  : "Coins are credited each time your MTN subscription renews."}
              </p>
            ) : null}
          </div>
        </div>
      </Modal>

      <ResubscribeModal
        visible={resubscribeModal}
        onClose={() => setResubscribeModal(false)}
        phone={user?.phone}
        lapsed={subscriptionLapsed(user)}
      />

      {/* Out of Spins Modal (players who cannot buy coins) */}
      <OutOfSpinsModal
        visible={outOfSpinsModal}
        onClose={() => setOutOfSpinsModal(false)}
        onSecondary={() => {
          setOutOfSpinsModal(false);
          router.push("/dashboard/wallet");
        }}
      />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ToastProvider>
      <Dashboard />
    </ToastProvider>
  );
}
