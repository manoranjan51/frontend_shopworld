import React, {createContext, useCallback, useMemo, useState} from "react";
import {apiRequest} from "../api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem("userInfo");
    if (!storedUser) return null;
    try {
      return JSON.parse(storedUser);
    } catch {
      localStorage.removeItem("userInfo");
      return null;
    }
  });

  const saveUser = useCallback((userData) => {
    setUser(userData);
    localStorage.setItem("userInfo", JSON.stringify(userData));
    return userData;
  }, []);

  const login = useCallback(async (email, password) => {
    const userData = await apiRequest("/auth/login", {
      method: "POST",
      body: {email, password},
    });
    return saveUser(userData);
  }, [saveUser]);

  const register = useCallback(async (name, email, password) => {
    return apiRequest("/auth/register", {method: "POST", body: {name, email, password}});
  }, []);

  const verifyRegistrationOtp = useCallback(async (email, otp) => {
    const userData = await apiRequest("/auth/register/verify-otp", {
      method: "POST",
      body: {email, otp},
    });
    return saveUser(userData);
  }, [saveUser]);

  const resendRegistrationOtp = useCallback(async (email) => {
    return apiRequest("/auth/register/resend-otp", {
      method: "POST",
      body: {email},
    });
  }, []);

  const updateProfile = useCallback(async (name, email) => {
    const userData = await apiRequest("/auth/profile", {
      method:"PUT",
      token:user?.token,
      body:{name, email},
    });
    if (userData.otpRequired) {
      if (userData.name) saveUser({...user, name:userData.name});
    } else {
      saveUser(userData);
    }
    return userData;
  }, [saveUser, user]);

  const verifyProfileEmail = useCallback(async (otp) => {
    const userData = await apiRequest("/auth/profile/email/verify", {
      method:"POST",
      token:user?.token,
      body:{otp},
    });
    return saveUser(userData);
  }, [saveUser, user?.token]);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("userInfo");
  }, []);

  return (
    <AuthContext.Provider value={useMemo(() => ({
      user,
      login,
      register,
      verifyRegistrationOtp,
      resendRegistrationOtp,
      updateProfile,
      verifyProfileEmail,
      logout,
    }), [user, login, register, verifyRegistrationOtp, resendRegistrationOtp, updateProfile, verifyProfileEmail, logout])}>
      {children}
    </AuthContext.Provider>
  );
};
