import React, {useContext, useEffect, useState} from "react";
import {Link, Navigate, useLocation, useNavigate} from "react-router-dom";
import {AuthContext} from "../context/AuthContext";

const AuthPage = ({register = false}) => {
  const {
    user,
    login,
    register: createAccount,
    verifyRegistrationOtp,
    resendRegistrationOtp,
  } = useContext(AuthContext);
  const [form, setForm] = useState({name: "", email: "", password: ""});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [notice, setNotice] = useState("");
  const [resendRemaining, setResendRemaining] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!otpStep || resendRemaining <= 0) return undefined;
    const timer = window.setTimeout(
      () => setResendRemaining((remaining) => Math.max(remaining - 1, 0)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [otpStep, resendRemaining]);

  if (user?.token) return <Navigate to={user.role === "admin" ? "/admin" : "/account"} replace />;

  const handleChange = (event) => {
    setForm((current) => ({...current, [event.target.name]: event.target.value}));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (register) {
        if (otpStep) {
          await verifyRegistrationOtp(form.email.trim(), otp);
        } else {
          const result = await createAccount(form.name.trim(), form.email.trim(), form.password);
          if (result.otpRequired) {
            setOtpStep(true);
            setResendRemaining(30);
            setNotice(result.message || "A verification code has been sent to your email.");
            return;
          }
        }
      } else {
        await login(form.email.trim(), form.password);
      }
      const returnLocation = location.state?.from;
      const destination = returnLocation
        ? {pathname:returnLocation.pathname, search:returnLocation.search, hash:returnLocation.hash}
        : (register ? "/account" : "/shop");
      navigate(destination, {replace:true, state:returnLocation?.state});
    } catch (requestError) {
      setError(requestError.message || "We couldn't complete your request. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await resendRegistrationOtp(form.email.trim());
      setNotice(result.message || "A new verification code has been sent.");
      setOtp("");
      setResendRemaining(30);
    } catch (requestError) {
      setError(requestError.message || "We couldn't resend the verification code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-scene">
      <div className="auth-backdrop" aria-hidden="true">
        <svg className="auth-decor auth-decor-top-left" viewBox="0 0 360 320" fill="none">
          <path
            d="M0 0H286C242 78 176 116 112 168C58 212 22 260 0 302V0Z"
            fill="#E7EFE0"
            fillOpacity="0.62"
          />
          <path
            d="M-8 148C68 122 146 78 218 -10"
            stroke="#245C45"
            strokeOpacity="0.09"
            strokeWidth="1.2"
          />
          <path
            d="M12 226C72 178 118 112 148 22"
            stroke="#245C45"
            strokeOpacity="0.16"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M66 176C42 136 52 92 94 74C108 116 96 158 66 176Z"
            fill="#245C45"
            fillOpacity="0.11"
          />
          <path
            d="M68 172C76 138 84 106 92 78"
            stroke="#245C45"
            strokeOpacity="0.16"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
          <path
            d="M104 128C144 126 176 98 176 62C136 62 106 88 104 128Z"
            fill="#6E946C"
            fillOpacity="0.16"
          />
          <path
            d="M108 124C132 104 152 84 172 66"
            stroke="#245C45"
            strokeOpacity="0.14"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <path
            d="M128 74C102 46 106 10 138 -4C158 22 152 56 128 74Z"
            fill="#D6EF9C"
            fillOpacity="0.34"
          />
          <path
            d="M36 208C12 186 2 152 20 124C44 146 50 182 36 208Z"
            fill="#97B678"
            fillOpacity="0.18"
          />
        </svg>
        <svg className="auth-decor auth-decor-bottom-right" viewBox="0 0 380 340" fill="none">
          <path
            d="M380 340H74C128 268 196 232 262 178C316 134 354 84 380 28V340Z"
            fill="#E5EEDC"
            fillOpacity="0.65"
          />
          <path
            d="M388 184C304 212 220 264 152 350"
            stroke="#245C45"
            strokeOpacity="0.09"
            strokeWidth="1.2"
          />
          <path
            d="M362 94C306 154 256 226 226 322"
            stroke="#245C45"
            strokeOpacity="0.17"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M294 176C254 172 222 198 220 236C260 238 292 214 294 176Z"
            fill="#245C45"
            fillOpacity="0.11"
          />
          <path
            d="M290 180C266 200 244 218 224 232"
            stroke="#245C45"
            strokeOpacity="0.16"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
          <path
            d="M322 140C350 168 350 212 318 236C296 206 298 164 322 140Z"
            fill="#6E946C"
            fillOpacity="0.15"
          />
          <path
            d="M320 146C316 178 314 206 318 230"
            stroke="#245C45"
            strokeOpacity="0.14"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <path
            d="M266 232C296 254 302 294 274 320C250 294 248 258 266 232Z"
            fill="#D6EF9C"
            fillOpacity="0.34"
          />
          <path
            d="M342 114C316 98 308 66 328 42C354 58 358 92 342 114Z"
            fill="#97B678"
            fillOpacity="0.2"
          />
        </svg>
      </div>
      <div className="auth-page section-wrap">
        <div className="auth-panel">
          <div className="eyebrow">{register ? "YOUR NEXT FAVORITE THING" : "GOOD TO SEE YOU"}</div>
          <h1>{register ? "Make yourself at home." : "Welcome back."}</h1>
          <p className="auth-intro">
            {register
              ? "Create an account to keep your ShopWorld orders together."
              : "Sign in to check out and keep an eye on your orders."}
          </p>
          <form className="auth-form" onSubmit={handleSubmit}>
            {register && !otpStep && (
              <label>
                Your name
                <input name="name" value={form.name} onChange={handleChange} autoComplete="name" required maxLength={80} />
              </label>
            )}
            {!otpStep && (
              <>
                <label>
                  Email address
                  <input name="email" type="email" value={form.email} onChange={handleChange} autoComplete="email" required />
                </label>
                <label>
                  Password
                  <input name="password" type="password" value={form.password} onChange={handleChange} autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 6 : undefined} />
                </label>
                {!register && (
                  <div className="login-recovery-links">
                    <Link to="/forgot-password">Forgot Password?</Link>
                    <Link to="/admin/forgot-password">Admin password recovery</Link>
                  </div>
                )}
              </>
            )}
            {otpStep && (
              <>
                <p className="otp-sent-to">We sent a 6-digit verification code to <strong>{form.email}</strong>.</p>
                <label>
                  Email verification code
                  <input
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
              </>
            )}
            {notice && <p className="success-notice" role="status">{notice}</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button
              className="form-submit"
              type="submit"
              disabled={busy || (register && otpStep && otp.length !== 6)}
            >
              {busy
                ? "One moment..."
                : register
                  ? otpStep ? "Verify email" : "Register"
                  : "Log in"} <span aria-hidden="true">↗</span>
            </button>
          </form>
          {register && otpStep ? (
            <div className="otp-actions">
              <button
                type="button"
                className="text-button"
                onClick={resendCode}
                disabled={busy || resendRemaining > 0}
              >
                {resendRemaining > 0 ? `Resend code in ${resendRemaining}s` : "Resend code"}
              </button>
            </div>
          ) : !otpStep ? (
            <p className="auth-switch">
              {register ? "Already have an account?" : "New to ShopWorld?"}{" "}
              <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link>
            </p>
          ) : null}
        </div>
        <div className="auth-aside">
          <span className="auth-aside-symbol" aria-hidden="true">✳</span>
          <p>“A little something to make the everyday feel like yours.”</p>
          <span>THE SHOPWORLD WAY</span>
        </div>
      </div>
    </main>
  );
};

export default AuthPage;
