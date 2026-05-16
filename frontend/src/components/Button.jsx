import './Button.css';

const variants = {
  primary: 'btn--primary',
  success: 'btn--success',
  danger: 'btn--danger',
  dark: 'btn--dark',
  ghost: 'btn--ghost',
};

export default function Button({
  as: Component = 'button',
  variant = 'primary',
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  const v = variants[variant] ?? variants.primary;
  return (
    <Component
      type={Component === 'button' ? type : undefined}
      className={`btn ${v} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Component>
  );
}
