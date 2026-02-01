
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AppMode, Contact, User, LiveSharingState } from './types';
import MapView from './components/MapView';
import SOSButton from './components/SOSButton';
import ContactsList from './components/ContactsList';
import AISettings from './components/AISettings';
import Auth from './components/Auth';
import Navigation from './components/Navigation';
import AlertModal from './components/AlertModal';
import Profile from './components/Profile';
import { Analytics } from '@vercel/analytics/react';

const AeroIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="currentColor">
    <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="6" />
    <path d="M35 45 Q50 40 65 45 L62 50 Q50 48 38 50 Z" />
    <rect x="46" y="50" width="8" height="8" rx="1" />
    <path d="M35 45 L25 42 M65 45 L75 42" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    <ellipse cx="25" cy="42" rx="12" ry="2" />
    <ellipse cx="75" cy="42" rx="12" ry="2" />
    <path d="M42 50 L38 65 M58 50 L62 65" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
  </svg>
);

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.AUTH);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('aero-theme');
    return saved === 'dark';
  });

  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('aero-user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [contacts, setContacts] = useState<Contact[]>(() => {
    const savedContacts = localStorage.getItem('aero-contacts');
    return savedContacts ? JSON.parse(savedContacts) : [
      { id: '1', name: 'Emergency Dispatch', phone: '911', email: 'sos@aeroabantu.com', isEmergency: true, isVerified: true }
    ];
  });

  const [sharingState, setSharingState] = useState<LiveSharingState>({
    isActive: false,
    sharedWithIds: [],
    expiresAt: null
  });

  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isSOSActive, setIsSOSActive] = useState(false);
  const [isAILitening, setIsAIListening] = useState(false);

  useEffect(() => {
    localStorage.setItem('aero-theme', isDarkMode ? 'dark' : 'light');
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (user) {
      localStorage.setItem('aero-user', JSON.stringify(user));
    } else {
      localStorage.removeItem('aero-user');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('aero-contacts', JSON.stringify(contacts));
  }, [contacts]);

  // Simulation: Move some contacts around if they are "live"
  useEffect(() => {
    if (!location) return;

    // Initially place contacts near the user if they don't have a location
    setContacts(prev => prev.map(c => {
      if (!c.lastKnownLocation && c.isVerified && c.id !== '1') {
        return {
          ...c,
          lastKnownLocation: {
            lat: location.lat + (Math.random() - 0.5) * 0.01,
            lng: location.lng + (Math.random() - 0.5) * 0.01,
            timestamp: Date.now()
          }
        };
      }
      return c;
    }));

    const interval = setInterval(() => {
      setContacts(prev => prev.map(c => {
        // Only simulate movement for verified personal contacts
        if (c.lastKnownLocation && c.isVerified && c.id !== '1') {
          return {
            ...c,
            lastKnownLocation: {
              lat: c.lastKnownLocation.lat + (Math.random() - 0.5) * 0.0005,
              lng: c.lastKnownLocation.lng + (Math.random() - 0.5) * 0.0005,
              timestamp: Date.now()
            }
          };
        }
        return c;
      }));
    }, 3000);

    return () => clearInterval(interval);
  }, [location === null]); // Run once we have a location to anchor neighbors

  useEffect(() => {
    if (!navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
      },
      (err) => console.error("Location error:", err),
      { enableHighAccuracy: true }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Check for sharing expiration
  useEffect(() => {
    if (!sharingState.isActive || !sharingState.expiresAt) return;

    const interval = setInterval(() => {
      if (Date.now() > (sharingState.expiresAt as number)) {
        setSharingState({ isActive: false, sharedWithIds: [], expiresAt: null });
        if (window.navigator.vibrate) window.navigator.vibrate(200);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [sharingState]);

  const triggerSOS = useCallback(() => {
    setIsSOSActive(true);
    console.log("SOS TRIGGERED! Alerts sent to:", contacts.filter(c => c.isEmergency && c.isVerified));
    
    if (window.navigator.vibrate) {
      window.navigator.vibrate([500, 200, 500, 200, 500]);
    }
  }, [contacts]);

  const handleLogin = (userData: User) => {
    setUser(userData);
    setMode(AppMode.MAP);
  };

  const handleLogout = () => {
    setUser(null);
    setMode(AppMode.AUTH);
  };

  if (mode === AppMode.AUTH && !user) {
    return <Auth onLogin={handleLogin} />;
  }

  if (mode === AppMode.AUTH && user) {
    setMode(AppMode.MAP);
  }

  return (
    <div className={`flex flex-col h-screen relative overflow-hidden transition-colors duration-300 ${isDarkMode ? 'dark bg-slate-950' : 'bg-slate-50'}`}>
      <header className="bg-white dark:bg-slate-900 px-4 pt-[calc(0.75rem+var(--sat))] pb-3 shadow-sm z-10 flex justify-between items-center shrink-0 border-b border-slate-100 dark:border-slate-800 transition-colors">
        <div className="flex items-center gap-3">
          <div className="bg-slate-900 dark:bg-red-600 p-1.5 rounded-xl shadow-md transition-colors">
            <AeroIcon className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-base font-black text-slate-800 dark:text-slate-100 tracking-[0.1em] uppercase">
            AERO<span className="text-red-600">ABANTU</span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {sharingState.isActive && (
            <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1.5 rounded-full border border-emerald-100 dark:border-emerald-800 shadow-sm">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[8px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest">Live Sharing</span>
            </div>
          )}
          {isAILitening && (
            <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-900/30 px-3 py-1.5 rounded-full border border-blue-100 dark:border-blue-800 shadow-sm">
              <div className="flex gap-0.5 items-center h-2">
                <div className="w-0.5 h-full bg-blue-400 animate-[bounce_0.6s_infinite]" />
                <div className="w-0.5 h-3 bg-blue-500 animate-[bounce_0.8s_infinite]" />
              </div>
              <span className="text-[8px] font-black text-blue-700 dark:text-blue-400 uppercase tracking-widest">Guardian</span>
            </div>
          )}
          
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            {isDarkMode ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 9H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1 relative overflow-hidden">
        {mode === AppMode.MAP && (
          <div className="h-full w-full">
            <MapView 
              userLocation={location} 
              contacts={contacts} 
              isDarkMode={isDarkMode} 
              sharingState={sharingState}
              setSharingState={setSharingState}
            />
            <div className="absolute bottom-[calc(6rem+var(--sab))] right-4 z-20">
              <SOSButton onTrigger={triggerSOS} />
            </div>
          </div>
        )}

        {mode === AppMode.CONTACTS && (
          <div className="h-full overflow-y-auto bg-white dark:bg-slate-950 p-4 pb-32 transition-colors">
            <ContactsList contacts={contacts} setContacts={setContacts} />
          </div>
        )}

        {mode === AppMode.AI_SETTINGS && (
          <div className="h-full overflow-y-auto bg-white dark:bg-slate-950 p-4 pb-32 transition-colors">
            <AISettings 
              isListening={isAILitening} 
              setIsListening={setIsAIListening} 
              onSOSDetected={triggerSOS} 
              user={user}
            />
          </div>
        )}

        {mode === AppMode.PROFILE && (
          <div className="h-full overflow-y-auto bg-white dark:bg-slate-950 p-4 pb-32 transition-colors">
            <Profile 
              user={user} 
              setUser={setUser} 
              onLogout={handleLogout} 
            />
          </div>
        )}
      </main>

      <Navigation activeMode={mode} setMode={setMode} isDarkMode={isDarkMode} />
      {isSOSActive && <AlertModal onClose={() => setIsSOSActive(false)} />}
      <Analytics />
    </div>
  );
};

export default App;
