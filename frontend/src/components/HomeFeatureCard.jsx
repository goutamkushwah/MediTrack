import './HomeFeatureCard.css';

export default function HomeFeatureCard({
  accent,
  title,
  description,
  items,
  imageSrc,
  imageAlt = '',
}) {
  return (
    <div className={`home-feature-card home-feature-card--${accent}`}>
      <div className="home-feature-card__text">
        <h2>{title}</h2>
        <p>{description}</p>
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <div className="home-feature-card__image-wrap">
        <img src={imageSrc} alt={imageAlt} />
      </div>
    </div>
  );
}
