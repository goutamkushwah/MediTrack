import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import Chatbot from './components/Chatbot.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import './styles/tailwind.css';
import './styles/global.css';

const rootEl = document.getElementById('root');

if (!rootEl) {
  console.error('mediTrack: #root element not found — cannot mount the app.');
} else {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <ThemeProvider>
        <ErrorBoundary>
          <BrowserRouter>
            <App />
            <Chatbot />
          </BrowserRouter>
        </ErrorBoundary>
      </ThemeProvider>
    </React.StrictMode>,
  );
}
