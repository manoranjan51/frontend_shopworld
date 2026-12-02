import React from 'react'
import {BrowserRouter as Router, Routes, Route} from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import ProductDetails from './pages/ProductDetails';
import AuthPage from './pages/AuthPage';
import ForgotPassword from './pages/ForgotPassword';
import VerifyOTP from './pages/VerifyOTP';
import ResetPassword from './pages/ResetPassword';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import Account from './pages/Account';
import Admin from './pages/Admin';
import SearchResults from './pages/SearchResults';
import RequireAuth from './components/RequireAuth';
import './styles/global.css';
import './styles/product.css';
import './styles/pages.css';


function App() {
  return (
    <Router>
      <Navbar/>
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/shop" element={<Home/>} />
        <Route path="/products/:id" element={<ProductDetails/>} />
        <Route path="/search" element={<SearchResults/>} />
        <Route path="/login" element={<AuthPage/>} />
        <Route path="/register" element={<AuthPage register/>} />
        <Route path="/forgot-password" element={<ForgotPassword/>} />
        <Route path="/verify-otp" element={<VerifyOTP/>} />
        <Route path="/reset-password" element={<ResetPassword/>} />
        <Route path="/admin/forgot-password" element={<ForgotPassword admin/>} />
        <Route path="/admin/verify-otp" element={<VerifyOTP admin/>} />
        <Route path="/admin/reset-password" element={<ResetPassword admin/>} />
        <Route path="/cart" element={<Cart/>} />
        <Route path="/checkout" element={<RequireAuth><Checkout/></RequireAuth>} />
        <Route path="/orders" element={<RequireAuth><Orders/></RequireAuth>} />
        <Route path="/account" element={<RequireAuth><Account/></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth adminOnly><Admin/></RequireAuth>} />
        <Route path="*" element={<Home/>} />
      </Routes>
      <Footer/>
    </Router>
  )
};

export default App;
