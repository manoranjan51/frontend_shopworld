import React, {useEffect, useMemo, useState} from "react";
import {Link, useSearchParams} from "react-router-dom";
import {apiRequest, searchProducts} from "../api";
import ProductCard from "../components/ProductCard";

const PAGE_SIZE = 12;

const SearchResults = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const query = searchParams.get("q") || "";
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({page:1, limit:PAGE_SIZE, total:0, totalPages:0});
  const [categories, setCategories] = useState([]);
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/product/categories", {signal:controller.signal})
      .then((result) => {
        if (!Array.isArray(result)) throw new Error("The category service returned an unexpected response.");
        setCategories(result);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setCategoryError(requestError.message || "Categories could not be loaded.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    searchProducts(queryString, controller.signal)
      .then((result) => {
        if (!result || !Array.isArray(result.products) || !result.pagination) {
          throw new Error("The search service returned an unexpected response.");
        }
        setProducts(result.products);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setProducts([]);
          setError(requestError.message || "We couldn't load these search results.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [queryString]);

  useEffect(() => {
    setMinPrice(searchParams.get("minPrice") || "");
    setMaxPrice(searchParams.get("maxPrice") || "");
  }, [queryString, searchParams]);

  const page = useMemo(() => {
    const value = Number(searchParams.get("page") || 1);
    return Number.isInteger(value) && value > 0 ? value : 1;
  }, [searchParams]);
  const sort = searchParams.get("sort") || "newest";
  const category = searchParams.get("category") || "";
  const inStock = searchParams.get("inStock") === "true";
  const invalidPriceRange = minPrice !== "" && maxPrice !== ""
    && (!Number.isFinite(Number(minPrice)) || !Number.isFinite(Number(maxPrice)) || Number(minPrice) > Number(maxPrice));

  const updateParams = (updates, resetPage = true) => {
    const nextParams = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === "" || value === null || value === undefined || value === false) nextParams.delete(key);
      else nextParams.set(key, String(value));
    });
    if (resetPage) nextParams.delete("page");
    setSearchParams(nextParams);
  };

  const applyPriceFilter = (event) => {
    event.preventDefault();
    if (invalidPriceRange) return;
    updateParams({minPrice, maxPrice});
  };

  const clearFilters = () => {
    updateParams({category:"", minPrice:"", maxPrice:"", inStock:"", sort:"", page:""});
    setMinPrice("");
    setMaxPrice("");
  };

  const filtersActive = Boolean(category || minPrice || maxPrice || inStock || (sort && sort !== "newest"));

  return (
    <main className="search-results-page section-wrap">
      <div className="search-results-heading">
        <div>
          <div className="eyebrow">{query ? "YOUR SEARCH" : "THE FULL COLLECTION"}</div>
          <h1>{query ? <>Results for <em>“{query}”</em></> : "Explore products"}</h1>
          {!loading && !error && <p>{pagination.total} {pagination.total === 1 ? "product" : "products"} found</p>}
        </div>
        <Link to="/shop" className="search-back-link">Browse the collection <span aria-hidden="true">↗</span></Link>
      </div>

      <div className="search-results-layout">
        <aside className="search-filters" aria-label="Search filters">
          <div className="search-filter-heading">
            <div><span className="eyebrow">REFINE YOUR FIND</span><h2>Filters</h2></div>
            {filtersActive && <button type="button" onClick={clearFilters}>Clear filters</button>}
          </div>
          <label className="search-filter-control">
            <span>Category</span>
            <select value={category} onChange={(event) => updateParams({category:event.target.value})}>
              <option value="">All categories</option>
              {categories.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </label>
          {categoryError && <p className="search-category-error" role="status">{categoryError}</p>}

          <form className="search-price-filter" onSubmit={applyPriceFilter}>
            <h3>Price range</h3>
            <div className="search-price-inputs">
              <label>
                <span>Minimum</span>
                <input type="number" min="0" step="0.01" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="₹0" />
              </label>
              <label>
                <span>Maximum</span>
                <input type="number" min="0" step="0.01" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="No limit" />
              </label>
            </div>
            {invalidPriceRange && <p className="search-filter-error" role="alert">Enter a valid range with minimum at or below maximum.</p>}
            <button type="submit" className="search-apply-button" disabled={invalidPriceRange}>Apply price</button>
          </form>

          <label className="search-filter-stock">
            <input type="checkbox" checked={inStock} onChange={(event) => updateParams({inStock:event.target.checked ? "true" : ""})} />
            <span>Available in stock</span>
          </label>
        </aside>

        <section className="search-results-content" aria-label="Search results">
          <div className="search-results-toolbar">
            <p>{loading ? "Searching the collection..." : error ? "" : `Showing ${products.length ? (page - 1) * pagination.limit + 1 : 0}–${Math.min(page * pagination.limit, pagination.total)} of ${pagination.total}`}</p>
            <label>
              <span>Sort by</span>
              <select value={sort} onChange={(event) => updateParams({sort:event.target.value})}>
                <option value="newest">Newest</option>
                <option value="popularity">Popularity</option>
                <option value="priceLowToHigh">Price: low to high</option>
                <option value="priceHighToLow">Price: high to low</option>
              </select>
            </label>
          </div>

          {error ? (
            <div className="search-results-empty search-results-error" role="alert">
              <span aria-hidden="true">!</span>
              <h2>Search is temporarily unavailable</h2>
              <p>{error}</p>
            </div>
          ) : loading ? (
            <div className="product-grid search-results-grid" aria-label="Loading search results">
              {Array.from({length:8}, (_, index) => <div className="product-skeleton" key={index} />)}
            </div>
          ) : products.length ? (
            <>
              <div className="product-grid search-results-grid">
                {products.map((product) => <ProductCard key={product._id} product={product} />)}
              </div>
              {pagination.totalPages > 1 && (
                <nav className="product-pagination search-pagination" aria-label="Search result pages">
                  <button type="button" disabled={page <= 1} onClick={() => updateParams({page:String(page - 1)}, false)}>Previous</button>
                  <span>Page {page} of {pagination.totalPages}</span>
                  <button type="button" disabled={page >= pagination.totalPages} onClick={() => updateParams({page:String(page + 1)}, false)}>Next</button>
                </nav>
              )}
            </>
          ) : (
            <div className="search-results-empty">
              <span className="search-empty-icon" aria-hidden="true">⌕</span>
              <h2>No products found</h2>
              <p>{query ? `We couldn't find anything matching “${query}”. Try a different keyword or clear your filters.` : "Try adjusting your filters to find something you love."}</p>
              {filtersActive && <button type="button" className="search-apply-button" onClick={clearFilters}>Clear filters</button>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default SearchResults;
