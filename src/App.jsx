import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './App.css';

import AuthGuard from './components/common/AuthGuard';
import { getFirstAccessibleRoute } from './utils/auth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import StoriesPage from './pages/StoriesPage';
import LocalityPage from './pages/LocalityPage';
import BannerPage from './pages/BannerPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';
import ApkBuildsPage from './pages/ApkBuildsPage';
import WhatsappBotPage from './pages/WhatsappBotPage';
import AppLayout from './components/AppLayout';
import AddCategoryPage from './pages/AddCategoryPage';
import AddSubCategoryPage from './pages/AddSubCategoryPage';
import Services from './components/Services';
import Clients from './components/Clients';
import PartnerList from './components/PartnerList';
import Packages from './components/Packages';
import Leads from './components/Leads';
import PaymentPage from './pages/PaymentPage';
import PaymentStatusPage from './pages/PaymentStatusPage';
import SubscriptionPartner from './components/SubscriptionPartner';
import ExpiredPartner from './components/ExpiredPartner';

// Placeholder components for new routes
const CategoriesPage = () => <div className="p-4"><h2>Categories Management</h2><p>Categories content will go here...</p></div>;
const PartnerPage = () => <div className="p-4"><h2>Partner Management</h2><p>Partner content will go here...</p></div>;

const ROUTE_TITLES = {
  '/login': 'Login | OKJi',
  '/dashboard': 'Dashboard | OKJi',
  '/stories': 'Stories | OKJi',
  '/locality': 'Locality | OKJi',
  '/banner': 'Banner | OKJi',
  '/categories': 'Categories | OKJi',
  '/categories/add': 'Add Category | OKJi',
  '/categories/subcategory': 'Add Sub Category | OKJi',
  '/client': 'Client | OKJi',
  '/partner': 'Partner | OKJi',
  '/partner/list': 'Partner List | OKJi',
  '/partner/subscription': 'Subscription Partner | OKJi',
  '/partner/expire': 'Expire Partner | OKJi',
  '/services': 'Services | OKJi',
  '/package': 'Package | OKJi',
  '/lead': 'Lead | OKJi',
  '/whatsapp-bot': 'WhatsApp AI Bot | OKJi',
  '/apk-builds': 'APK Builds | OKJi',
  '/users': 'Users | OKJi',
  '/settings': 'Settings | OKJi',
  '/payment-success': 'Payment Status | OKJi',
};

const PageTitleUpdater = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (ROUTE_TITLES[pathname]) {
      document.title = ROUTE_TITLES[pathname];
    } else if (pathname.startsWith('/payment/')) {
      document.title = 'Payment | OKJi';
    } else {
      document.title = 'Dashboard | OKJi';
    }
  }, [pathname]);

  return null;
};

function App() {
  return (
    <Router>
      <PageTitleUpdater />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/*"
          element={
            <AuthGuard>
              <AppLayout>
                    <Routes>
                      <Route path="/" element={<Navigate to={getFirstAccessibleRoute()} replace />} />
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/stories" element={<StoriesPage />} />
                      <Route path="/locality" element={<LocalityPage />} />
                      <Route path="/banner" element={<BannerPage />} />
                      <Route path="/categories" element={<CategoriesPage />} />
                      <Route path="/categories/add" element={<AddCategoryPage />} />
                      <Route path="/categories/subcategory" element={<AddSubCategoryPage />} />
                      <Route path="/client" element={<Clients />} />
                      <Route path="/partner" element={<PartnerPage />} />
                      <Route path="/partner/list" element={<PartnerList />} />
                      <Route path="/partner/subscription" element={<SubscriptionPartner />} />
                      <Route path="/partner/expire" element={<ExpiredPartner />} />
                      <Route path="/services" element={<Services />} />
                      <Route path="/package" element={<Packages />} />
                      <Route path="/lead" element={<Leads />} />
                      <Route path="/whatsapp-bot" element={<WhatsappBotPage />} />
                      <Route path="/apk-builds" element={<ApkBuildsPage />} />
                      <Route path="/users" element={<UsersPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/payment/:bookingId" element={<PaymentPage />} />
                      <Route path="/payment-success" element={<PaymentStatusPage />} />
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
              </AppLayout>
            </AuthGuard>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
