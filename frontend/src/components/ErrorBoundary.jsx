import React from 'react';
import { BRAND } from '../brand.js';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error(`${BRAND} UI error:`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
            fontFamily: 'system-ui, sans-serif',
            background: 'var(--color-bg-page, #f8fafc)',
            color: 'var(--color-text, #0f172a)',
          }}
        >
          <h1 style={{ fontSize: '1.35rem', marginBottom: '0.75rem' }}>
            Something went wrong
          </h1>
          <p style={{ color: 'var(--color-text-muted, #64748b)', marginBottom: '1.25rem' }}>
            Please reload the page and try again.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '10px 20px',
                borderRadius: '10px',
                border: 'none',
                background: '#2563eb',
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reload
            </button>
            <a
              href="/home"
              style={{
                padding: '10px 20px',
                borderRadius: '10px',
                border: '2px solid var(--color-border, #cbd5e1)',
                background: 'var(--color-bg-card, #fff)',
                color: 'var(--color-text, #0f172a)',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              Go home
            </a>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
