import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/toast';
import { ProtectedRoute } from '@/components/guards/ProtectedRoute';
import { PublicHome } from '@/pages/PublicHome';
import { VerifyOfferPage } from '@/pages/VerifyOfferPage';
import { SalaryTransparencyPage } from '@/pages/SalaryTransparencyPage';
import { ReportFraudPage } from '@/pages/ReportFraudPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { DesignSystemShowcase } from '@/pages/DesignSystemShowcase';
import { CandidateDashboard } from '@/pages/dashboards/CandidateDashboard';
import { HrDashboard } from '@/pages/dashboards/HrDashboard';
import { CompanyDashboard } from '@/pages/dashboards/CompanyDashboard';
import { AdminDashboard } from '@/pages/dashboards/AdminDashboard';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<PublicHome />} />
          <Route path="/verify" element={<VerifyOfferPage />} />
          <Route path="/transparency" element={<SalaryTransparencyPage />} />
          <Route path="/report-fraud" element={<ReportFraudPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Role-protected dashboards */}
          <Route
            path="/candidate/dashboard"
            element={
              <ProtectedRoute allowedRoles={['CANDIDATE']}>
                <CandidateDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hr/dashboard"
            element={
              <ProtectedRoute allowedRoles={['HR']}>
                <HrDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/company/dashboard"
            element={
              <ProtectedRoute allowedRoles={['COMPANY']}>
                <CompanyDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Legacy / utilities */}
          <Route path="/showcase" element={<DesignSystemShowcase />} />
          <Route path="/design-system" element={<DesignSystemShowcase />} />
          <Route path="/dashboard" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
