import { Routes, Route, Navigate } from 'react-router-dom';
import Splash from './pages/Splash.jsx';
import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Routine from './pages/Routine.jsx';
import OurDrRoute from './components/OurDrRoute.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import DoctorWorkspace from './pages/DoctorWorkspace.jsx';
import PatientCare from './pages/PatientCare.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Alerts from './pages/Alerts.jsx';
import HealthMonitor from './pages/HealthMonitor.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Splash />} />
      <Route path="/home" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/features" element={<Navigate to="/about" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/routine" element={<Routine />} />
      <Route
        path="/doctor"
        element={
          <ProtectedRoute roles={['doctor']}>
            <DoctorWorkspace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-care"
        element={
          <ProtectedRoute roles={['patient']}>
            <PatientCare />
          </ProtectedRoute>
        }
      />
      <Route
        path="/health"
        element={
          <ProtectedRoute roles={['patient']}>
            <HealthMonitor />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/alerts"
        element={
          <ProtectedRoute roles={['patient', 'doctor', 'admin']}>
            <Alerts />
          </ProtectedRoute>
        }
      />
      <Route path="/our-dr" element={<OurDrRoute />} />
      <Route path="/contact" element={<Navigate to="/our-dr" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
