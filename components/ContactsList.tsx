
import React, { useState, useEffect } from 'react';
import { Contact } from '../types';

interface VerificationEmail {
  id: string;
  contactId: string;
  recipientName: string;
  recipientEmail: string;
  url: string;
  sentAt: number;
}

interface ContactsListProps {
  contacts: Contact[];
  setContacts: React.Dispatch<React.SetStateAction<Contact[]>>;
}

const ContactsList: React.FC<ContactsListProps> = ({ contacts, setContacts }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  
  // Simulation State: The "Outbox" of sent verification emails
  const [sentEmails, setSentEmails] = useState<VerificationEmail[]>([]);

  const generateVerificationEmail = (contact: Contact) => {
    const token = Math.random().toString(36).substr(2, 12).toUpperCase();
    const newMail: VerificationEmail = {
      id: Math.random().toString(36).substr(2, 9),
      contactId: contact.id,
      recipientName: contact.name,
      recipientEmail: contact.email,
      url: `https://aeroabantu.com/verify?token=${token}`,
      sentAt: Date.now()
    };
    setSentEmails(prev => [newMail, ...prev].slice(0, 5));
  };

  const addContact = () => {
    if (!newName || !newPhone || !newEmail) return;
    const newContact: Contact = {
      id: Math.random().toString(36).substr(2, 9),
      name: newName,
      phone: newPhone,
      email: newEmail,
      isEmergency: true,
      isVerified: false
    };
    
    setContacts([...contacts, newContact]);
    generateVerificationEmail(newContact);
    
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setIsAdding(false);
  };

  const removeContact = (id: string) => {
    setContacts(contacts.filter(c => c.id !== id));
    setSentEmails(prev => prev.filter(email => email.contactId !== id));
  };

  const simulateResend = (id: string) => {
    const contact = contacts.find(c => c.id === id);
    if (!contact) return;
    
    setVerifyingId(id);
    setTimeout(() => {
      setVerifyingId(null);
      generateVerificationEmail(contact);
      if (window.navigator.vibrate) window.navigator.vibrate(20);
    }, 1000);
  };

  const handleLinkClick = async (email: VerificationEmail) => {
    // Simulate API Call delay
    setVerifyingId(email.contactId);
    
    await new Promise(resolve => setTimeout(resolve, 800));
    
    setContacts(prev => prev.map(c => 
      c.id === email.contactId ? { ...c, isVerified: true } : c
    ));
    
    setSentEmails(prev => prev.filter(e => e.id !== email.id));
    setVerifyingId(null);
    
    if (window.navigator.vibrate) window.navigator.vibrate([30, 30, 30]);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Circle of Safety</h2>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-slate-900 dark:bg-red-600 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-lg active:scale-95 transition-all"
        >
          Add Contact
        </button>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-2xl p-4 flex gap-3">
        <svg className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="text-[10px] text-blue-700 dark:text-blue-300 font-medium leading-relaxed">
          Contacts must verify their email to receive alerts. We send a secure confirmation link whenever you add a new person to your circle.
        </p>
      </div>

      {isAdding && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 animate-in slide-in-from-top duration-300 shadow-xl">
          <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">New Protector</h3>
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-slate-400 px-1">Full Name</label>
            <input 
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-red-600 outline-none text-slate-800 dark:text-slate-100"
              placeholder="e.g. John Doe"
            />
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-400 px-1">Phone Number</label>
              <input 
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-red-600 outline-none text-slate-800 dark:text-slate-100"
                placeholder="+27..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-400 px-1">Email Address</label>
              <input 
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-red-600 outline-none text-slate-800 dark:text-slate-100"
                placeholder="contact@aero.com"
              />
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button 
              onClick={addContact}
              className="flex-1 bg-red-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-red-700 active:scale-95 transition-all"
            >
              INVITE TO CIRCLE
            </button>
            <button 
              onClick={() => setIsAdding(false)}
              className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold py-4 rounded-2xl"
            >
              CANCEL
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {contacts.map(contact => (
          <div key={contact.id} className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-5 shadow-sm transition-all hover:shadow-md">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400 dark:text-slate-500 font-black text-xl border border-slate-100 dark:border-slate-700">
                  {contact.name[0]}
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg leading-tight">{contact.name}</h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mb-1">{contact.email}</p>
                  
                  {contact.isVerified ? (
                    <div className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-800/50">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 4.946-2.597 9.3-6.505 11.777a.75.75 0 01-.83 0C6.596 16.3 4 11.947 4 7c0-.68.056-1.35.166-2.001zm6.54 5.03a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.06 0l4.5-4.5a.75.75 0 00-1.06-1.06L10 11.19l-1.294-1.293z" clipRule="evenodd" />
                      </svg>
                      <span className="text-[9px] font-black uppercase tracking-wider">Verified Protector</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-100 dark:border-amber-800/50 animate-pulse">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625l6.28-10.875zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="text-[9px] font-black uppercase tracking-wider">Pending Verification</span>
                    </div>
                  )}
                </div>
              </div>
              <button 
                onClick={() => removeContact(contact.id)}
                className="p-2 text-slate-300 hover:text-red-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>

            {!contact.isVerified && (
              <div className="mt-2">
                <button 
                  onClick={() => simulateResend(contact.id)}
                  disabled={verifyingId === contact.id}
                  className="w-full bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-black py-2.5 rounded-xl border border-slate-100 dark:border-slate-700 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {verifyingId === contact.id ? (
                    <div className="w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  )}
                  RESEND VERIFICATION EMAIL
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Simulated Email Inbox Section */}
      {sentEmails.length > 0 && (
        <div className="mt-12 space-y-4 animate-in fade-in slide-in-from-bottom duration-700">
          <div className="flex items-center justify-between px-1">
            <h4 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Simulated System Outbox</h4>
            <div className="flex gap-1">
               <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
               <span className="text-[8px] font-bold text-slate-400">Live Simulation</span>
            </div>
          </div>
          
          <div className="space-y-3">
            {sentEmails.map(email => (
              <div key={email.id} className="bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <div className="bg-white dark:bg-slate-800 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <svg className="w-3.5 h-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-800 dark:text-slate-100">Verification Sent to {email.recipientName}</p>
                      <p className="text-[9px] text-slate-400">{new Date(email.sentAt).toLocaleTimeString()}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-white dark:bg-black/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                   <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2 leading-relaxed italic">
                     "Hi {email.recipientName}, please confirm you're willing to be an emergency contact for AeroAbantu..."
                   </p>
                   <button 
                     onClick={() => handleLinkClick(email)}
                     disabled={verifyingId === email.contactId}
                     className="text-[10px] font-black text-blue-600 dark:text-blue-400 underline decoration-blue-500/30 underline-offset-4 hover:text-blue-700 transition-colors disabled:opacity-30"
                   >
                     {verifyingId === email.contactId ? 'PROCESSING...' : `CLICK TO SIMULATE: ${email.url}`}
                   </button>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[8px] text-center text-slate-400 dark:text-slate-600 font-bold uppercase tracking-tighter">
            Developers only: This outbox simulates the external email action.
          </p>
        </div>
      )}
    </div>
  );
};

export default ContactsList;
