import React from "react";
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import SupportChatbot from "./SupportChatbot";
import {apiRequest} from "../api";
import {AuthContext} from "../context/AuthContext";

jest.mock("../api", () => ({apiRequest: jest.fn()}));

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: jest.fn(),
  });
});

beforeEach(() => {
  apiRequest.mockReset();
});

const renderChatbot = () => render(
  <AuthContext.Provider value={{user: {token: "customer-token"}}}>
    <SupportChatbot />
  </AuthContext.Provider>,
);

test("opens, closes, and sends a quick reply using the authenticated API", async () => {
  apiRequest.mockResolvedValueOnce({reply: "Your recent orders are available to check."});
  renderChatbot();

  fireEvent.click(screen.getByRole("button", {name: "Open ShopWorld support chat"}));
  expect(screen.getByRole("dialog", {name: "ShopWorld AI support"})).toHaveAttribute("aria-hidden", "false");
  fireEvent.click(screen.getByRole("button", {name: "Track My Order"}));

  expect(await screen.findByText("Your recent orders are available to check.")).toBeInTheDocument();
  expect(apiRequest).toHaveBeenCalledWith("/chatbot", expect.objectContaining({
    method: "POST",
    token: "customer-token",
    body: expect.objectContaining({
      messages: expect.arrayContaining([
        expect.objectContaining({role: "user", content: "Where is my order? Please show my recent orders."}),
      ]),
      context: {activeOrderReference: "", activeOrderId: ""},
    }),
  }));

  fireEvent.click(screen.getByRole("button", {name: "Close ShopWorld support chat"}));
  await waitFor(() => expect(document.getElementById("shopworld-support-chat")).toHaveAttribute("aria-hidden", "true"));
});

test("shows a friendly message when the chatbot API is unavailable", async () => {
  apiRequest.mockRejectedValueOnce(new Error("network failure"));
  renderChatbot();
  fireEvent.click(screen.getByRole("button", {name: "Open ShopWorld support chat"}));
  fireEvent.change(screen.getByRole("textbox", {name: "Message ShopWorld support"}), {
    target: {value: "Hello"},
  });
  fireEvent.click(screen.getByRole("button", {name: "Send message"}));

  expect(await screen.findByText(/can't reach support services right now/i)).toBeInTheDocument();
});

test("sends the backend-selected active order with the next message", async () => {
  apiRequest
    .mockResolvedValueOnce({
      reply: "Order #41A89560 is currently pending.",
      context: {activeOrderReference: "41A89560", activeOrderId: "507f1f77bcf86cd741a89560"},
    })
    .mockResolvedValueOnce({reply: "The payment was captured at checkout."});
  renderChatbot();

  fireEvent.click(screen.getByRole("button", {name: "Open ShopWorld support chat"}));
  fireEvent.change(screen.getByRole("textbox", {name: "Message ShopWorld support"}), {
    target: {value: "41A89560"},
  });
  fireEvent.click(screen.getByRole("button", {name: "Send message"}));
  expect(await screen.findByText("Order #41A89560 is currently pending.")).toBeInTheDocument();

  fireEvent.change(screen.getByRole("textbox", {name: "Message ShopWorld support"}), {
    target: {value: "Is my payment successful?"},
  });
  fireEvent.click(screen.getByRole("button", {name: "Send message"}));
  expect(await screen.findByText("The payment was captured at checkout.")).toBeInTheDocument();

  expect(apiRequest.mock.calls[1][1].body.context).toEqual({
    activeOrderReference: "41A89560",
    activeOrderId: "507f1f77bcf86cd741a89560",
  });
});
