import React from "react";
import {Link} from "react-router-dom";

const Footer = () => (
  <footer className="site-footer">
    <div className="section-wrap footer-content">
      <p>© {new Date().getFullYear()} ShopWorld. Made for everyday living.</p>
      <p className="footer-note"><Link to="/shop">Find your next favorite <span aria-hidden="true">↗</span></Link></p>
    </div>
  </footer>
);

export default Footer;