import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import HeroSection from '../components/HeroSection.jsx';
import HomeFeatureCard from '../components/HomeFeatureCard.jsx';
import { BRAND } from '../brand.js';
import { getStoredUser } from '../auth/session.js';
import { defaultPathForRole } from '../auth/rolePaths.js';
import '../styles/home.css';

const HERO_IMAGE =
  'https://cdn-icons-png.flaticon.com/512/3774/3774299.png';

function workspaceLabel(role) {
  const r = String(role || '').toLowerCase();
  if (r === 'doctor') return 'Doctor workspace';
  if (r === 'admin') return 'Admin console';
  return 'My dashboard';
}

export default function Home() {
  const user = getStoredUser();
  const loggedIn = Boolean(user);

  return (
    <div className="home-page">
      <Navbar />
      {loggedIn ? (
        <>
          <HeroSection
            title="Welcome back"
            description={`You're signed in as ${user.full_name || user.email || 'a mediTrack user'}. Jump back into your tools, or open your daily routine and reminders.`}
            imageSrc={HERO_IMAGE}
            imageAlt="Medication adherence and care coordination illustration"
            primaryTo={defaultPathForRole(user.role)}
            primaryLabel={workspaceLabel(user.role)}
            secondaryTo="/routine"
            secondaryLabel="Daily routine"
            tertiaryTo="/about"
            tertiaryLabel="Learn more"
          />
          {String(user.role || '').toLowerCase() === 'patient' ? (
            <div className="home-page__health-cta">
              <p>
                <strong>Lab trend analysis:</strong> upload multiple blood tests — mediTrack shows if you are
                improving or worsening and can notify your doctor and family.
              </p>
              <Link to="/health" className="home-page__health-cta-link">
                Open Health AI →
              </Link>
            </div>
          ) : null}
        </>
      ) : (
        <HeroSection
          title="Smart adherence for every dose"
          description={`${BRAND} helps patients and caregivers stay aligned with prescribed therapy—through automated reminders, intake logging, timely alerts for missed or delayed doses, and AI-assisted insights that support safer, more consistent care.`}
          imageSrc={HERO_IMAGE}
          imageAlt="Medication adherence and care coordination illustration"
          primaryTo="/routine"
          primaryLabel="Daily routine"
          secondaryTo="/about"
          secondaryLabel="Learn more"
        />
      )}

      <section className="home-page__features" aria-labelledby="home-features-heading">
        <h2 id="home-features-heading" className="home-page__section-title">
          Built for real-world adherence
        </h2>
        <div className="home-page__feature-list">
          <HomeFeatureCard
            accent="purple"
            title="Never miss what matters most"
            description="Critical medications can use high-priority alerts engineered to cut through silent mode where the platform supports it—so essential therapy is less likely to be forgotten when life gets noisy."
            items={[
              'Configurable priority by medicine',
              'Strong audio and vibration cues',
              'Designed for emergency-ready workflows',
            ]}
            imageSrc="https://cdn-icons-png.flaticon.com/512/3652/3652191.png"
            imageAlt=""
          />
          <HomeFeatureCard
            accent="green"
            title="Instructions that travel with the schedule"
            description="Prescriber guidance stays next to each regimen—timing with meals, hydration, cautions—reducing confusion and helping everyone follow the same clinical narrative."
            items={[
              'Medicine-specific or general notes',
              'Easy updates when advice changes',
              'Ready for secure cloud or local storage',
            ]}
            imageSrc="https://cdn-icons-png.flaticon.com/512/3209/3209265.png"
            imageAlt=""
          />
          <HomeFeatureCard
            accent="blue"
            title="Care teams within reach"
            description="Authorised contacts—clinicians, clinics, or trusted carers—are stored with consent so escalation paths are clear during uncertainty or adverse events."
            items={[
              'Multiple providers and locations',
              'Fast dial and messaging hand-offs',
              'Supports families coordinating remotely',
            ]}
            imageSrc="https://cdn-icons-png.flaticon.com/512/3774/3774299.png"
            imageAlt=""
          />
        </div>
      </section>

      <Footer />
    </div>
  );
}
