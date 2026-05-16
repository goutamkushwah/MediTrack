import {
  FaFacebookF,
  FaInstagram,
  FaGlobe,
  FaGraduationCap,
  FaPhone,
  FaMapMarkerAlt,
} from 'react-icons/fa';
import './DoctorProfileCard.css';

export default function DoctorProfileCard({
  hospitalName,
  imageSrc,
  name,
  role,
  education,
  phone,
  location,
}) {
  return (
    <div className="doctor-profile-card">
      <div className="doctor-profile-card__top">
        <div className="doctor-profile-card__hospital">{hospitalName}</div>
        <div className="doctor-profile-card__avatar-wrap">
          <img src={imageSrc} alt={name} className="doctor-profile-card__avatar" />
        </div>
        <div className="doctor-profile-card__name">{name}</div>
        <div className="doctor-profile-card__role">{role}</div>
      </div>
      <div className="doctor-profile-card__bottom">
        <div className="doctor-profile-card__info">
          <FaGraduationCap aria-hidden />
          <div>{education}</div>
        </div>
        <div className="doctor-profile-card__info">
          <FaPhone aria-hidden />
          <div>{phone}</div>
        </div>
        <div className="doctor-profile-card__info">
          <FaMapMarkerAlt aria-hidden />
          <div>{location}</div>
        </div>
        <div className="doctor-profile-card__social">
          <a href="#" aria-label="Facebook">
            <FaFacebookF />
          </a>
          <a href="#" aria-label="Instagram">
            <FaInstagram />
          </a>
          <a href="#" aria-label="Website">
            <FaGlobe />
          </a>
        </div>
      </div>
    </div>
  );
}
