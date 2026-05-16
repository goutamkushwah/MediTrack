import Navbar from '../components/Navbar.jsx';
import DoctorProfileCard from '../components/DoctorProfileCard.jsx';
import { doctorProfiles } from '../data/doctors.js';
import '../styles/contact.css';

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export default function ContactCard() {
  const rows = chunkArray(doctorProfiles, 2);

  return (
    <div className="contact-page">
      <Navbar />
      <header className="contact-page__intro">
        <h1>Our Dr</h1>
        <p>Meet our doctors — profiles and contact details in one place.</p>
      </header>

      {rows.map((group, index) => (
        <div key={group.map((g) => g.name).join('-')}>
          {index > 0 && <div className="divider" aria-hidden />}
          <section className="contact-page__section">
            <div className="card-container">
              {group.map((doc) => (
                <DoctorProfileCard key={doc.name} {...doc} />
              ))}
            </div>
          </section>
        </div>
      ))}
    </div>
  );
}
