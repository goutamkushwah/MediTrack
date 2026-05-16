import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import RegisterForm from '../components/RegisterForm.jsx';
import '../styles/register-page.css';

export default function Register() {
  return (
    <div className="register-page">
      <Navbar />
      <div className="register-page__main">
        <p className="register-page__back">
          <Link to="/home">← Back to home</Link>
        </p>
        <RegisterForm />
      </div>
    </div>
  );
}
