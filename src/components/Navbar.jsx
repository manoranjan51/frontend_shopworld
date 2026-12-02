import React, {useContext, useEffect, useRef, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {AuthContext} from "../context/AuthContext";
import {CartContext} from "../context/CartContext";
import {searchProducts} from "../api";
import '../styles/navbar.css';

const RECENT_SEARCHES_KEY = "shopworld.recentSearches";

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const highlightMatch = (text, query) => {
  const escapedQuery = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escapedQuery) return text;
  return String(text).split(new RegExp(`(${escapedQuery})`, "ig")).map((part, index) => (
    part.toLowerCase() === query.trim().toLowerCase()
      ? <mark key={`${part}-${index}`}>{part}</mark>
      : part
  ));
};

const Navbar = () => {
  const {user, logout} = useContext(AuthContext);
  const {itemCount} = useContext(CartContext);
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [recentSearches, setRecentSearches] = useState([]);

  useEffect(() => {
    try {
      const savedSearches = JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY) || "[]");
      if (Array.isArray(savedSearches)) {
        setRecentSearches(savedSearches.filter((item) => typeof item === "string").slice(0, 5));
      }
    } catch (error) {
      setRecentSearches([]);
    }
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!searchRef.current?.contains(event.target)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const query = searchTerm.trim();
    if (!searchOpen || !query) {
      setSuggestions([]);
      setSearchLoading(false);
      setSearchError("");
      return undefined;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      const params = new URLSearchParams({q:query, limit:"5", sort:"popularity"});
      setSearchLoading(true);
      setSearchError("");
      try {
        const result = await searchProducts(params.toString(), controller.signal);
        setSuggestions(Array.isArray(result.products) ? result.products : []);
      } catch (error) {
        if (error.name !== "AbortError") {
          setSuggestions([]);
          setSearchError(error.message || "Suggestions are temporarily unavailable.");
        }
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [searchOpen, searchTerm]);

  const rememberSearch = (value) => {
    const term = value.trim().slice(0, 100);
    if (!term) return;
    const updatedSearches = [term, ...recentSearches.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, 5);
    setRecentSearches(updatedSearches);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updatedSearches));
    } catch (error) {
      setSearchError("Search history could not be saved in this browser.");
    }
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (error) {
      setSearchError("Search history could not be cleared in this browser.");
    }
  };

  const removeRecentSearch = (removedTerm) => {
    const updatedSearches = recentSearches.filter((term) => term !== removedTerm);
    setRecentSearches(updatedSearches);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updatedSearches));
    } catch (error) {
      setSearchError("Search history could not be updated in this browser.");
    }
  };

  const submitSearch = (event, value = searchTerm) => {
    event?.preventDefault();
    const query = value.trim();
    if (!query) return;
    rememberSearch(query);
    setSearchTerm(query);
    setSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  const handleSignOut = () => {
    logout();
    navigate("/", {replace:true});
  };

  return (
    <>
      <div className="announcement-bar">
        Thoughtful finds for everyday living <span aria-hidden="true">✦</span> Made for the way you live
      </div>
      <header className="site-header">
        <nav className="navbar section-wrap" aria-label="Main navigation">
          <Link to="/" className="navbar-brand" aria-label="ShopWorld home">
            <span className="brand-mark" aria-hidden="true">s</span>
            <span>shop<span className="brand-world">world</span></span>
          </Link>
          <div className="navbar-links">
            <Link to="/shop" className="nav-shop-link">Shop all</Link>
            <Link to="/#our-promise" className="nav-promise-link">Our promise</Link>
            {user?.role === "admin" && <Link to="/admin">Dashboard</Link>}
            {user && <Link to="/orders">Orders</Link>}
          </div>
          <div className="navbar-search-wrap" ref={searchRef}>
            <form className={`navbar-search${searchOpen ? " is-open" : ""}`} role="search" onSubmit={submitSearch}>
              <button type="submit" className="navbar-search-submit" aria-label="Search products">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
              </button>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearchOpen(false);
                }}
                placeholder="Search products..."
                aria-label="Search products"
                aria-controls="navbar-search-results"
                aria-autocomplete="list"
              />
              {searchTerm && (
                <button
                  type="button"
                  className="navbar-search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchTerm("");
                    setSearchOpen(true);
                  }}
                >
                  ×
                </button>
              )}
            </form>
            {searchOpen && (
              <div className="navbar-search-dropdown" id="navbar-search-results">
                {searchTerm.trim() ? (
                  <>
                    {searchLoading && <p className="navbar-search-message" role="status">Finding matching products...</p>}
                    {searchError && <p className="navbar-search-message navbar-search-error" role="alert">{searchError}</p>}
                    {!searchLoading && !searchError && suggestions.length === 0 && (
                      <p className="navbar-search-message">No products match “{searchTerm.trim()}”.</p>
                    )}
                    {suggestions.map((product) => (
                      <Link
                        to={`/products/${product._id}`}
                        className="navbar-search-suggestion"
                        key={product._id}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          rememberSearch(searchTerm);
                          setSearchOpen(false);
                        }}
                      >
                        {product.imageUrl
                          ? <img src={product.imageUrl} alt="" />
                          : <span className="navbar-search-image-placeholder" aria-hidden="true">S</span>}
                        <span className="navbar-search-product-copy">
                          <strong>{highlightMatch(product.name, searchTerm)}</strong>
                          <small>{product.categeory}</small>
                        </span>
                        <span className="navbar-search-price">{formatPrice(product.price)}</span>
                      </Link>
                    ))}
                    <button type="button" className="navbar-search-view-all" onMouseDown={(event) => event.preventDefault()} onClick={(event) => submitSearch(event)}>
                      View all results for “{searchTerm.trim()}” <span aria-hidden="true">↗</span>
                    </button>
                  </>
                ) : (
                  recentSearches.length > 0 && (
                    <div className="navbar-recent-searches">
                      <div className="navbar-recent-heading">
                        <strong>Recent searches</strong>
                        <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={clearRecentSearches}>Clear history</button>
                      </div>
                      {recentSearches.map((term) => (
                        <div className="navbar-recent-item" key={term}>
                          <button
                            type="button"
                            className="navbar-recent-term"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) => submitSearch(event, term)}
                          >
                            <span aria-hidden="true">↺</span>{term}
                          </button>
                          <button
                            type="button"
                            className="navbar-recent-remove"
                            aria-label={`Remove ${term} from recent searches`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => removeRecentSearch(term)}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
          <div className="nav-actions">
            <Link to="/cart" className="nav-cart" aria-label={`Shopping bag, ${itemCount} items`}>
              Bag <span>{itemCount}</span>
            </Link>
            <Link to={user ? "/account" : "/login"} className="nav-action">
              {user ? "My account" : "Sign in"} <span aria-hidden="true">↗</span>
            </Link>
            {user?.role === "admin" && (
              <button type="button" className="nav-sign-out" onClick={handleSignOut} aria-label="Sign out">
                Sign out
              </button>
            )}
          </div>
        </nav>
      </header>
    </>
  );
};

export default Navbar;