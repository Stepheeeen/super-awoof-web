"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import axios from "axios";
import { PasswordInput } from "@/components/Input";
import { Button } from "@/components/Button";
import { ToastProvider, useToast } from "@/context/ToastContext";
import { baseUrl } from "@/lib/constants";
import { passwordProblem } from "@/lib/password";
import { apiErrorMessage } from "@/lib/apiError";

const UPDATE_URL = `${baseUrl}/account/update/password`;

function UpdatePasswordForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isResetFlow, setIsResetFlow] = useState(false);

  useEffect(() => {
    const otp = localStorage.getItem("passwordResetOtp");
    if (otp) {
      setOldPassword(otp);
      setIsResetFlow(true);
    }
  }, []);

  const handleUpdate = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      showToast("Please fill in all fields.", "error");
      return;
    }
    // The API applies the same rule here as at signup, so checking it first
    // means the reason is shown against the field instead of coming back as
    // "Validation failed" after the round trip.
    const pwProblem = passwordProblem(newPassword);
    if (pwProblem) {
      showToast(pwProblem, "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("New passwords do not match.", "error");
      return;
    }
    try {
      setLoading(true);
      const email = localStorage.getItem("passwordEmailReset");
      const response = await axios.put(UPDATE_URL, {
        email,
        old_password: oldPassword,
        new_password: newPassword,
      });
      if (response.status === 200) {
        localStorage.removeItem("passwordResetOtp");
        localStorage.removeItem("passwordEmailReset");
        showToast("Password updated successfully!", "success");
        setTimeout(() => router.push("/auth/signin"), 1200);
      }
    } catch (error: any) {
      showToast(apiErrorMessage(error, "An error occurred. Please try again."), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen" style={{ flexDirection: "column" }}>
      <div className="flex justify-center mb-8 mt-4">
        <Image src="/images/favicon.png" alt="Super Awoof" width={48} height={48} style={{ height: "auto" }} />
      </div>

      <div className="mb-8">
        <h1 className="text-white font-bold text-[27px]">Update Password</h1>
        <p className="text-white/70 text-base mt-2 leading-relaxed">
          Please enter your old password and your new password.
        </p>
      </div>

      <div className="flex flex-col gap-5">
        {!isResetFlow && (
          <PasswordInput
            label="Old Password"
            placeholder="Old Password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
          />
        )}
        <PasswordInput
          label="New Password"
          placeholder="New Password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <PasswordInput
          label="Confirm New Password"
          placeholder="Confirm New Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </div>

      <div className="mt-10">
        <Button text="Update Password" onClick={handleUpdate} isLoading={loading} />
      </div>
    </div>
  );
}

export default function UpdatePasswordPage() {
  return (
    <ToastProvider>
      <UpdatePasswordForm />
    </ToastProvider>
  );
}
