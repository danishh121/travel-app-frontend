"use client";
import React, { useState } from "react";
import Image from "next/image";
import toast, { Toaster } from "react-hot-toast";
import { useRouter } from "next/navigation"; // Add this import

const LoginPage = () => {
  const router = useRouter(); // Add this line
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("http://localhost:8080/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", accept: "*/*" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(data.message || "OTP sent successfully");
        setStep("otp");
      } else {
        setError(data.message || "Failed to send OTP");
        toast.error(data.message || "Failed to send OTP");
      }
    } catch (err) {
      setError("Network error");
      toast.error("Network error");
    }
    setLoading(false);
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("http://localhost:8080/auth/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({ phone, otp }),
      });
      const data = await res.json();
      if (res.ok && data.token) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("userId", data.user.id);
        setMessage("Login successful!");
        toast.success("Login successful!");
        router.push("/feed"); // Redirect to feed page
      } else {
        setError(data.message || "Invalid OTP");
        toast.error(data.message || "Invalid OTP");
      }
    } catch (err) {
      setError("Network error");
      toast.error("Network error");
    }
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100">
      <Toaster position="top-center" />
      <div className="bg-white rounded-2xl shadow-xl px-8 py-10 w-full max-w-sm flex flex-col items-center">
        <div className="mb-6">
          <Image src="/globe.svg" alt="Logo" width={56} height={56} />
        </div>
        <h1 className="text-3xl font-extrabold mb-2 text-blue-700">Sign in</h1>
        <p className="text-gray-500 mb-6 text-center text-sm">
          Welcome to Travel App! Sign in with your phone number to continue.
        </p>
        {step === "phone" ? (
          <form onSubmit={requestOtp} className="w-full">
            <label className="block mb-2 text-sm font-medium text-gray-700">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="border border-gray-300 rounded-lg p-2 w-full mb-4 focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="Enter phone"
              required
            />
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg w-full font-semibold transition"
              disabled={loading}
            >
              {loading ? "Sending OTP..." : "Request OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="w-full">
            <label className="block mb-2 text-sm font-medium text-gray-700">Enter OTP</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="border border-gray-300 rounded-lg p-2 w-full mb-4 focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="Enter OTP"
              required
            />
            <button
              type="submit"
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg w-full font-semibold transition"
              disabled={loading}
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>
          </form>
        )}
        {message && <div className="text-green-600 mt-4 text-center">{message}</div>}
        {error && <div className="text-red-600 mt-4 text-center">{error}</div>}
      </div>
    </div>
  );
};

export default LoginPage;