import React from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ChatBot from './components/ChatBot';
import ProtectedRoute from './components/ProtectedRoute';
import CropHealth from './pages/CropHealth';
import Dashboard from './pages/Dashboard';
import Dataset from './pages/Dataset';
import History from './pages/History';
import Landing from './pages/Landing';
import Login from './pages/Login';
import MarketFinder from './pages/MarketFinder';
import Cart from './pages/marketplace/Cart';
import FarmerDashboard from './pages/marketplace/FarmerDashboard';
import MarketplaceBrowse from './pages/marketplace/MarketplaceBrowse';
import OrderChat from './pages/marketplace/OrderChat';
import OrderHistory from './pages/marketplace/OrderHistory';
import ProductDetail from './pages/marketplace/ProductDetail';
import Predict from './pages/Predict';
import Register from './pages/Register';
import Weather from './pages/Weather';

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/marketplace" element={<MarketplaceBrowse />} />
          <Route path="/marketplace/:id" element={<ProductDetail />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/predict" element={<Predict />} />
            <Route path="/markets" element={<MarketFinder />} />
            <Route path="/weather" element={<Weather />} />
            <Route path="/health" element={<CropHealth />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/history" element={<History />} />
            <Route path="/dataset" element={<Dataset />} />
            <Route path="/marketplace/cart" element={<Cart />} />
            <Route path="/marketplace/orders" element={<OrderHistory />} />
            <Route path="/marketplace/orders/:id/chat" element={<OrderChat />} />
          </Route>
          <Route element={<ProtectedRoute role="farmer" />}>
            <Route path="/farmer/dashboard" element={<FarmerDashboard />} />
          </Route>
        </Route>
      </Routes>
      <ChatBot />
    </>
  );
}
