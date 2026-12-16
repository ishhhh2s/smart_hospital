import { Navigate, Route, Routes } from 'react-router-dom';
import { HOME, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import SelectRole from './pages/auth/SelectRole';

import BookAppointment from './pages/shared/BookAppointment';
import Confirmation from './pages/shared/Confirmation';
import AppointmentsList from './pages/shared/AppointmentsList';
import QueueManager from './pages/shared/QueueManager';
import ScheduleManager from './pages/shared/ScheduleManager';
import Profile from './pages/shared/Profile';
import Reports from './pages/shared/Reports';

import PatientDashboard from './pages/patient/Dashboard';
import FindDoctors from './pages/patient/FindDoctors';
import QueueStatus from './pages/patient/QueueStatus';
import MedicalRecords from './pages/patient/MedicalRecords';
import Notifications from './pages/patient/Notifications';

import DoctorDashboard from './pages/doctor/Dashboard';
import Consult from './pages/doctor/Consult';
import DoctorRecords from './pages/doctor/Records';

import ReceptionistDashboard from './pages/receptionist/Dashboard';
import RegisterPatient from './pages/receptionist/RegisterPatient';

import AdminDashboard from './pages/admin/Dashboard';
import Users from './pages/admin/Users';
import Departments from './pages/admin/Departments';
import Settings from './pages/admin/Settings';
import DoctorSchedule from './pages/admin/DoctorSchedule';

function Home() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.roleConfirmed ? HOME[user.role] : '/select-role'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/select-role" element={<SelectRole />} />

      <Route element={<ProtectedRoute roles={['patient']} />}>
        <Route path="/patient" element={<Layout />}>
          <Route index element={<PatientDashboard />} />
          <Route path="doctors" element={<FindDoctors />} />
          <Route path="book" element={<BookAppointment mode="patient" />} />
          <Route path="confirmation/:id" element={<Confirmation base="/patient" />} />
          <Route path="appointments" element={<AppointmentsList role="patient" />} />
          <Route path="queue" element={<QueueStatus />} />
          <Route path="records" element={<MedicalRecords />} />
          <Route path="profile" element={<Profile />} />
          <Route path="notifications" element={<Notifications />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['doctor']} />}>
        <Route path="/doctor" element={<Layout />}>
          <Route index element={<DoctorDashboard />} />
          <Route path="queue" element={<QueueManager />} />
          <Route path="consult" element={<Consult />} />
          <Route path="appointments" element={<AppointmentsList role="doctor" />} />
          <Route path="schedule" element={<ScheduleManager />} />
          <Route path="records" element={<DoctorRecords />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['receptionist']} />}>
        <Route path="/receptionist" element={<Layout />}>
          <Route index element={<ReceptionistDashboard />} />
          <Route path="register" element={<RegisterPatient />} />
          <Route path="book" element={<BookAppointment mode="receptionist" />} />
          <Route path="confirmation/:id" element={<Confirmation base="/receptionist" />} />
          <Route path="appointments" element={<AppointmentsList role="receptionist" />} />
          <Route path="queue" element={<QueueManager />} />
          <Route path="reports" element={<Reports />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="/admin" element={<Layout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<Users />} />
          <Route path="doctors/:doctorId/schedule" element={<DoctorSchedule />} />
          <Route path="departments" element={<Departments />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<Home />} />
    </Routes>
  );
}
