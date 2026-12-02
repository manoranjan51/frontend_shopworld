import React, {useEffect, useMemo, useState} from "react";
import {Link, useLocation, useNavigate} from "react-router-dom";
import {getProducts} from "../api";
import ProductCard from "../components/ProductCard";

const heroImages = [
  {
    src: "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1200&q=85",
    alt: "A calm, sunlit living space with carefully chosen home pieces",
  },
  {
    src: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85",
    alt: "A warm, thoughtfully styled living room",
  },
  {
    src: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85",
    alt: "A welcoming home interior with natural textures",
  },
];

const testimonials = [
  {
    name: "Maya R.",
    detail: "A thoughtful little upgrade",
    review: "Everything feels considered, from the quality to the details. It’s already found its place in my everyday routine.",
  },
  {
    name: "Daniel K.",
    detail: "Just what I was looking for",
    review: "Lovely to use and even better in person. Shopping here made it easy to find something that feels like me.",
  },
  {
    name: "Aisha P.",
    detail: "A new everyday favorite",
    review: "The kind of find that makes an ordinary day feel a bit more special. I’m so glad I came across ShopWorld.",
  },
  {
    name: "Leo M.",
    detail: "Simple, useful, and lovely",
    review: "A refreshingly easy experience, and the piece I picked out has quickly become one of my favorites at home.",
  },
  {
    name: "Sofia T.",
    detail: "A little joy, delivered",
    review: "It’s clear these pieces are chosen with care. I found exactly the finishing touch my space was missing.",
  },
];

const PRODUCTS_PER_PAGE = 8;

const formatPrice = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

const getProductTimestamp = (product) => {
  const createdAt = product.createAt || product.createdAt;
  if (createdAt === undefined || createdAt === null) return 0;

  const numericTimestamp = Number(createdAt);
  if (Number.isFinite(numericTimestamp) && numericTimestamp > 0) return numericTimestamp;

  const parsedTimestamp = Date.parse(createdAt);
  return Number.isNaN(parsedTimestamp) ? 0 : parsedTimestamp;
};

const Home = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isShopPage = location.pathname === "/shop";
  const [products, setProducts] = useState([]);
  const [heroImageIndex, setHeroImageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("top-rated");
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const interval = window.setInterval(() => {
      setHeroImageIndex((current) => (current + 1) % heroImages.length);
    }, 3000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");

    getProducts(controller.signal)
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("The product service returned an unexpected response.");
        }
        setProducts(data);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message || "We couldn't load the collection. Please try again.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [retryKey]);

  const categories = useMemo(() => (
    ["All", ...new Set(products.map((product) => product.categeory).filter(Boolean))]
  ), [products]);

  const featuredProduct = useMemo(() => (
    products
      .filter((product) => !product.isTestProduct && Number(product.stock) > 0)
      .sort((a, b) => Number(b.unitsSold || 0) - Number(a.unitsSold || 0)
        || Number(b.numReviews || 0) - Number(a.numReviews || 0)
        || Number(b.rating || 0) - Number(a.rating || 0))[0] || null
  ), [products]);

  const priceCeiling = useMemo(() => {
    const highestPrice = Math.max(0, ...products.map((product) => Number(product.price) || 0));
    return Math.max(1000, Math.ceil(highestPrice / 1000) * 1000);
  }, [products]);
  const minimumPriceValue = minimumPrice === "" ? 0 : Number(minimumPrice);
  const maximumPriceValue = maximumPrice === "" ? priceCeiling : Number(maximumPrice);
  const minimumPricePercent = priceCeiling ? (minimumPriceValue / priceCeiling) * 100 : 0;
  const maximumPricePercent = priceCeiling ? (maximumPriceValue / priceCeiling) * 100 : 100;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, category, sort, minimumPrice, maximumPrice]);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const min = minimumPrice === "" ? null : Number(minimumPrice);
    const max = maximumPrice === "" ? null : Number(maximumPrice);
    if ((min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max)) || (min !== null && max !== null && min > max)) {
      return [];
    }

    const filtered = products.filter((product) => {
      const matchesCategory = category === "All" || product.categeory === category;
      const matchesSearch = !query || String(product.name || "").toLowerCase().includes(query);
      const price = Number(product.price);
      const matchesMinimumPrice = min === null || price >= min;
      const matchesMaximumPrice = max === null || price <= max;
      return matchesCategory && matchesSearch && matchesMinimumPrice && matchesMaximumPrice;
    });

    return filtered.sort((a, b) => {
      if (sort === "price-low") return Number(a.price) - Number(b.price);
      if (sort === "price-high") return Number(b.price) - Number(a.price);
      if (sort === "newest") return getProductTimestamp(b) - getProductTimestamp(a);
      if (sort === "popularity") {
        return Number(b.numReviews || 0) - Number(a.numReviews || 0)
          || Number(b.rating || 0) - Number(a.rating || 0);
      }
      if (sort === "top-rated") {
        return Number(b.rating || 0) - Number(a.rating || 0)
          || Number(b.numReviews || 0) - Number(a.numReviews || 0);
      }
      return 0;
    });
  }, [products, search, category, sort, minimumPrice, maximumPrice]);

  const pageCount = Math.ceil(visibleProducts.length / PRODUCTS_PER_PAGE);
  const pageStart = (currentPage - 1) * PRODUCTS_PER_PAGE;
  const paginatedProducts = visibleProducts.slice(pageStart, pageStart + PRODUCTS_PER_PAGE);
  const hasActiveFilters = Boolean(search.trim() || category !== "All" || minimumPrice !== "" || maximumPrice !== "");
  const invalidPriceRange = minimumPrice !== "" && maximumPrice !== "" && Number(minimumPrice) > Number(maximumPrice);

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setMinimumPrice("");
    setMaximumPrice("");
    setSort("top-rated");
  };

  return (
    <main className="page-shell">
      {!isShopPage && (
        <section className="hero section-wrap">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> A LITTLE MORE INTENTIONAL</div>
            <h1>Good things.<br /><em>Every day.</em></h1>
            <p>Discover thoughtfully chosen pieces that make everyday living feel a little more special.</p>
            <button type="button" className="animated-button" onClick={() => navigate("/shop#collection")}>
              <svg viewBox="0 0 24 24" className="arr-2" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
              </svg>
              <span className="text">Explore the collection</span>
              <span className="circle" aria-hidden="true"></span>
              <svg viewBox="0 0 24 24" className="arr-1" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
              </svg>
            </button>
            <div className="hero-note">
              <span className="avatar-stack" aria-hidden="true"><i>J</i><i>A</i><i>M</i></span>
              <span>Loved by people who love the little things</span>
            </div>
          </div>
          <div className="hero-art">
            {heroImages.map((image, index) => (
              <img
                className={`hero-slide${heroImageIndex === index ? " is-active" : ""}`}
                key={image.src}
                src={image.src}
                alt={image.alt}
                aria-hidden={heroImageIndex !== index}
              />
            ))}
            <div className="hero-sticker"><span>find your</span><strong>everyday<br />favorite</strong><span>✳</span></div>
            <div className="hero-image-caption">
              <span>THE SHOPWORLD EDIT</span>
              <span>{products.length ? `${products.length} FINDS` : "CURATED FINDS"}</span>
            </div>
          </div>
        </section>
      )}

      <section id="collection" className={`collection-section section-wrap${isShopPage ? " collection-shop-page" : ""}`}>
        <div className="collection-heading">
          <div>
            <div className="eyebrow">{isShopPage ? "THE FULL COLLECTION" : "MADE TO BE YOURS"}</div>
            <h2>{isShopPage ? "Shop all" : "A few good things"}</h2>
          </div>
          {!isShopPage && (
            <span className="collection-count">
              {loading ? "Finding your favorites..." : `${visibleProducts.length} ${visibleProducts.length === 1 ? "find" : "finds"}`}
            </span>
          )}
        </div>

        {isShopPage && !loading && (
          <section className="shop-highlights" aria-label="Shop highlights">
            {featuredProduct && (
              <article className="top-seller-card">
                <Link to={`/products/${featuredProduct._id}`} className="top-seller-image">
                  {featuredProduct.imageUrl
                    ? <img src={featuredProduct.imageUrl} alt={featuredProduct.name} />
                    : <div className="product-image-placeholder"><span>ShopWorld</span></div>}
                </Link>
                <div className="top-seller-copy">
                  <span className="top-seller-kicker">
                    {Number(featuredProduct.unitsSold) > 0 ? "THE TOP SELLER" : Number(featuredProduct.numReviews) > 0 ? "COMMUNITY FAVORITE" : "A SHOPWORLD FIND"}
                  </span>
                  <h3>{Number(featuredProduct.unitsSold) > 0 ? "The one everyone loves." : "A little something special."}</h3>
                  <p>{featuredProduct.name}</p>
                  {Number(featuredProduct.unitsSold) > 0 && (
                    <span className="top-seller-proof">{featuredProduct.unitsSold} purchased by ShopWorld customers</span>
                  )}
                  <Link to={`/products/${featuredProduct._id}`} className="top-seller-link">
                    Meet this find <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            )}
            <article className="shop-offer-card">
              <span className="shop-offer-spark" aria-hidden="true">✳</span>
              <div>
                <span className="shop-offer-kicker">A LITTLE EXTRA FOR YOUR BAG</span>
                <h3>Flat ₹300 off</h3>
                <p>When you spend ₹3,000 or more. Applied automatically at checkout.</p>
              </div>
              <span className="shop-offer-tag">SHOP ₹3,000+</span>
            </article>
          </section>
        )}

        <div className="collection-layout">
          <aside className="collection-sidebar" aria-label="Product filters">
            <div className="filter-heading">
              <span className="filter-heading-icon" aria-hidden="true">☷</span>
              <div className="filter-heading-copy">
                <h3>Find your fit</h3>
                <span>Refine the collection</span>
              </div>
              {(hasActiveFilters || sort !== "top-rated") && (
                <button type="button" onClick={clearFilters}>Clear</button>
              )}
            </div>

            <section className="filter-section" aria-labelledby="price-filter-heading">
              <h4 id="price-filter-heading">Price range</h4>
              <div className="price-range-labels">
                <span>{formatPrice(minimumPriceValue)}</span>
                <span>{formatPrice(maximumPriceValue)}</span>
              </div>
              <div
                className="price-slider"
                style={{"--range-start": `${minimumPricePercent}%`, "--range-end": `${maximumPricePercent}%`}}
              >
                <span className="price-slider-track" aria-hidden="true" />
                <span className="price-slider-selection" aria-hidden="true" />
                <input
                  type="range"
                  min="0"
                  max={maximumPriceValue}
                  step="100"
                  value={minimumPriceValue}
                  onChange={(event) => setMinimumPrice(String(Math.min(Number(event.target.value), maximumPriceValue)))}
                  aria-label="Minimum price"
                />
                <input
                  type="range"
                  min={minimumPriceValue}
                  max={priceCeiling}
                  step="100"
                  value={maximumPriceValue}
                  onChange={(event) => setMaximumPrice(String(Math.max(Number(event.target.value), minimumPriceValue)))}
                  aria-label="Maximum price"
                />
              </div>
            </section>

            <section className="filter-section category-filter" aria-labelledby="category-filter-heading">
              <h4 id="category-filter-heading">Category</h4>
              <div className="category-list">
                {categories.map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={`category-filter-option${category === item ? " active" : ""}`}
                    onClick={() => setCategory(item)}
                    aria-pressed={category === item}
                  >
                    <span>{item === "All" ? "All categories" : item}</span>
                    <span>{item === "All" ? products.length : products.filter((product) => product.categeory === item).length}</span>
                  </button>
                ))}
              </div>
            </section>
          </aside>

          <div className="collection-results">
            <div className="collection-tools">
              <label className="search-field">
                <span className="search-icon" aria-hidden="true">⌕</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by product name..."
                  aria-label="Search by product name"
                />
              </label>
              <span className="results-count">
                {loading ? "Loading products..." : `Showing ${visibleProducts.length ? pageStart + 1 : 0}–${Math.min(pageStart + PRODUCTS_PER_PAGE, visibleProducts.length)} of ${visibleProducts.length} results`}
              </span>
              <div className="sort-toolbar" role="group" aria-label="Sort products">
                <span className="sort-toolbar-label">Sort by:</span>
                <button type="button" className={sort === "top-rated" ? "active" : ""} onClick={() => setSort("top-rated")}>Top rated</button>
                <button type="button" className={sort === "popularity" ? "active" : ""} onClick={() => setSort("popularity")}>Popular</button>
                <button type="button" className={sort === "newest" ? "active" : ""} onClick={() => setSort("newest")}>Newest</button>
                <label className="sort-field">
                  <span className="visually-hidden">Sort by price</span>
                  <select
                    aria-label="Sort by price"
                    value={sort === "price-low" || sort === "price-high" ? sort : ""}
                    onChange={(event) => setSort(event.target.value)}
                  >
                    <option value="" disabled>Price</option>
                    <option value="price-low">Low to high</option>
                    <option value="price-high">High to low</option>
                  </select>
                </label>
              </div>
            </div>

            {error ? (
              <div className="collection-message error-message" role="alert">
                <span className="message-symbol">!</span>
                <h3>We couldn’t find the collection.</h3>
                <p>{error} Make sure the ShopWorld API is running, then try again.</p>
                <button type="button" className="message-button" onClick={() => setRetryKey((current) => current + 1)}>Try again</button>
              </div>
            ) : loading ? (
              <div className="product-grid" aria-label="Loading products">
                {Array.from({length: 4}, (_, index) => <div className="product-skeleton" key={index} />)}
              </div>
            ) : visibleProducts.length ? (
              <>
                <div className="product-grid">
                  {paginatedProducts.map((product) => <ProductCard key={product._id} product={product} />)}
                </div>
                <div className="pagination-wrap">
                  <span className="pagination-summary">
                    Showing {pageStart + 1}–{Math.min(pageStart + PRODUCTS_PER_PAGE, visibleProducts.length)} of {visibleProducts.length} products
                  </span>
                  {pageCount > 1 && (
                    <nav className="product-pagination" aria-label="Product pages">
                      <button type="button" onClick={() => setCurrentPage((page) => page - 1)} disabled={currentPage === 1}>
                        Previous
                      </button>
                      {Array.from({length: pageCount}, (_, index) => index + 1).map((page) => (
                        <button
                          type="button"
                          key={page}
                          className={currentPage === page ? "active" : ""}
                          aria-current={currentPage === page ? "page" : undefined}
                          aria-label={`Page ${page}`}
                          onClick={() => setCurrentPage(page)}
                        >
                          {page}
                        </button>
                      ))}
                      <button type="button" onClick={() => setCurrentPage((page) => page + 1)} disabled={currentPage === pageCount}>
                        Next
                      </button>
                    </nav>
                  )}
                </div>
              </>
            ) : (
              <div className="collection-message">
                <span className="message-symbol">⌕</span>
                <h3>{invalidPriceRange ? "Check your price range." : products.length ? "No finds match just yet." : "A little breathing room."}</h3>
                <p>{invalidPriceRange ? "Minimum price must be less than or equal to maximum price." : products.length ? "Try another search, category or price range." : "Our collection is getting ready. Check back soon."}</p>
                {products.length > 0 && (hasActiveFilters || sort !== "top-rated") && (
                  <button type="button" className="message-button" onClick={clearFilters}>
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="testimonials-section" aria-labelledby="testimonials-heading">
        <div className="section-wrap testimonials-heading">
          <div>
            <div className="eyebrow">KIND WORDS, REAL GOOD FINDS</div>
            <h2 id="testimonials-heading">A little love from our community</h2>
          </div>
          <span className="testimonials-rating"><span aria-hidden="true">★★★★★</span> Thoughtfully picked, happily kept</span>
        </div>
        <div className="testimonials-window" role="region" aria-label="Customer reviews">
          <div className="testimonials-track">
            {[0, 1].map((copy) => (
              <div className="testimonials-group" key={copy} aria-hidden={copy === 1 ? "true" : undefined}>
                {testimonials.map((testimonial) => (
                  <article className="testimonial-card" key={`${copy}-${testimonial.name}`}>
                    <div className="testimonial-stars" aria-label="5 out of 5 stars">★★★★★</div>
                    <p>“{testimonial.review}”</p>
                    <div className="testimonial-author">
                      <span className="testimonial-avatar" aria-hidden="true">{testimonial.name.charAt(0)}</span>
                      <span><strong>{testimonial.name}</strong><small>{testimonial.detail}</small></span>
                    </div>
                  </article>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="our-promise" className="promise-section">
        <div className="section-wrap promise-inner">
          <div className="promise-mark" aria-hidden="true">✳</div>
          <div>
            <div className="eyebrow">THE SHOPWORLD WAY</div>
            <h2>Fewer things. Better feelings.</h2>
          </div>
          <p>We believe the things you bring into your life should earn their place there. Start with something you love.</p>
          <Link to="/shop" className="promise-link" aria-label="Explore the ShopWorld collection">↗</Link>
        </div>
      </section>
    </main>
  );
};

export default Home;