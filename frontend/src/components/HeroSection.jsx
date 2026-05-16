import { Link } from 'react-router-dom';
import Button from './Button.jsx';
import './HeroSection.css';

export default function HeroSection({
  title,
  description,
  imageSrc,
  imageAlt = '',
  primaryTo,
  primaryLabel,
  secondaryTo,
  secondaryLabel,
  tertiaryTo,
  tertiaryLabel,
}) {
  return (
    <section className="hero-section">
      <div className="hero-section__text">
        <h1>{title}</h1>
        <p>{description}</p>
        <div className="hero-section__buttons">
          <Button as={Link} to={primaryTo} variant="primary">
            {primaryLabel}
          </Button>
          {secondaryTo && secondaryLabel ? (
            <Button as={Link} to={secondaryTo} variant="success">
              {secondaryLabel}
            </Button>
          ) : null}
          {tertiaryTo && tertiaryLabel ? (
            <Button as={Link} to={tertiaryTo} variant="ghost">
              {tertiaryLabel}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="hero-section__image-wrap">
        <img src={imageSrc} alt={imageAlt} className="hero-section__image" />
      </div>
    </section>
  );
}
