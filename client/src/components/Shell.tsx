import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Volume2, VolumeX } from 'lucide-react';
import { isSoundMuted, setSoundMuted } from '../lib/soundEngine';

export default function Shell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const [muted, setMuted] = useState(() => isSoundMuted());

  const toggleMute = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
  };

  const links = [
    { to: '/app', label: 'CENTRE' },
    { to: '/play', label: 'DOJO' },
    { to: '/parent', label: 'PARENT' },
    { to: '/arena', label: 'ARENA' },
    { to: '/roadmap', label: 'VISION' }
  ];

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <Link to="/" className="brand">
          ◈ ABACUSHUB <small className="brand-tag">v1.0</small>
        </Link>
        <nav className="topnav">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={pathname.startsWith(l.to) ? 'nav-active' : ''}
            >
              {l.label}
            </Link>
          ))}
          <button
            type="button"
            className="icon-toggle"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            title={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </nav>
      </header>
      {children}
    </div>
  );
}
