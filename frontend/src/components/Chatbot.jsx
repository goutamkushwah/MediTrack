import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BRAND } from '../brand.js';
import { getStoredUser } from '../auth/session.js';
import { getChatReply } from '../chatbot/getReply.js';
import { postChatMessage } from '../api/chatApi.js';
import './Chatbot.css';

const INITIAL_MESSAGES = [
  {
    role: 'bot',
    text: `Hi — I’m the ${BRAND} assistant. Ask about logging doses, the dashboard, alerts, or where to find doctors. Quick links below.`,
  },
];

export default function Chatbot() {
  const location = useLocation();
  const panelId = useId();
  const isDoctor = String(getStoredUser()?.role || '').toLowerCase() === 'doctor';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const listEndRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (open) scrollToBottom();
  }, [open, messages, scrollToBottom]);

  const send = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);

    let reply = await postChatMessage(trimmed, location.pathname);
    if (reply == null || reply === '') {
      reply = getChatReply(trimmed, { pathname: location.pathname });
    }
    setMessages((prev) => [...prev, { role: 'bot', text: reply }]);
  }, [input, location.pathname]);

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="chatbot-root">
      {open ? (
        <section
          id={panelId}
          className="chatbot-panel"
          role="dialog"
          aria-label={`${BRAND} assistant`}
          aria-modal="false"
        >
          <header className="chatbot-panel__head">
            <div>
              <h2 className="chatbot-panel__title">{BRAND} assistant</h2>
              <p className="chatbot-panel__subtitle">Demo tips · not medical advice</p>
            </div>
            <button
              type="button"
              className="chatbot-panel__close"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div className="chatbot-quick" aria-label="Quick navigation">
            <Link to="/routine" className="chatbot-chip" onClick={() => setOpen(false)}>
              Routine
            </Link>
            <Link to="/dashboard" className="chatbot-chip" onClick={() => setOpen(false)}>
              Dashboard
            </Link>
            <Link to="/about" className="chatbot-chip" onClick={() => setOpen(false)}>
              About
            </Link>
            {isDoctor ? (
              <Link to="/doctor" className="chatbot-chip" onClick={() => setOpen(false)}>
                Workspace
              </Link>
            ) : (
              <Link to="/our-dr" className="chatbot-chip" onClick={() => setOpen(false)}>
                Our Dr
              </Link>
            )}
          </div>

          <ul className="chatbot-messages" aria-live="polite">
            {messages.map((m, i) => (
              <li
                key={i}
                className={`chatbot-bubble chatbot-bubble--${m.role}`}
              >
                <span className="chatbot-bubble__label">
                  {m.role === 'bot' ? 'Assistant' : 'You'}
                </span>
                <div className="chatbot-bubble__text">{formatMessageText(m.text)}</div>
              </li>
            ))}
            <li ref={listEndRef} aria-hidden />
          </ul>

          <div className="chatbot-compose">
            <label htmlFor="chatbot-input" className="visually-hidden">
              Message to assistant
            </label>
            <textarea
              id="chatbot-input"
              className="chatbot-input"
              rows={2}
              placeholder="Ask about routines, dashboard, alerts…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="button" className="chatbot-send" onClick={send}>
              Send
            </button>
          </div>
        </section>
      ) : null}

      <button
        type="button"
        className="chatbot-fab"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? 'Close assistant' : `Open ${BRAND} assistant`}
      >
        <span className="chatbot-fab__icon" aria-hidden>
          💬
        </span>
      </button>
    </div>
  );
}

/** Bold **markers** -> strong for simple formatting */
function formatMessageText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    const m = part.match(/^\*\*([^*]+)\*\*$/);
    if (m) {
      return (
        <strong key={i} className="chatbot-strong">
          {m[1]}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}
