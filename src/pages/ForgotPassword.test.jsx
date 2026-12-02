import React from "react";
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import ForgotPassword from "./ForgotPassword";
import {apiRequest} from "../api";

let mockNavigate = jest.fn();

jest.mock("../api", () => ({
  apiRequest: jest.fn(),
}));
jest.mock("react-router-dom", () => {
  const ReactModule = jest.requireActual("react");
  return {
    Link: ({to, children, ...props}) => ReactModule.createElement("a", {href: to, ...props}, children),
    useNavigate: () => mockNavigate,
  };
}, {virtual: true});

test.each([
  [false, "/verify-otp", "customer"],
  [true, "/admin/verify-otp", "admin"],
])("starts the correctly scoped recovery flow for admin=%s", async (admin, nextPath, accountType) => {
  apiRequest.mockResolvedValue({message: "If an account matches that email, a verification code has been sent."});
  mockNavigate.mockClear();
  render(<ForgotPassword admin={admin} />);

  fireEvent.change(screen.getByLabelText("Email address"), {target: {value: "member@example.com"}});
  fireEvent.click(screen.getByRole("button", {name: /send otp/i}));

  await waitFor(() => {
    expect(apiRequest).toHaveBeenCalledWith("/auth/forgot-password", {
      method: "POST",
      body: {email: "member@example.com", accountType},
    });
  });
  expect(mockNavigate).toHaveBeenCalledWith(nextPath, expect.objectContaining({
    state: expect.objectContaining({accountType, email: "member@example.com"}),
  }));
});
