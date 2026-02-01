
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type, Blob } from '@google/genai';
import { User } from '../types';

interface AISettingsProps {
  isListening: boolean;
  setIsListening: (val: boolean) => void;
  onSOSDetected: () => void;
  user: User | null;
}

interface AIMessage {
  id: string;
  text: string;
  timestamp: number;
}

// Audio decoding helper following guideline examples
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Audio encoding helper following guideline examples
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Audio decoding helper following guideline examples
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Helper to create pcm blob for streaming
function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    // The supported audio MIME type is 'audio/pcm'.
    mimeType: 'audio/pcm;rate=16000',
  };
}

const AISettings: React.FC<AISettingsProps> = ({ isListening, setIsListening, onSOSDetected, user }) => {
  const [secretPhrase, setSecretPhrase] = useState('Help AeroAbantu');
  const [debugLog, setDebugLog] = useState<string[]>([]);
  const [aiMessages, setAiMessages] = useState<AIMessage[]>([]);
  const [isTrainingMode, setIsTrainingMode] = useState(false);
  
  const audioContextInRef = useRef<AudioContext | null>(null);
  const audioContextOutRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionRef = useRef<any>(null);
  const currentTranscriptionRef = useRef<string>('');

  const log = (msg: string) => setDebugLog(prev => [msg, ...prev].slice(0, 5));

  const startListening = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const sosFunction: FunctionDeclaration = {
        name: 'triggerSOS',
        parameters: {
          type: Type.OBJECT,
          description: 'Trigger the emergency response alert system.',
          properties: {
            reason: { type: Type.STRING, description: 'Optional reason for triggering' }
          },
          required: []
        },
      };

      const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      audioContextInRef.current = inputAudioContext;
      audioContextOutRef.current = outputAudioContext;
      nextStartTimeRef.current = 0;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const currentTimeString = new Date().toLocaleTimeString();
      const userName = user?.name || "the user";

      const systemInstruction = isTrainingMode 
        ? `You are an AI Training Coach for AeroAbantu.
           Current Time: ${currentTimeString}.
           The user is in TRAINING MODE. They want to practice saying their secret phrase: "${secretPhrase}".
           
           YOUR GOAL:
           - Listen for the phrase.
           - When you hear it, call 'triggerSOS'. 
           - After the tool call, speak back to the user with encouraging feedback.
           - Rate their clarity and speed. For example: "Perfect, ${userName}! That was loud and clear. Recognition confidence is high." 
           - If they miss it or sound muffled, guide them to speak more clearly.
           - DO NOT trigger any real alerts. This is a drill.`
        : `You are an emergency listener for AeroAbantu, protecting ${userName}.
           Current Time: ${currentTimeString}.
           
           PHASE 1 (Silent Guardian):
           Monitor the user's environment in TOTAL SILENCE. Listen for:
           - The specific secret phrase "${secretPhrase}"
           - Screams for help, sounds of violence, or clear verbal indications of life-threatening danger.
           
           If detected, call the 'triggerSOS' function immediately.
           
           PHASE 2 (Reassurance & Guidance):
           ONLY after 'triggerSOS' has been executed, you are authorized to speak.
           - Transition to a calm, professional, and reassuring First Responder persona.
           - Acknowledge ${userName} by name.
           - State clearly that the SOS system has been activated and contacts are being notified.
           - Provide practical guidance: "Stay calm ${userName}, help is on the way. I am here with you. Try to find a safe space if possible."
           - Keep your audio responses brief and focused on comfort.
           
           CRITICAL: You must remain silent until the tool call is triggered. Do NOT speak until you have initiated the emergency protocol.`;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          },
          systemInstruction: systemInstruction,
          tools: [{ functionDeclarations: [sosFunction] }],
        },
        callbacks: {
          onopen: () => {
            log(isTrainingMode ? "Training Mode Activated" : "Guardian AI Activated");
            const source = inputAudioContext.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContext.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.toolCall) {
              for (const fc of message.toolCall.functionCalls) {
                if (fc.name === 'triggerSOS') {
                  if (isTrainingMode) {
                    log("Training trigger detected!");
                    sessionPromise.then(session => {
                      session.sendToolResponse({
                        functionResponses: {
                          id: fc.id,
                          name: fc.name,
                          response: { result: `Training Drill successful. AI now providing feedback to ${userName}.` }
                        }
                      });
                    });
                  } else {
                    log("AI DETECTED EMERGENCY!");
                    onSOSDetected();
                    sessionPromise.then(session => {
                      session.sendToolResponse({
                        functionResponses: {
                          id: fc.id,
                          name: fc.name,
                          response: { result: `SOS system activated for ${userName} at ${new Date().toLocaleTimeString()}. AI is now in Reassurance Mode.` }
                        }
                      });
                    });
                  }
                }
              }
            }

            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && audioContextOutRef.current) {
              const ctx = audioContextOutRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
            }

            if (message.serverContent?.outputTranscription) {
              currentTranscriptionRef.current += message.serverContent.outputTranscription.text;
            }

            if (message.serverContent?.turnComplete) {
              if (currentTranscriptionRef.current.trim()) {
                const newMsg: AIMessage = {
                  id: Math.random().toString(36).substr(2, 9),
                  text: currentTranscriptionRef.current.trim(),
                  timestamp: Date.now()
                };
                setAiMessages(prev => [newMsg, ...prev].slice(0, 10));
                currentTranscriptionRef.current = '';
              }
            }
          },
          onerror: (e) => log("Guardian AI Error: " + (e as any).message),
          onclose: () => log(isTrainingMode ? "Training Session Ended" : "Guardian AI deactivated")
        }
      });

      sessionRef.current = await sessionPromise;
      setIsListening(true);
    } catch (error) {
      console.error(error);
      log("Failed to start AI session");
    }
  };

  const stopListening = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (audioContextInRef.current) {
      audioContextInRef.current.close();
      audioContextInRef.current = null;
    }
    if (audioContextOutRef.current) {
      audioContextOutRef.current.close();
      audioContextOutRef.current = null;
    }
    setIsListening(false);
    log(isTrainingMode ? "Training stopped" : "Guardian AI stopped");
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">AI Protection</h2>
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          <button 
            onClick={() => !isListening && setIsTrainingMode(false)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${!isTrainingMode ? 'bg-white dark:bg-slate-900 shadow-sm text-red-600' : 'text-slate-500'}`}
            disabled={isListening}
          >
            Guardian
          </button>
          <button 
            onClick={() => !isListening && setIsTrainingMode(true)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${isTrainingMode ? 'bg-white dark:bg-slate-900 shadow-sm text-purple-600' : 'text-slate-500'}`}
            disabled={isListening}
          >
            Training
          </button>
        </div>
      </div>
      
      <div className={`
        border rounded-3xl p-6 text-white shadow-2xl relative overflow-hidden transition-all duration-500
        ${isTrainingMode 
          ? 'bg-purple-900 dark:bg-purple-950 border-purple-400/20' 
          : 'bg-slate-900 dark:bg-slate-900 border-slate-700'}
      `}>
        <div className="absolute top-0 right-0 p-4 opacity-10">
          {isTrainingMode ? (
            <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z" />
              <path d="M3.88 12.88L2 12v6c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-6l-1.88.88L12 17.3l-8.12-4.42z" />
            </svg>
          ) : (
            <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
              <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
            </svg>
          )}
        </div>

        <h3 className="text-xl font-black mb-2">
          {isTrainingMode ? 'Voice Training Drill' : 'Guardian Listener'}
        </h3>
        <p className="text-slate-300 text-sm mb-6 leading-relaxed">
          {isTrainingMode 
            ? 'Practice your trigger phrase to ensure the AI recognizes your voice perfectly. No real alerts will be sent.'
            : 'The AI stays silent until you trigger it. Once SOS is active, it will provide verbal reassurance and guidance.'}
        </p>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Secret Trigger Phrase</label>
            <input 
              value={secretPhrase}
              onChange={(e) => setSecretPhrase(e.target.value)}
              disabled={isListening}
              className={`w-full bg-black/30 border rounded-2xl px-4 py-3 text-sm focus:ring-2 outline-none disabled:opacity-50 transition-colors
                ${isTrainingMode ? 'border-purple-500/30 focus:ring-purple-500' : 'border-slate-700 focus:ring-blue-500'}
              `}
              placeholder="e.g. Help AeroAbantu"
            />
          </div>

          <button 
            onClick={isListening ? stopListening : startListening}
            className={`w-full py-4 rounded-2xl font-black transition-all shadow-xl flex items-center justify-center gap-2 
              ${isListening 
                ? 'bg-red-600 hover:bg-red-700 animate-pulse' 
                : isTrainingMode 
                  ? 'bg-purple-600 hover:bg-purple-700' 
                  : 'bg-blue-600 hover:bg-blue-700 dark:bg-red-600'
              }`}
          >
            {isListening ? (
              <>
                <div className="w-2 h-2 bg-white rounded-full" />
                {isTrainingMode ? 'END DRILL' : 'GUARDIAN ACTIVE'}
              </>
            ) : (
              isTrainingMode ? 'START TRAINING' : 'ACTIVATE GUARDIAN'
            )}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 px-1">
        <div className={`w-2 h-2 rounded-full animate-pulse ${isTrainingMode ? 'bg-purple-500' : 'bg-green-500'}`} />
        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
          {isTrainingMode ? 'Simulation' : 'Context Sync'}: {user?.name || 'Guest'} @ {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
        </span>
      </div>

      {aiMessages.length > 0 && (
        <div className="space-y-3 animate-in fade-in slide-in-from-bottom duration-500">
          <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">
            {isTrainingMode ? 'Coach Feedback' : 'AI Reassurance Messages'}
          </h4>
          <div className="space-y-2">
            {aiMessages.map((msg) => (
              <div key={msg.id} className={`p-4 rounded-2xl rounded-tl-none shadow-lg max-w-[90%] relative text-white 
                ${isTrainingMode ? 'bg-purple-600' : 'bg-blue-600 dark:bg-red-600'}`}>
                <p className="text-sm font-medium leading-relaxed">{msg.text}</p>
                <span className="text-[8px] opacity-60 absolute bottom-1 right-3">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 space-y-3 transition-colors">
        <h4 className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">System Activity</h4>
        <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-3 h-24 overflow-y-auto font-mono text-[10px] text-slate-600 dark:text-slate-400 space-y-1 transition-colors">
          {debugLog.length === 0 ? (
            <div className="text-slate-300 dark:text-slate-700 italic">No activity logs...</div>
          ) : (
            debugLog.map((l, i) => <div key={i}>{`> ${l}`}</div>)
          )}
        </div>
      </div>

      <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl transition-colors">
        <div className="flex gap-3">
          <svg className="w-5 h-5 text-slate-400 shrink-0" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
          </svg>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed italic">
            {isTrainingMode 
              ? 'Training mode helps calibrate the AI to your environment and vocal tone. Try practicing in different noisy conditions.'
              : 'AeroAbantu Guardian AI utilizes real-time speech processing. Stay in a well-lit network area for optimal response times.'}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AISettings;
