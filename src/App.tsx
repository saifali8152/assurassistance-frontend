import './App.css'
import { BrowserRouter as Router, Routes, Route, Navigate, useSearchParams } from 'react-router-dom'
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import AuthRedirect from "./components/AuthRedirect";
import AuthGuard from "./components/AuthGuard";
import { useAuth } from "./context/AuthContext";
// import AuthDebug from "./components/AuthDebug";
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import ChangePassword from './pages/ChangePassword'
import EditProfile from './pages/EditProfile'
import EditPassword from './pages/EditPassword'
import AdminEditProfile from './pages/AdminEditProfile'
import AdminChangePassword from './pages/AdminChangePassword'

// Layout and Pages
import Layout from './components/Layout'
import AdminDashboard from './pages/AdminDashboard'
import CreateUser from './pages/CreateUser'
import SupervisorView from './pages/SupervisorView'
import CreateCase from './pages/CreateCase'

function CreateCaseRoute() {
  const [sp] = useSearchParams()
  const k = sp.get('editCase') || 'new'
  return <CreateCase key={k} />
}

function AdminLandingRoute() {
  const { user } = useAuth()
  if (user?.role === 'sub_admin' || user?.role === 'insurer_supervisor') {
    return <Navigate to="/admin/cases" replace />
  }
  return <AdminDashboard />
}
import CreateGroupCase from './pages/CreateGroupCase'
import CreatePlan from './pages/CreatePlan'
import CasesManagement from './pages/CasesManagement'
import AnalyticsPage from './pages/AnalyticsPage'
import LedgerPage from './pages/LedgerPage'
import Reconciliation from './pages/ReconciliationTable'
import ActivityLogPage from './pages/ActivityLogPage'
import AgentHierarchyPage from './pages/AgentHierarchyPage'
import SubAdminManagement from './pages/SubAdminManagement'
import InsurerSupervisorManagement from './pages/InsurerSupervisorManagement'
import InvoicesByRegionPage from './pages/InvoicesByRegionPage'
import PartnersByTypePage from './pages/PartnersByTypePage'
import PartnerInvoicesPage from './pages/PartnerInvoicesPage'
import ContractualDocsPage from './pages/ContractualDocsPage'
import WhatsAppSettings from './pages/WhatsAppSettings'
import WhatsAppConversations from './pages/WhatsAppConversations'
import DestinationZones from './pages/DestinationZones'
import ApiKeys from './pages/ApiKeys'
import PaymentSettings from './pages/PaymentSettings'
import Payments from './pages/Payments'

// Milestone 5 — gated by permissions (D12), not roles
import { PermissionsProvider } from './context/PermissionsContext'
import PermissionGuard from './components/PermissionGuard'
import RolesPermissionsPage from './pages/RolesPermissionsPage'
import ClaimsListPage from './pages/claims/ClaimsListPage'
import ClaimDetailPage from './pages/claims/ClaimDetailPage'
import ClaimsSettingsPage from './pages/claims/ClaimsSettingsPage'
import ClaimCategoriesPage from './pages/claims/ClaimCategoriesPage'
import ClaimsActivationPage from './pages/claims/ClaimsActivationPage'
import ImportedPoliciesPage from './pages/ImportedPoliciesPage'
import WhatsAppSimulatorPage from './pages/WhatsAppSimulatorPage'


// User Layout and Pages
import UserLayout from './components/UserLayout'
import UserDashboard from './pages/UserDashboard'
import CertificatePrint from './pages/CertificatePrint'

//const AnalyticsPage = () => <div className="p-6"><h1 className="text-white text-2xl">Analytics Page</h1></div>;

function App() {
  return (
    <AuthProvider>
      <PermissionsProvider>
      <CurrencyProvider>
        {/* <AuthDebug /> */}
        <Toaster 
        position="top-right" 
        reverseOrder={false}
        gutter={8}
        containerStyle={{
          top: 20,
          right: 20,
        }}
        toastOptions={{ 
          duration: 4000,
          style: {
            background: '#ffffff',
            color: '#2B2B2B',
            border: '1px solid #D9D9D9',
            borderRadius: '8px',
            fontSize: '14px',
            fontWeight: '500',
            padding: '12px 16px',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            maxWidth: '400px',
            zIndex: 9999,
          },
          success: {
            style: {
              background: '#10b981',
              color: '#fff',
              border: '1px solid #059669',
            },
            iconTheme: {
              primary: '#fff',
              secondary: '#10b981',
            },
          },
          error: {
            style: {
              background: '#ef4444',
              color: '#fff',
              border: '1px solid #dc2626',
            },
            iconTheme: {
              primary: '#fff',
              secondary: '#ef4444',
            },
          },
        }} 
      />  
      <Router>
        <Routes>
          {/* Public routes - redirect authenticated users to dashboard */}
          <Route 
            path="/login" 
            element={
              <AuthGuard requireAuth={false}>
                <Login />
              </AuthGuard>
            } 
          />
          <Route 
            path="/forgot-password" 
            element={
              <AuthGuard requireAuth={false}>
                <ForgotPassword />
              </AuthGuard>
            } 
          />
          
          {/* Change password route - only for users who need to change password */}
          <Route 
            path="/change-password" 
            element={
              <AuthGuard requireAuth={true} requirePasswordChange={true}>
                <ChangePassword />
              </AuthGuard>
            } 
          />

          {/* Admin routes (shared with sub-administrators and insurer supervisors); sensitive sub-routes are gated below. */}
          <Route
            path="/admin"
            element={
              <AuthGuard requireAuth={true} allowedRoles={['admin', 'sub_admin', 'insurer_supervisor']}>
                <Layout />
              </AuthGuard>
            }
          >
            <Route index element={<AdminLandingRoute />} />
            <Route path="users" element={<CreateUser />} />
            <Route
              path="sub-admins"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <SubAdminManagement />
                </AuthGuard>
              }
            />
            <Route
              path="insurer-supervisors"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <InsurerSupervisorManagement />
                </AuthGuard>
              }
            />
            <Route
              path="agent-hierarchy"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <AgentHierarchyPage />
                </AuthGuard>
              }
            />
            <Route
              path="partners"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <PartnersByTypePage />
                </AuthGuard>
              }
            />
            <Route
              path="partner-invoices"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin', 'sub_admin']}>
                  <PartnerInvoicesPage />
                </AuthGuard>
              }
            />
            <Route path="supervisors/:id" element={<SupervisorView />} />
            <Route
              path="analytics"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <AnalyticsPage />
                </AuthGuard>
              }
            />
            <Route path="createCase" element={<CreateCaseRoute />} />
            <Route path="createGroupCase" element={<CreateGroupCase />} />
            <Route
              path="CreatePlan"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <CreatePlan />
                </AuthGuard>
              }
            />
            <Route path="cases" element={<CasesManagement />} />
            <Route path='ledger' element={<LedgerPage />} />
            <Route path='invoices-by-region' element={<InvoicesByRegionPage />} />
            <Route
              path='Reconciliation'
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <Reconciliation />
                </AuthGuard>
              }
            />
            <Route
              path='activity-log'
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <ActivityLogPage />
                </AuthGuard>
              }
            />
            <Route path="contractual-docs" element={<ContractualDocsPage />} />
            <Route
              path="destination-zones"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <DestinationZones />
                </AuthGuard>
              }
            />
            <Route
              path="whatsapp-conversations"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <WhatsAppConversations />
                </AuthGuard>
              }
            />
            <Route
              path="whatsapp-settings"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <WhatsAppSettings />
                </AuthGuard>
              }
            />
            <Route
              path="api-keys"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <ApiKeys />
                </AuthGuard>
              }
            />
            <Route
              path="payment-settings"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <PaymentSettings />
                </AuthGuard>
              }
            />
            <Route
              path="payments"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <Payments />
                </AuthGuard>
              }
            />
            <Route
              path="roles"
              element={
                <AuthGuard requireAuth={true} allowedRoles={['admin']}>
                  <div className="text-left">
                    <RolesPermissionsPage />
                  </div>
                </AuthGuard>
              }
            />
            <Route path="claims" element={<PermissionGuard any={['claims.view']}><ClaimsListPage /></PermissionGuard>} />
            <Route path="claims/settings" element={<PermissionGuard any={['claims.settings']}><ClaimsSettingsPage /></PermissionGuard>} />
            <Route path="claims/categories" element={<PermissionGuard any={['claims.categories']}><ClaimCategoriesPage /></PermissionGuard>} />
            <Route path="claims/activation" element={<PermissionGuard any={['claims.activate', 'claims.allowlist']}><ClaimsActivationPage /></PermissionGuard>} />
            <Route path="claims/:id" element={<PermissionGuard any={['claims.view']}><ClaimDetailPage /></PermissionGuard>} />
            <Route path="imported-policies" element={<PermissionGuard any={['policies.import']}><ImportedPoliciesPage /></PermissionGuard>} />
            <Route path="simulator" element={<PermissionGuard any={['simulator.use']}><WhatsAppSimulatorPage /></PermissionGuard>} />
            <Route path='profile' element={<AdminEditProfile />} />
            <Route path='change-password' element={<AdminChangePassword />} />
          </Route>

          {/* User routes with protection */}
          <Route
            path="/user"
            element={
              <AuthGuard requireAuth={true} allowedRoles={['agent']}>
                <UserLayout />
              </AuthGuard>
            }
          >
            <Route index element={<UserDashboard />} />
            <Route path="createCase" element={<CreateCaseRoute />} />
            <Route path="createGroupCase" element={<CreateGroupCase />} />
            <Route path="cases" element={<CasesManagement />} />
            <Route path='ledger' element={<LedgerPage />} />
            <Route path="contractual-docs" element={<ContractualDocsPage />} />
            <Route path='profile' element={<EditProfile />} />
            <Route path='edit-password' element={<EditPassword />} />
          </Route>

          <Route path="/certificate-public/:publicToken" element={<CertificatePrint />} />

          <Route
            path="/certificate/:saleId"
            element={
              <AuthGuard requireAuth={true} allowedRoles={['admin', 'sub_admin', 'insurer_supervisor', 'agent']}>
                <CertificatePrint />
              </AuthGuard>
            }
          />

          {/* Default redirect - handles authentication state */}
          <Route path="/" element={<AuthRedirect />} />

          {/* Unauthorized page fallback */}
          <Route path="/unauthorized" element={<div className="p-6 text-red-500">Unauthorized Access</div>} />
          
          {/* Catch-all route for unmatched paths */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
      </CurrencyProvider>
      </PermissionsProvider>
    </AuthProvider>
  )
}

export default App;
