
import React, { useEffect, useState } from 'react';

interface AlertModalProps {
  onClose: () => void;
}

const AlertModal: React.FC<AlertModalProps> = ({ onClose }) => {
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-[100] bg-red-600 flex flex-col items-center justify-center p-8 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-red-500 via-red-600 to-red-800 opacity-50" />
      
      <div className="relative z-10 flex flex-col items-center text-center space-y-8 max-w-sm">
        <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center shadow-2xl animate-pulse">
          <svg className="w-20 h-20 text-red-600" fill="currentColor" viewBox="0 0 24 24">
            <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
          </svg>
        </div>

        <div className="space-y-2">
          <h2 className="text-4xl font-black text-white tracking-tighter uppercase leading-none">Emergency Triggered</h2>
          <p className="text-red-100 font-medium">Your circle has been notified and is receiving your live location.</p>
        </div>

        {countdown > 0 ? (
          <div className="space-y-4 w-full">
            <p className="text-white/80 text-sm font-bold">Alerting services in {countdown}s...</p>
            <button 
              onClick={onClose}
              className="w-full bg-white text-red-600 font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-transform"
            >
              CANCEL ALERT (I'M SAFE)
            </button>
          </div>
        ) : (
          <div className="space-y-4 w-full">
             <button 
              onClick={onClose}
              className="w-full bg-slate-900 text-white font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-transform"
            >
              DISMISS
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AlertModal;
