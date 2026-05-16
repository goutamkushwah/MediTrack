import { Navigate } from 'react-router-dom';
import { getStoredUser } from '../auth/session.js';
import ContactCard from '../pages/ContactCard.jsx';

/** Patients and guests see the clinic contact page; doctors are sent to their workspace. */
export default function OurDrRoute() {
  const role = String(getStoredUser()?.role || '').toLowerCase();
  if (role === 'doctor') {
    return <Navigate to="/doctor" replace />;
  }
  return <ContactCard />;
}
