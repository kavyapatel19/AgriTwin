import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';

import FarmerDashboard from './farmer/FarmerDashboard';
import DigitalTwinPage from './digital-twin/DigitalTwinPage';
import FarmsPage from './farmer/FarmsPage';
import SoilMonitoringPage from './farmer/SoilMonitoringPage';
import CropsPage from './farmer/CropsPage';
import IrrigationPage from './farmer/IrrigationPage';
import PredictionsPage from './farmer/PredictionsPage';
import DiseaseDetectionPage from './farmer/DiseaseDetectionPage';
import SimulationLabPage from './simulations/SimulationLabPage';
import WeatherPage from './farmer/WeatherPage';
import AssistantPage from './farmer/AssistantPage';
import ReplayPage from './farmer/ReplayPage';
import SensorsPage from './farmer/SensorsPage';
import ReportsPage from './farmer/ReportsPage';

import ExpertDashboard from './expert/ExpertDashboard';
import ExpertFarmsPage from './expert/ExpertFarmsPage';
import ExpertReviewsPage from './expert/ExpertReviewsPage';

import AdminDashboard from './admin/AdminDashboard';
import AdminUsersPage from './admin/AdminUsersPage';
import AdminFarmsSensorsPage from './admin/AdminFarmsSensorsPage';
import AdminAICropsPage from './admin/AdminAICropsPage';
import AdminSettingsLogsPage from './admin/AdminSettingsLogsPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`/${user.role}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {/* Farmer Panel */}
              <Route
                path="/farmer"
                element={
                  <ProtectedRoute allowedRoles={['farmer', 'admin']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<FarmerDashboard />} />
                <Route path="digital-twin" element={<DigitalTwinPage />} />
                <Route path="farms" element={<FarmsPage />} />
                <Route path="soil" element={<SoilMonitoringPage />} />
                <Route path="crops" element={<CropsPage />} />
                <Route path="irrigation" element={<IrrigationPage />} />
                <Route path="predictions" element={<PredictionsPage />} />
                <Route path="disease-detection" element={<DiseaseDetectionPage />} />
                <Route path="simulations" element={<SimulationLabPage />} />
                <Route path="weather" element={<WeatherPage />} />
                <Route path="assistant" element={<AssistantPage />} />
                <Route path="replay" element={<ReplayPage />} />
                <Route path="sensors" element={<SensorsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<ProfileSettingsPage />} />
              </Route>

              {/* Agriculture Expert Panel */}
              <Route
                path="/expert"
                element={
                  <ProtectedRoute allowedRoles={['expert', 'admin']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<ExpertDashboard />} />
                <Route path="farms" element={<ExpertFarmsPage />} />
                <Route path="reviews" element={<ExpertReviewsPage />} />
                <Route path="settings" element={<ProfileSettingsPage />} />
              </Route>

              {/* Admin Panel */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="farms-sensors" element={<AdminFarmsSensorsPage />} />
                <Route path="ai-crops" element={<AdminAICropsPage />} />
                <Route path="settings" element={<AdminSettingsLogsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
