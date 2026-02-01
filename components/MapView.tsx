
import React, { useEffect, useRef, useState } from 'react';
import { Contact, LiveSharingState } from '../types';

interface MapViewProps {
  userLocation: { lat: number; lng: number } | null;
  contacts: Contact[];
  isDarkMode: boolean;
  sharingState: LiveSharingState;
  setSharingState: React.Dispatch<React.SetStateAction<LiveSharingState>>;
}

const MapView: React.FC<MapViewProps> = ({ 
  userLocation, 
  contacts, 
  isDarkMode, 
  sharingState, 
  setSharingState 
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  
  const [isSharingModalOpen, setIsSharingModalOpen] = useState(false);
  const [isLiveCirclesOpen, setIsLiveCirclesOpen] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [sharingDuration, setSharingDuration] = useState<number | null>(60); // minutes, null for 'Until I stop'

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    mapRef.current = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false
    }).setView([0, 0], 2);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(mapRef.current);

    const userIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `<div class="w-6 h-6 bg-blue-500 rounded-full border-2 border-white shadow-lg relative">
               <div class="absolute inset-0 bg-blue-400 rounded-full animate-ping opacity-25"></div>
             </div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    markersRef.current['user'] = L.marker([0, 0], { icon: userIcon }).addTo(mapRef.current);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !userLocation) return;
    const L = (window as any).L;

    // Only set view once or when manually focusing
    // Initial zoom
    if (mapRef.current.getZoom() < 3) {
      mapRef.current.setView([userLocation.lat, userLocation.lng], 15);
    }
    
    markersRef.current['user'].setLatLng([userLocation.lat, userLocation.lng]);
    
    contacts.forEach(contact => {
      if (contact.lastKnownLocation) {
        const contactId = `contact-${contact.id}`;
        if (markersRef.current[contactId]) {
          markersRef.current[contactId].setLatLng([contact.lastKnownLocation.lat, contact.lastKnownLocation.lng]);
        } else {
          const contactIcon = L.divIcon({
            className: 'contact-icon',
            html: `<div class="flex flex-col-reverse items-center">
                    <div class="relative">
                      <div class="w-10 h-10 bg-slate-900 rounded-full border-2 border-white shadow-lg overflow-hidden flex items-center justify-center text-white text-[12px] font-bold">
                        ${contact.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      ${contact.isVerified ? '<div class="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full animate-pulse shadow-sm"></div>' : ''}
                    </div>
                    <div class="bg-slate-900/90 text-white px-2 py-0.5 rounded-full shadow-lg text-[9px] font-black mb-1 border border-white/20 whitespace-nowrap tracking-tighter uppercase">
                      ${contact.name}
                    </div>
                  </div>`,
            iconSize: [80, 70],
            iconAnchor: [40, 60]
          });
          markersRef.current[contactId] = L.marker(
            [contact.lastKnownLocation.lat, contact.lastKnownLocation.lng], 
            { icon: contactIcon }
          ).addTo(mapRef.current);
        }
      }
    });
  }, [userLocation, contacts]);

  const toggleContact = (id: string) => {
    setSelectedContactIds(prev => 
      prev.includes(id) ? prev.filter(cid => cid !== id) : [...prev, id]
    );
  };

  const handleStartSharing = () => {
    const expiresAt = sharingDuration ? Date.now() + sharingDuration * 60000 : null;
    setSharingState({
      isActive: true,
      sharedWithIds: selectedContactIds,
      expiresAt: expiresAt
    });
    setIsSharingModalOpen(false);
    if (window.navigator.vibrate) window.navigator.vibrate(50);
  };

  const handleStopSharing = () => {
    setSharingState({ isActive: false, sharedWithIds: [], expiresAt: null });
    if (window.navigator.vibrate) window.navigator.vibrate(50);
  };

  const focusOnContact = (contact: Contact) => {
    if (contact.lastKnownLocation && mapRef.current) {
      mapRef.current.setView([contact.lastKnownLocation.lat, contact.lastKnownLocation.lng], 17);
      setIsLiveCirclesOpen(false);
      if (window.navigator.vibrate) window.navigator.vibrate(30);
    }
  };

  const durationOptions = [
    { label: '15m', value: 15 },
    { label: '1h', value: 60 },
    { label: '8h', value: 480 },
    { label: 'Indefinite', value: null },
  ];

  const liveContacts = contacts.filter(c => c.lastKnownLocation && c.isVerified && c.id !== '1');

  return (
    <div className="h-full w-full relative overflow-hidden">
      <div ref={mapContainerRef} className="h-full w-full" />
      
      <div className="absolute top-4 left-4 right-4 z-[1000] space-y-3">
        {/* Search */}
        <div className="bg-white/90 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl shadow-xl flex items-center px-4 py-3 border border-white/50 dark:border-slate-800 transition-all">
          <svg className="w-5 h-5 text-slate-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input 
            type="text" 
            placeholder="Search places or contacts..." 
            className="bg-transparent border-none outline-none flex-1 text-slate-700 dark:text-slate-100 text-sm placeholder-slate-400"
          />
        </div>

        {/* Quick Actions */}
        <div className="flex gap-2">
          {sharingState.isActive ? (
            <button 
              onClick={handleStopSharing}
              className="flex items-center gap-2 bg-red-600 text-white px-4 py-2.5 rounded-full shadow-lg font-black text-[10px] uppercase tracking-wider animate-in fade-in slide-in-from-left"
            >
              <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
              STOP SHARING
            </button>
          ) : (
            <button 
              onClick={() => setIsSharingModalOpen(true)}
              className="flex items-center gap-2 bg-white dark:bg-slate-900 dark:text-white px-4 py-2.5 rounded-full shadow-lg font-black text-[10px] uppercase tracking-wider border border-slate-100 dark:border-slate-800"
            >
              <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              SHARE LIVE LOCATION
            </button>
          )}

          <button 
            onClick={() => setIsLiveCirclesOpen(true)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg font-black text-[10px] uppercase tracking-wider border transition-all ${
              liveContacts.length > 0 
              ? 'bg-blue-600 text-white border-blue-500' 
              : 'bg-white dark:bg-slate-900 dark:text-white border-slate-100 dark:border-slate-800 opacity-60'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            LIVE CIRCLES {liveContacts.length > 0 && `(${liveContacts.length})`}
          </button>
        </div>
      </div>

      {/* Sharing Modal */}
      {isSharingModalOpen && (
        <div className="fixed inset-0 z-[2000] flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsSharingModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-950 rounded-t-[2.5rem] sm:rounded-[2.5rem] p-6 shadow-2xl animate-in slide-in-from-bottom duration-500">
            <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mx-auto mb-6" />
            <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight mb-2">Live Location Sharing</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">Choose who can follow your journey in real-time.</p>
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest px-1">Duration</label>
                <div className="flex gap-2">
                  {durationOptions.map(opt => (
                    <button key={opt.label} onClick={() => setSharingDuration(opt.value)} className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${sharingDuration === opt.value ? 'bg-red-600 border-red-600 text-white shadow-lg' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'}`}>{opt.label}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest px-1">Share With</label>
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {contacts.filter(c => c.isVerified).map(contact => (
                    <button key={contact.id} onClick={() => toggleContact(contact.id)} className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all ${selectedContactIds.includes(contact.id) ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800'}`}>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center font-bold text-slate-400">{contact.name[0]}</div>
                        <div className="text-left">
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{contact.name}</p>
                          <p className="text-[10px] text-slate-500">{contact.phone}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={handleStartSharing} disabled={selectedContactIds.length === 0} className="w-full bg-slate-900 dark:bg-red-600 text-white py-4 rounded-2xl font-black shadow-xl active:scale-95 transition-all disabled:opacity-50">START LIVE SHARING</button>
            </div>
          </div>
        </div>
      )}

      {/* Live Circles Modal - VIEW OTHERS */}
      {isLiveCirclesOpen && (
        <div className="fixed inset-0 z-[2000] flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsLiveCirclesOpen(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-950 rounded-t-[2.5rem] sm:rounded-[2.5rem] p-6 shadow-2xl animate-in slide-in-from-bottom duration-500">
            <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full mx-auto mb-6" />
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">Active Live Circles</h3>
              <div className="flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 px-2 py-1 rounded-lg">
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
                <span className="text-[8px] font-black text-blue-600 dark:text-blue-400 uppercase">Live Now</span>
              </div>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">These contacts are currently sharing their live location with you.</p>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {liveContacts.length > 0 ? (
                liveContacts.map(contact => (
                  <button
                    key={contact.id}
                    onClick={() => focusOnContact(contact)}
                    className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl transition-all active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center font-bold text-slate-400 text-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                          {contact.name[0]}
                        </div>
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white dark:border-slate-950 rounded-full flex items-center justify-center">
                          <div className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
                        </div>
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">{contact.name}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Active Now</span>
                        </div>
                      </div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-2 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
                      <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </div>
                  </button>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-10 opacity-50">
                  <svg className="w-12 h-12 text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">No Active Shares from Circle</p>
                </div>
              )}
            </div>

            <button 
              onClick={() => setIsLiveCirclesOpen(false)}
              className="w-full mt-6 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 py-4 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all"
            >
              CLOSE
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapView;
