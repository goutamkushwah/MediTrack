import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import { BRAND } from '../brand.js';
import '../styles/about.css';

const CAPABILITIES = [
  {
    title: 'Automated reminders',
    text:
      'Scheduled alerts aligned with prescriptions help patients take the right dose at the right time—supporting complex regimens for chronic conditions.',
    icon: '⏰',
  },
  {
    title: 'Real-time adherence tracking',
    text:
      'Dose logs and adherence history reveal patterns over time so patients and caregivers can see progress—not guess it.',
    icon: '📊',
  },
  {
    title: 'Missed & delayed dose alerts',
    text:
      'Timely notifications flag slips early, enabling quick follow-up before small gaps turn into treatment setbacks.',
    icon: '🔔',
  },
  {
    title: 'AI-assisted insights',
    text:
      'Behavioural analysis and gentle, personalised guidance highlight risks and practical steps to improve compliance.',
    icon: '✨',
  },
];

const PILLARS = [
  {
    title: 'Patient & caregiver experience',
    text:
      'A clear, approachable interface for medications, schedules, and alerts—designed for busy adults and supportive family members alike.',
  },
  {
    title: 'Adherence monitoring',
    text:
      'Manual confirmation of intake with room to grow toward sensors, smart pillboxes, or wearables where appropriate.',
  },
  {
    title: 'Insights engine',
    text:
      'Trend detection and risk signals power recommendations that respect clinical context and everyday routines.',
  },
  {
    title: 'Secure backend',
    text:
      'Encrypted handling of sensitive health data, APIs for live sync, and role-based access for patients versus carers.',
  },
  {
    title: 'Dashboards & reporting',
    text:
      'Charts and summaries that make adherence visible to authorised carers and clinicians for proactive support.',
  },
  {
    title: 'Future-ready integrations',
    text:
      'Voice reminders, EHR links, and IoT dispensers can extend the same adherence backbone when teams adopt them.',
  },
];

const USE_CASES = [
  'Patients managing long-term therapy independently while staying accountable.',
  'Family members or nurses monitoring adherence remotely with actionable alerts.',
  'Households juggling multiple medicines with overlapping schedules.',
  'Older adults or dependents who benefit from simpler workflows and stronger oversight.',
];

export default function About() {
  return (
    <div className="about-page">
      <Navbar />

      <main className="about-main">
        <header className="about-hero">
          <p className="about-hero__badge">Intelligent medication adherence</p>
          <h1 className="about-hero__title">{BRAND}</h1>
          <p className="about-hero__lead">
            {BRAND} is an intelligent medication adherence companion that helps patients stay on schedule and gives
            caregivers timely visibility—through reminders, logging, notifications, and AI-driven insights aimed at
            better outcomes.
          </p>
        </header>

        <section className="about-section" aria-labelledby="about-challenge-heading">
          <div className="about-section__inner">
            <h2 id="about-challenge-heading" className="about-section__title">
              Why adherence matters
            </h2>
            <div className="about-prose">
              <p>
                When doses are missed, delayed, or inconsistent, treatments work less well: chronic conditions flare,
                recovery slows, and avoidable hospital visits become more likely. Patients often want to follow their
                plan—but busy routines, complex prescriptions, and limited feedback make it hard to stay on track.
              </p>
              <p>
                Caregivers face the same blind spot: without a shared, real-time picture of intake, it is difficult to
                coach, intervene early, or coordinate with clinicians. Digital tools can close that gap when they combine
                reliable scheduling, transparent logging, and respectful insights—not nagging for its own sake.
              </p>
            </div>
          </div>
        </section>

        <section className="about-section about-section--muted" aria-labelledby="about-solution-heading">
          <div className="about-section__inner">
            <h2 id="about-solution-heading" className="about-section__title">
              What {BRAND} is built to do
            </h2>
            <p className="about-section__intro">
              {BRAND} acts as a smart healthcare assistant: it keeps schedules trustworthy, surfaces adherence
              behaviour, and turns patterns into practical alerts and recommendations—always with security and clarity for
              diverse users.
            </p>
            <ul className="about-cap-grid" role="list">
              {CAPABILITIES.map(({ title, text, icon }) => (
                <li key={title} className="about-cap-card">
                  <span className="about-cap-card__icon" aria-hidden="true">
                    {icon}
                  </span>
                  <h3 className="about-cap-card__title">{title}</h3>
                  <p className="about-cap-card__text">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="about-section" aria-labelledby="about-pillars-heading">
          <div className="about-section__inner">
            <h2 id="about-pillars-heading" className="about-section__title">
              Platform pillars
            </h2>
            <p className="about-section__intro">
              Our prototype maps to a full adherence stack—from everyday UX to optional hardware—so teams can grow the
              MVP without redesigning the foundation.
            </p>
            <ul className="about-pillar-grid" role="list">
              {PILLARS.map(({ title, text }) => (
                <li key={title} className="about-pillar-card">
                  <h3 className="about-pillar-card__title">{title}</h3>
                  <p className="about-pillar-card__text">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="about-section about-section--muted" aria-labelledby="about-use-heading">
          <div className="about-section__inner about-section__inner--split">
            <div>
              <h2 id="about-use-heading" className="about-section__title">
                Who benefits
              </h2>
              <p className="about-section__intro about-section__intro--tight">
                {BRAND} supports everyday adherence journeys across ages and care settings.
              </p>
            </div>
            <ul className="about-use-list">
              {USE_CASES.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="about-section about-section--trust" aria-labelledby="about-trust-heading">
          <div className="about-section__inner">
            <h2 id="about-trust-heading" className="about-section__title about-section__title--light">
              Privacy, coordination, and inclusive design
            </h2>
            <p className="about-trust-text">
              Health data deserves careful stewardship: encryption-minded storage, least-privilege access for carers and
              clinicians, and interfaces that remain legible under stress. {BRAND} is designed so scheduling stays
              accurate, communication between patients and caregivers stays seamless, and sensitive information is
              handled responsibly as the product matures.
            </p>
          </div>
        </section>

        <section className="about-section" aria-labelledby="about-deep-heading">
          <div className="about-section__inner">
            <h2 id="about-deep-heading" className="about-section__title">
              Highlights in this prototype
            </h2>
            <p className="about-section__intro">
              The live demo emphasises reliability at the moment of care—plus the hooks needed for broader monitoring and
              insight layers.
            </p>

            <div className="about-highlight-grid">
              <article className="about-highlight about-highlight--purple">
                <div className="about-highlight__head">
                  <span className="about-highlight__num" aria-hidden="true">
                    1
                  </span>
                  <h3 className="about-highlight__title">Dependable critical reminders</h3>
                </div>
                <p className="about-highlight__lead">
                  High-priority notifications help essential medicines break through silent or Do Not Disturb modes where
                  the platform allows—reducing the chance that a vital dose is overlooked because the phone was muted.
                </p>
                <h4 className="about-highlight__sub">How it works</h4>
                <ol className="about-highlight__steps">
                  <li>Mark specific medicines as critical.</li>
                  <li>When the scheduled time arrives, the reminder uses elevated priority.</li>
                  <li>Strong audible and haptic cues reinforce the alert.</li>
                  <li>Patients retain control over which drugs receive this treatment.</li>
                </ol>
                <div className="about-highlight__aside">
                  <strong>Outcome:</strong> fewer missed critical doses and clearer separation between routine prompts and
                  must-not-miss therapies.
                </div>
              </article>

              <article className="about-highlight about-highlight--green">
                <div className="about-highlight__head">
                  <span className="about-highlight__num" aria-hidden="true">
                    2
                  </span>
                  <h3 className="about-highlight__title">Clinical context & care coordination</h3>
                </div>
                <p className="about-highlight__lead">
                  Structured spaces for prescriber instructions keep dietary timing, cautions, and adherence tips beside
                  the schedule—not buried in paperwork.
                </p>
                <h4 className="about-highlight__sub">Examples</h4>
                <ul className="about-highlight__bullets">
                  <li>Take after food or with a full glass of water.</li>
                  <li>Avoid known interactions or triggers noted by the clinician.</li>
                  <li>Emphasis on completing the course unless advised otherwise.</li>
                </ul>
                <div className="about-highlight__aside">
                  <strong>Outcome:</strong> patients follow nuanced guidance more consistently; carers see the same
                  instructions when supporting adherence.
                </div>
              </article>

              <article className="about-highlight about-highlight--blue">
                <div className="about-highlight__head">
                  <span className="about-highlight__num" aria-hidden="true">
                    3
                  </span>
                  <h3 className="about-highlight__title">Trusted contacts when minutes matter</h3>
                </div>
                <p className="about-highlight__lead">
                  Care teams and clinics stay one tap away—stored securely with consent—so escalation paths exist without
                  scrambling for phone numbers during emergencies.
                </p>
                <h4 className="about-highlight__sub">Includes</h4>
                <ul className="about-highlight__bullets">
                  <li>Named clinicians and specialisations.</li>
                  <li>Direct dial and messaging shortcuts where supported.</li>
                  <li>Facility or clinic location references.</li>
                </ul>
                <div className="about-highlight__aside">
                  <strong>Outcome:</strong> faster, calmer coordination between patients, families, and providers.
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      <Footer className="app-footer--rounded">
        © {new Date().getFullYear()} {BRAND} — intelligent medication adherence support.
      </Footer>
    </div>
  );
}
