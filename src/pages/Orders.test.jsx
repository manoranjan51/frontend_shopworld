import React from "react";
import {fireEvent, render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";
import Orders from "./Orders";
import {apiRequest} from "../api";
import {AuthContext} from "../context/AuthContext";

jest.mock("../api", () => ({apiRequest: jest.fn()}));
jest.mock("react-router-dom", () => ({
  Link: ({to, children, ...props}) => jest.requireActual("react").createElement("a", {href: to, ...props}, children),
  useLocation: () => ({state: null}),
}), {virtual: true});

const orderId = "507f1f77bcf86cd7aabbccdd";

test("customer can load owner-scoped tracking details and see a dated tracking timeline", async () => {
  apiRequest
    .mockResolvedValueOnce([{
      _id: orderId,
      status: "shipped",
      totalAmount: 1250,
      createdAt: "2026-01-01T00:00:00.000Z",
      items: [{productId: {_id: "507f1f77bcf86cd799439022", name: "ShopWorld laptop"}, qty: 1, price: 1250}],
      address: {fullname: "Customer", street: "1 Main Street", city: "Pune", postalcode: "411001", country: "India"},
    }])
    .mockResolvedValueOnce({
      orderId,
      orderReference: "#AABBCCDD",
      status: "shipped",
      paymentMethod: "razorpay",
      paymentStatus: "confirmed",
      paymentVerifiedAt: "2026-01-02T03:04:05.000Z",
      courierName: "ShopWorld Courier",
      trackingNumber: "SW-12345",
      estimatedDeliveryDate: "2026-01-10T00:00:00.000Z",
      statusHistory: [
        {status: "pending", message: "Order placed", updatedAt: "2026-01-01T00:00:00.000Z"},
        {status: "shipped", message: "Your order is on its way.", updatedAt: "2026-01-05T00:00:00.000Z"},
      ],
      items: [{name: "ShopWorld laptop", quantity: 1}],
    });

  render(
    <AuthContext.Provider value={{user: {token: "customer-token"}}}>
      <Orders />
    </AuthContext.Provider>,
  );

  fireEvent.click(await screen.findByRole("button", {name: /track this order/i}));

  expect(await screen.findByText("ShopWorld Courier")).toBeInTheDocument();
  expect(screen.getByText("SW-12345")).toBeInTheDocument();
  expect(screen.getByText("Payment confirmed")).toBeInTheDocument();
  expect(screen.getAllByText("Your order is on its way.")).toHaveLength(2);
  expect(screen.getByText("ShopWorld laptop · Qty 1")).toBeInTheDocument();
  expect(apiRequest).toHaveBeenLastCalledWith(`/orders/${orderId}/tracking`, {token: "customer-token"});
});
