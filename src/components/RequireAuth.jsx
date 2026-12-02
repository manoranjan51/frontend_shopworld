import React, {useContext} from "react";
import {Link, Navigate, useLocation} from "react-router-dom";
import {AuthContext} from "../context/AuthContext";

const RequireAuth = ({children, adminOnly = false}) => {
  const {user} = useContext(AuthContext);
  const location = useLocation();

  if (!user?.token) {
    return <Navigate to="/login" replace state={{from: location}} />;
  }
  if (adminOnly && user.role !== "admin") {
    return (
      <main className="section-wrap account-page">
        <div className="eyebrow">ADMIN ACCESS</div>
        <h1>Administrator access required.</h1>
        <p className="account-email">This account does not have admin permissions. Sign in with an administrator account or ask an existing administrator to grant access.</p>
        <Link to="/account" className="hero-cta">Back to your account <span aria-hidden="true">↗</span></Link>
      </main>
    );
  }
  return children;
};

export default RequireAuth;
