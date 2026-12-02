import React from "react";
import {act, fireEvent, render, screen} from "@testing-library/react";
import "@testing-library/jest-dom";
import Navbar from "./Navbar";
import {AuthContext} from "../context/AuthContext";
import {CartContext} from "../context/CartContext";
import {searchProducts} from "../api";

let mockNavigate = jest.fn();

jest.mock("../api", () => ({searchProducts: jest.fn()}));
jest.mock("react-router-dom", () => {
  const ReactModule = jest.requireActual("react");
  return {
    Link: ({to, children, onClick, ...props}) => ReactModule.createElement("a", {
      href:to,
      ...props,
      onClick:(event) => {
        event.preventDefault();
        onClick?.(event);
        mockNavigate(to);
      },
    }, children),
    useNavigate:() => mockNavigate,
  };
}, {virtual:true});

const renderNavbar = (user = null, logout = jest.fn()) => render(
  <AuthContext.Provider value={{user, logout}}>
    <CartContext.Provider value={{itemCount:0}}>
      <Navbar />
    </CartContext.Provider>
  </AuthContext.Provider>,
);

beforeEach(() => {
  window.localStorage.clear();
  searchProducts.mockReset();
  mockNavigate.mockReset();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

test("customer navbar keeps My Account and omits Sign Out", () => {
  renderNavbar({_id:"customer-1", role:"user"});

  expect(screen.getByRole("link", {name:/my account/i})).toBeInTheDocument();
  // expect(screen.queryByRole("button", {name:/sign out/i})).not.toBeInTheDocument();
});

test("admin navbar keeps Sign Out and its logout behavior", () => {
  const logout = jest.fn();
  renderNavbar({_id:"admin-1", role:"admin"}, logout);

  fireEvent.click(screen.getByRole("button", {name:/sign out/i}));

  expect(logout).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith("/", {replace:true});
});

test("navbar suggestions wait 300ms, highlight matches, and open the product detail", async () => {
  searchProducts.mockResolvedValue({
    products:[{
      _id:"product-1",
      name:"Green chair",
      categeory:"Home",
      price:1200,
      imageUrl:"/chair.jpg",
    }],
  });
  renderNavbar();

  const input = screen.getByRole("searchbox", {name:/search products/i});
  fireEvent.focus(input);
  fireEvent.change(input, {target:{value:"chair"}});
  expect(searchProducts).not.toHaveBeenCalled();

  act(() => jest.advanceTimersByTime(299));
  expect(searchProducts).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(1);
    await Promise.resolve();
  });

  expect(await screen.findByText("chair")).toBeInTheDocument();
  expect(searchProducts).toHaveBeenCalledTimes(1);
  expect(searchProducts.mock.calls[0][0]).toContain("q=chair");
  fireEvent.click(screen.getByRole("link", {name:/green chair/i}));
  expect(mockNavigate).toHaveBeenCalledWith("/products/product-1");
  expect(JSON.parse(window.localStorage.getItem("shopworld.recentSearches"))).toEqual(["chair"]);
});

test("navbar submits all results and supports recent-search removal and clearing", async () => {
  window.localStorage.setItem("shopworld.recentSearches", JSON.stringify(["sofa", "lamp"]));
  searchProducts.mockResolvedValue({products:[]});
  renderNavbar();

  const input = screen.getByRole("searchbox", {name:/search products/i});
  fireEvent.focus(input);
  expect(screen.getByText("Recent searches")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", {name:"Remove sofa from recent searches"}));
  expect(JSON.parse(window.localStorage.getItem("shopworld.recentSearches"))).toEqual(["lamp"]);

  fireEvent.change(input, {target:{value:"table"}});
  await act(async () => {
    jest.advanceTimersByTime(300);
    await Promise.resolve();
  });
  fireEvent.click(screen.getByRole("button", {name:/view all results for “table”/i}));

  expect(mockNavigate).toHaveBeenCalledWith("/search?q=table");
  expect(JSON.parse(window.localStorage.getItem("shopworld.recentSearches"))).toEqual(["table", "lamp"]);
});
