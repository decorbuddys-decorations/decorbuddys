import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { hydrateAuth } from "@/module/auth/hydrate";
import { hydrateLocation } from "@/module/geo/hydrate-location";
import { CatalogQuerySync } from "@/module/catalog/components/CatalogQuerySync";
import { useCartStore } from "@/store/cart.store";
import { Layout } from "@/module/layout/Layout";
import { HomePage } from "@/module/home/pages/HomePage";
import { CustomerAuthGate } from "@/module/auth/components/CustomerAuthGate";
import { LoginRedirect } from "@/module/layout/pages/LoginRedirect";
import { NotFoundPage } from "@/module/layout/pages/NotFoundPage";
import { NotificationsHost } from "@/module/notifications/components/NotificationsHost";
import { SocketProvider } from "@/providers/socket-provider";


// Pages other than Home load on demand, so the first visit downloads much less JavaScript.
function lazyPage(load, name) {
  const Page = lazy(() => load().then((m) => ({ default: m[name] })));
  return function LazyPage(props) {
    return (
      <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
        <Page {...props} />
      </Suspense>
    );
  };
}

const BagPage = lazyPage(() => import("@/module/layout/pages/BagPage"), "BagPage");
const AccountShell = lazyPage(() => import("@/module/account/layouts/AccountShell"), "AccountShell");
const BookingsPage = lazyPage(() => import("@/module/account/pages/BookingsPage"), "BookingsPage");
const BookingChatPage = lazyPage(() => import("@/module/account/pages/BookingChatPage"), "BookingChatPage");
const ComplaintChatPage = lazyPage(() => import("@/module/account/pages/ComplaintChatPage"), "ComplaintChatPage");
const HelpPage = lazyPage(() => import("@/module/account/pages/HelpPage"), "HelpPage");
const HelpTopicChatPage = lazyPage(() => import("@/module/account/pages/HelpTopicChatPage"), "HelpTopicChatPage");
const BookingDetailPage = lazyPage(() => import("@/module/account/pages/BookingDetailPage"), "BookingDetailPage");
const ProfilePage = lazyPage(() => import("@/module/account/pages/ProfilePage"), "ProfilePage");
const NotificationsPage = lazyPage(() => import("@/module/account/pages/NotificationsPage"), "NotificationsPage");
const AddressesPage = lazyPage(() => import("@/module/account/pages/AddressesPage"), "AddressesPage");
const ReturnsRefundsPage = lazyPage(() => import("@/module/account/pages/ReturnsRefundsPage"), "ReturnsRefundsPage");
const CheckoutPage = lazyPage(() => import("@/module/booking/pages/CheckoutPage"), "CheckoutPage");
const OrderConfirmationPage = lazyPage(() => import("@/module/booking/pages/OrderConfirmationPage"), "OrderConfirmationPage");
const CategoryPage = lazyPage(() => import("@/module/catalog/pages/CategoryPage"), "CategoryPage");
const DecorationsPage = lazyPage(() => import("@/module/catalog/pages/DecorationsPage"), "DecorationsPage");
const ExplorePage = lazyPage(() => import("@/module/catalog/pages/ExplorePage"), "ExplorePage");
const ProductPage = lazyPage(() => import("@/module/catalog/pages/ProductPage"), "ProductPage");
const ProductReviewsPage = lazyPage(() => import("@/module/catalog/pages/ProductReviewsPage"), "ProductReviewsPage");
const ServiceCitiesPage = lazyPage(() => import("@/module/geo/pages/ServiceCitiesPage"), "ServiceCitiesPage");
const CmsPagePage = lazyPage(() => import("@/module/cms/pages/CmsPagePage"), "CmsPagePage");
const OffersPage = lazyPage(() => import("@/module/promotions/pages/OffersPage"), "OffersPage");

export default function App() {
  useEffect(() => {
    void hydrateAuth();
    void hydrateLocation();
    void useCartStore.getState().load().catch(() => {});
  }, []);

  return (
    <SocketProvider>
    <CatalogQuerySync />
    <NotificationsHost />
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="/cities" element={<ServiceCitiesPage />} />
          <Route path="/decorations" element={<DecorationsPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/c/:parentSlug" element={<CategoryPage />} />
          <Route path="/c/:parentSlug/:childSlug" element={<CategoryPage />} />
          <Route path="/p/:id/reviews" element={<ProductReviewsPage />} />
          <Route path="/p/:id" element={<ProductPage />} />
          <Route path="/login" element={<LoginRedirect />} />
          <Route path="/account" element={<AccountShell />}>
            <Route index element={<ProfilePage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="orders" element={<Navigate to="/account/bookings" replace />} />
            <Route path="addresses" element={<AddressesPage />} />
            <Route path="returns" element={<ReturnsRefundsPage />} />
            <Route path="bookings/:orderId" element={<BookingDetailPage />} />
            <Route path="bookings/:orderId/chat" element={<BookingChatPage />} />
            <Route path="bookings/:orderId/complaint" element={<ComplaintChatPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="help/:topicKey/chat" element={<HelpTopicChatPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<Navigate to="/account" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path="/support" element={<Navigate to="/account/help" replace />} />
          <Route path="/bookings" element={<Navigate to="/account/bookings" replace />} />
          <Route path="/settings" element={<Navigate to="/account" replace />} />
          <Route
            path="/checkout"
            element={
              <CustomerAuthGate
                mode="prompt"
                title="Sign in to checkout"
                description="Use the login dialog to complete your booking."
              >
                <CheckoutPage />
              </CustomerAuthGate>
            }
          />
          <Route
            path="/checkout/success/:orderId"
            element={
              <CustomerAuthGate
                mode="prompt"
                title="Sign in to view your booking"
                description="Your confirmation is tied to your account. Sign in to see order details."
              >
                <OrderConfirmationPage />
              </CustomerAuthGate>
            }
          />
          <Route path="/bag" element={<BagPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/pages/:slug" element={<CmsPagePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </SocketProvider>
  );
}
