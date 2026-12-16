import { lazy, Suspense, useEffect, type ComponentType } from 'react';
import ErrorBoundary from "./components/ErrorBoundary";
import ErrorPage from "./components/ErrorPage";
import RequireRole from "@/components/RequireRole";
import { createBrowserRouter, Navigate, Outlet, Route, RouterProvider, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Catalog from './pages/Catalog';
import Header from './components/Header';
import Footer from './components/Footer';
import ThemeProvider from '@/context/ThemeProvider';
import { pageTitle, ROLE_HOME } from '@/lib/routes';

// white body bg while on admin pages
function AdminBg() {
  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = "var(--admin-bg)";
    return () => { document.body.style.background = prev; };
  }, []);
  return <Outlet />;
}

// /account: staff get their admin background, volunteers keep the shop's
function AccountBg() {
  const { user } = useAuth();
  return user?.role === "vrijwilliger" ? <Outlet /> : <AdminBg />;
}

const LoginPage = lazy(() => import("./pages/LoginPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ForgotPasswordSentPage = lazy(() => import("./pages/ForgotPasswordSentPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const ProductPage = lazy(() => import("./pages/ProductPage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const OrderResultPage = lazy(() => import("./pages/OrderResultPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminWebsite = lazy(() => import("./pages/AdminWebsite"));
const AdminBuggies = lazy(() => import("./pages/AdminBuggies"));
const BuggyAdd = lazy(() => import("./pages/BuggyAdd"));
const BuggyEdit = lazy(() => import("./pages/BuggyEdit"));
const BuggyPassport = lazy(() => import("./pages/BuggyPassport"));
const AdminVolunteers = lazy(() => import("./pages/AdminVolunteers"));
const VolunteerAdd = lazy(() => import("./pages/VolunteerAdd"));
const VolunteerEdit = lazy(() => import("./pages/VolunteerEdit"));
const StaffEdit = lazy(() => import("./pages/StaffEdit"));
const AdminOrder = lazy(() => import("./pages/AdminOrder"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers"));
const Workshop = lazy(() => import("./pages/Workshop"));
const BuildYourBuggy = lazy(() => import("./pages/BuildYourBuggy"));
const AccountPage = lazy(() => import("./pages/AccountPage"));

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return <Navigate to={ROLE_HOME[user.role]} replace />;
}

function AppShell() {
  return (
    <>
      {/* first Tab stop: jump past the header navigation */}
      <a className="skipLink" href="#main">Naar inhoud</a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
// Every route gets its own error boundary; a new URL clears a crash.
function Guarded({ Page }: { Page: ComponentType }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}><Page /></ErrorBoundary>;
}

function page(Page: ComponentType) {
  return <Guarded Page={Page} />;
}

function NotFoundPage() {
  return <ErrorPage kind="notFound" />;
}

// The routes stay declarative (<Routes> below); the data router around them only exists so pages can use
// useBlocker (unsaved-changes guard), which needs one.
function AppRoutes() {
  const { pathname } = useLocation();
  // tab title per route; pages that set their own (passport) get null
  useEffect(() => {
    const title = pageTitle(pathname);
    if (title) document.title = title;
  }, [pathname]);

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", overflowX: "clip" }}>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* no header; public */}
          <Route path="/login" element={page(LoginPage)} />
          <Route path="/privacy" element={page(PrivacyPage)} />
          <Route path="/wachtwoord-vergeten" element={page(ForgotPasswordPage)} />
          <Route path="/wachtwoord-vergeten/verzonden" element={page(ForgotPasswordSentPage)} />
          <Route path="/wachtwoord-herstellen" element={page(ResetPasswordPage)} />

          {/* header */}
          <Route element={<AppShell />}>
            {/* every logged-in user: own name and photo; staff also email and password */}
            <Route element={<RequireRole />}>
              <Route element={<AccountBg />}>
                <Route path="/account" element={page(AccountPage)} />
              </Route>
            </Route>

            {/* volunteers order; admins also browse the catalogue. A technieker has no prices, so no catalogue */}
            <Route element={<RequireRole role={["admin", "vrijwilliger"]} />}>
              <Route path="/catalogus" element={page(Catalog)} />
              <Route path="/bouw-uw-buggy" element={page(BuildYourBuggy)} />
              <Route path="/buggy/:id" element={page(ProductPage)} />
              <Route path="/winkelwagen" element={page(CartPage)} />
              <Route path="/winkelwagen/bevestiging" element={page(OrderResultPage)} />
            </Route>

            {/* admin and technieker; pages hide what a technieker may not change */}
            <Route element={<RequireRole role={["admin", "technieker"]} />}>
              <Route element={<AdminBg />}>
                <Route path="/admin" element={page(AdminDashboard)} />
                <Route path="/admin/buggies" element={page(AdminBuggies)} />
                <Route path="/admin/buggies/nieuw" element={page(BuggyAdd)} />
                <Route path="/admin/buggies/:id" element={page(BuggyEdit)} />
                <Route path="/admin/buggies/:id/paspoort" element={page(BuggyPassport)} />
                <Route path="/admin/werkplaats" element={page(Workshop)} />
              </Route>
            </Route>

            {/* admin only; the volunteer list holds every login code */}
            <Route element={<RequireRole role="admin" />}>
              <Route element={<AdminBg />}>
                <Route path="/admin/website" element={page(AdminWebsite)} />
                <Route path="/admin/gezinnen" element={page(AdminCustomers)} />
                <Route path="/admin/bestellingen/:id" element={page(AdminOrder)} />
                <Route path="/admin/vrijwilligers" element={page(AdminVolunteers)}>
                  {/* dialogs over the overview */}
                  <Route path="nieuw" element={page(VolunteerAdd)} />
                  <Route path=":id" element={page(VolunteerEdit)} />
                  <Route path="medewerker/:id" element={page(StaffEdit)} />
                </Route>
              </Route>
            </Route>

            {/* unknown URL: friendly 404 instead of a silent redirect */}
            <Route path="*" element={page(NotFoundPage)} />
          </Route>
        </Routes>
      </Suspense>
    </div>
  );
}

const router = createBrowserRouter([
  // errorElement: a crash outside a page's own ErrorBoundary gets our page, not React Router's developer screen
  { path: "*", element: <AppRoutes />, errorElement: <ErrorPage kind="crash" /> },
]);

export default function App() {
  return (
    <ThemeProvider pollMs={60000}>
      <AuthProvider>
        <CartProvider>
          <RouterProvider router={router} />
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
