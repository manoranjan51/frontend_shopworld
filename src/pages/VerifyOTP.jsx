import React, {useEffect, useState} from "react";
import {Link, Navigate, useLocation, useNavigate} from "react-router-dom";
import {apiRequest} from "../api";

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
};

const VerifyOTP = ({admin = false}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const accountType = admin ? "admin" : "customer";
  const {email, accountType: flowAccountType, expiresAt, resendAt} = location.state || {};
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.ceil(((expiresAt || 0) - Date.now()) / 1000)));
  const [resendRemaining, setResendRemaining] = useState(() => Math.max(0, Math.ceil(((resendAt || 0) - Date.now()) / 1000)));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, Math.ceil(((expiresAt || 0) - Date.now()) / 1000)));
      setResendRemaining(Math.max(0, Math.ceil(((resendAt || 0) - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, resendAt]);

  if (!email || flowAccountType !== accountType) {
    return <Navigate to={admin ? "/admin/forgot-password" : "/forgot-password"} replace />;
  }

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest("/auth/verify-reset-otp", {
        method: "POST",
        body: {email, otp, accountType},
      });
      navigate(admin ? "/admin/reset-password" : "/reset-password", {
        state: {email, accountType},
      });
    } catch (requestError) {
      setError(requestError.message || "We couldn't verify the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest("/auth/resend-reset-otp", {
        method: "POST",
        body: {email, accountType},
      });
      const now = Date.now();
      navigate(location.pathname, {
        replace: true,
        state: {email, accountType, expiresAt: now + 5 * 60 * 1000, resendAt: now + 30 * 1000},
      });
      setOtp("");
      setNotice("If an account matches that email, a new code has been sent.");
    } catch (requestError) {
      setError(requestError.message || "We couldn't resend the code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page section-wrap recovery-page">
      <div className="auth-panel">
        <div className="eyebrow">{admin ? "ADMIN VERIFICATION" : "EMAIL VERIFICATION"}</div>
        <h1>Check your inbox.</h1>
        <p className="auth-intro">
          Enter the 6-digit code if you received one. It expires in <strong>{formatTime(remaining)}</strong>.
        </p>
        <p className="success-notice" role="status">
          If an account matches <strong className="recovery-email">{email}</strong>, a verification code has been sent. If it doesn’t arrive, check the address and try again shortly.
        </p>
        <form className="auth-form" onSubmit={handleVerify}>
          <label>
            Verification code
            <input
              className="otp-input"
              type="text"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
              required
            />
          </label>
          {notice && <p className="success-notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="form-submit" type="submit" disabled={busy || remaining === 0 || otp.length !== 6}>
            {busy ? "Verifying..." : "Verify OTP"} <span aria-hidden="true">↗</span>
          </button>
        </form>
        <div className="otp-actions recovery-actions">
          <button type="button" className="text-button" onClick={resendCode} disabled={busy || resendRemaining > 0}>
            {resendRemaining > 0 ? `Resend in ${formatTime(resendRemaining)}` : "Resend OTP"}
          </button>
          <Link className="text-button" to={admin ? "/admin/forgot-password" : "/forgot-password"}>Change email</Link>
        </div>
      </div>
      <div className="auth-aside recovery-aside">
        <span className="auth-aside-symbol" aria-hidden="true">✳</span>
        <p>For your security, your code can only be used once.</p>
        <span>THE SHOPWORLD WAY</span>
      </div>
    </main>
  );
};

export default VerifyOTP;
