import React from "react";
import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import SearchResults from "./SearchResults";
import {apiRequest, searchProducts} from "../api";

let mockInitialSearch = "";

jest.mock("../api", () => ({
  apiRequest: jest.fn(),
  searchProducts: jest.fn(),
}));
jest.mock("react-router-dom", () => {
  const ReactModule = jest.requireActual("react");
  return {
    Link: ({to, children, ...props}) => ReactModule.createElement("a", {href:to, ...props}, children),
    useSearchParams:() => {
      const [params, setParams] = ReactModule.useState(() => new URLSearchParams(mockInitialSearch));
      return [params, setParams];
    },
  };
}, {virtual:true});

const product = {
  _id:"product-1",
  name:"Green chair",
  categeory:"Home",
  price:1200,
  stock:5,
  imageUrl:"/chair.jpg",
  rating:4.5,
  numReviews:10,
};

beforeEach(() => {
  mockInitialSearch = "";
  apiRequest.mockResolvedValue(["Home", "Living"]);
  searchProducts.mockReset();
});

test("search results update from the API when filters and pagination change", async () => {
  searchProducts.mockResolvedValue({
    products:[product],
    pagination:{page:1, limit:12, total:25, totalPages:3},
  });
  mockInitialSearch = "q=green";
  render(<SearchResults />);

  expect(await screen.findByRole("link", {name:"Green chair"})).toHaveAttribute("href", "/products/product-1");
  expect(searchProducts).toHaveBeenCalledWith("q=green", expect.any(AbortSignal));

  fireEvent.change(screen.getByLabelText("Category"), {target:{value:"Home"}});
  await waitFor(() => expect(searchProducts).toHaveBeenLastCalledWith("q=green&category=Home", expect.any(AbortSignal)));

  fireEvent.change(screen.getByLabelText("Minimum"), {target:{value:"500"}});
  fireEvent.change(screen.getByLabelText("Maximum"), {target:{value:"2000"}});
  fireEvent.click(screen.getByRole("button", {name:/apply price/i}));
  await waitFor(() => expect(searchProducts).toHaveBeenLastCalledWith(
    "q=green&category=Home&minPrice=500&maxPrice=2000",
    expect.any(AbortSignal),
  ));

  fireEvent.click(screen.getByRole("button", {name:"Next"}));
  await waitFor(() => expect(searchProducts).toHaveBeenLastCalledWith(
    "q=green&category=Home&minPrice=500&maxPrice=2000&page=2",
    expect.any(AbortSignal),
  ));
});

test("search results show a useful empty state for unmatched products", async () => {
  searchProducts.mockResolvedValue({
    products:[],
    pagination:{page:1, limit:12, total:0, totalPages:0},
  });
  mockInitialSearch = "q=missing";
  render(<SearchResults />);

  expect(await screen.findByRole("heading", {name:"No products found"})).toBeInTheDocument();
  expect(screen.getByText(/couldn't find anything matching “missing”/i)).toBeInTheDocument();
});
