import React, {useState} from "react";
import {Link, Navigate, useLocation} from "react-router-dom";
import {apiRequest} from "../api";

const getStrength = (password) => {
  if (!password) return 0;
  return [
    password.length >= 8,
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password) || /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
};

const ResetPassword = ({admin = false}) => {
  const location = useLocation();
  const accountType = admin ? "admin" : "customer";
  const flow = location.state;
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const strength = getStrength(password);
  const passwordMatches = password === confirmation;
  const canSubmit = password.length >= 8 && password.length <= 128 &&
    confirmation.length > 0 && passwordMatches;

  if (!flow?.email || flow.accountType !== accountType) {
    return <Navigate to={admin ? "/admin/forgot-password" : "/forgot-password"} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!passwordMatches) {
      setError("Your passwords do not match.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Your password must be between 8 and 128 characters.");
      return;
    }

    setBusy(true);
    try {
      const result = await apiRequest("/auth/reset-password", {
        method: "POST",
        body: {accountType, password},
      });
      setPassword("");
      setConfirmation("");
      setSuccess(result.message || "Your password has been updated. Sign in with your new password.");
    } catch (requestError) {
      setError(requestError.message || "We couldn't update your password. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page section-wrap recovery-page">
      <div className="auth-panel">
        <div className="eyebrow">{admin ? "ADMIN ACCOUNT" : "ACCOUNT SECURITY"}</div>
        <h1>Choose a new password.</h1>
        <p className="auth-intro">Create a password with at least 8 characters to secure your account.</p>
        {success ? (
          <>
            <p className="success-notice" role="status">{success}</p>
            <Link className="form-submit recovery-signin" to="/login">Continue to sign in <span aria-hidden="true">↗</span></Link>
          </>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label>
              New password
              <span className="password-field">
                <input
                  type={showPasswords ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
                <button type="button" className="password-visibility" onClick={() => setShowPasswords((visible) => !visible)}>
                  {showPasswords ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            <div className="password-strength" aria-live="polite">
              <div className="password-strength-bars" aria-hidden="true">
                {[1, 2, 3, 4].map((level) => <span className={strength >= level ? "active" : ""} key={level} />)}
              </div>
              <small>{password ? ["", "Needs work", "Fair", "Good", "Strong"][strength] : "Password strength"}</small>
            </div>
            <label>
              Confirm password
              <span className="password-field">
                <input
                  type={showPasswords ? "text" : "password"}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="new-password"
                  maxLength={128}
                  required
                />
                <button type="button" className="password-visibility" onClick={() => setShowPasswords((visible) => !visible)}>
                  {showPasswords ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            {confirmation && !passwordMatches && <p className="password-match-error" role="alert">Your passwords do not match.</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="form-submit" type="submit" disabled={busy || !canSubmit}>
              {busy ? "Updating password..." : "Reset password"} <span aria-hidden="true">↗</span>
            </button>
          </form>
        )}
      </div>
      <div className="auth-aside recovery-aside">
        <span className="auth-aside-symbol" aria-hidden="true">✳</span>
        <p>A stronger password keeps your account and orders yours alone.</p>
        <span>SHOPWORLD SECURITY</span>
      </div>
    </main>
  );
};

export default ResetPassword;
