import React, {useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {apiRequest} from "../api";

const ForgotPassword = ({admin = false}) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const accountType = admin ? "admin" : "customer";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: {email: normalizedEmail, accountType},
      });
      const now = Date.now();
      navigate(admin ? "/admin/verify-otp" : "/verify-otp", {
        state: {
          email: normalizedEmail,
          accountType,
          expiresAt: now + 5 * 60 * 1000,
          resendAt: now + 30 * 1000,
        },
      });
    } catch (requestError) {
      setError(requestError.message || "We couldn't start password recovery. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page section-wrap recovery-page">
      <div className="auth-panel">
        <div className="eyebrow">{admin ? "SHOPWORLD ADMIN" : "ACCOUNT SUPPORT"}</div>
        <h1>Forgot your password?</h1>
        <p className="auth-intro">
          Enter your account email and we’ll send a one-time verification code if it matches an account.
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Email address
            <input
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="form-submit" type="submit" disabled={busy}>
            {busy ? "Sending code..." : "Send OTP"} <span aria-hidden="true">↗</span>
          </button>
        </form>
        <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
      </div>
      <div className="auth-aside recovery-aside">
        <span className="auth-aside-symbol" aria-hidden="true">✳</span>
        <p>A secure, simple way back to your ShopWorld account.</p>
        <span>YOUR ACCOUNT, PROTECTED</span>
      </div>
    </main>
  );
};

export default ForgotPassword;
