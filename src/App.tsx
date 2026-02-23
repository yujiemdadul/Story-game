/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality } from "@google/genai";
import { Mic, MicOff, Volume2, Sparkles, Trees, Compass, ScrollText } from 'lucide-react';
import { AudioRecorder, AudioStreamer } from './services/audioService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SYSTEM_INSTRUCTION = `আপনি একজন দক্ষ গেম মাস্টার। আপনি একটি রহস্যময় জঙ্গলের অ্যাডভেঞ্চার গেম পরিচালনা করছেন। 
ব্যবহারকারী একটি রহস্যময় জঙ্গলে প্রবেশ করেছেন। আপনার কাজ হলো গল্পটি বর্ণনা করা এবং ব্যবহারকারীর সিদ্ধান্তের ভিত্তিতে গল্পটি এগিয়ে নিয়ে যাওয়া।

গেমের নিয়মাবলী:
১. সবসময় বাংলায় কথা বলুন।
২. আপনার বর্ণনা হতে হবে রোমাঞ্চকর এবং রহস্যময়।
৩. ব্যবহারকারীকে মাঝে মাঝে প্রশ্ন করুন যাতে সে সিদ্ধান্ত নিতে পারে (যেমন: "আপনি কি বামে যাবেন নাকি ডানে?")।
৪. ব্যবহারকারীর কথা মনোযোগ দিয়ে শুনুন এবং সেই অনুযায়ী প্রতিক্রিয়া জানান।
৫. গল্পটি শুরু করুন এভাবে: "আপনি একটি রহস্যময় জঙ্গলে প্রবেশ করেছেন। আপনি সামনে দুইটা পথ দেখতে পাচ্ছেন: বাম দিকের পথ এবং ডান দিকের পথ। আপনি কোন পথে যাবেন?"`;

export default function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const audioStreamerRef = useRef<AudioStreamer | null>(null);
  const sessionRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [transcript]);

  const handleAudioData = useCallback((base64Data: string) => {
    if (sessionRef.current) {
      sessionRef.current.sendRealtimeInput({
        media: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
      });
    }
  }, []);

  const startSession = async () => {
    if (isConnecting) return;
    setIsConnecting(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      audioStreamerRef.current = new AudioStreamer(24000);
      await audioStreamerRef.current.start();

      audioRecorderRef.current = new AudioRecorder(handleAudioData);

      const session = await ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-09-2025",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: SYSTEM_INSTRUCTION,
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: async () => {
            setIsConnected(true);
            setIsConnecting(false);
            await audioRecorderRef.current?.start();
            console.log("Session opened");
          },
          onmessage: async (message) => {
            // Handle audio output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
              setIsSpeaking(true);
              audioStreamerRef.current?.addChunk(base64Audio);
              // Reset speaking state after a while or via a better mechanism if available
              setTimeout(() => setIsSpeaking(false), 2000); 
            }

            // Handle transcriptions
            if (message.serverContent?.modelTurn?.parts?.[0]?.text) {
                const text = message.serverContent.modelTurn.parts[0].text;
                setTranscript(prev => [...prev, `গেম মাস্টার: ${text}`]);
            }
            
            if (message.serverContent?.interrupted) {
              console.log("Interrupted");
              // In a real app, we'd stop the current audio playback here
            }
          },
          onclose: () => {
            stopSession();
          },
          onerror: (error) => {
            console.error("Live API Error:", error);
            stopSession();
          }
        }
      });

      sessionRef.current = session;
    } catch (error) {
      console.error("Failed to start session:", error);
      setIsConnecting(false);
    }
  };

  const stopSession = () => {
    setIsConnected(false);
    setIsConnecting(false);
    audioRecorderRef.current?.stop();
    audioStreamerRef.current?.stop();
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0502] text-[#e0d8d0] font-serif selection:bg-[#ff4e00]/30 overflow-hidden relative">
      {/* Atmospheric Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[120%] h-[120%] opacity-40 blur-[100px] bg-[radial-gradient(circle_at_50%_30%,#3a1510_0%,transparent_60%),radial-gradient(circle_at_10%_80%,#ff4e00_0%,transparent_50%)]" />
        <div className="absolute inset-0 bg-[url('https://picsum.photos/seed/forest/1920/1080?blur=10')] bg-cover bg-center opacity-10 mix-blend-overlay" />
      </div>

      <main className="relative z-10 max-w-4xl mx-auto h-screen flex flex-col p-6 md:p-12">
        {/* Header */}
        <header className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full border border-[#ff4e00]/30 flex items-center justify-center bg-[#ff4e00]/5">
              <Trees className="text-[#ff4e00] w-6 h-6" />
            </div>
            <div>
              <h1 className="text-3xl font-light tracking-tight text-white">অরণ্যের রহস্য</h1>
              <p className="text-xs uppercase tracking-[0.2em] text-[#ff4e00]/70 font-sans font-semibold">Mystery of the Forest</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className={cn(
              "px-3 py-1 rounded-full text-[10px] uppercase tracking-widest font-sans font-bold border transition-all duration-500",
              isConnected 
                ? "bg-[#ff4e00]/10 border-[#ff4e00]/50 text-[#ff4e00] animate-pulse" 
                : "bg-white/5 border-white/10 text-white/40"
            )}>
              {isConnected ? "Live Session Active" : "Disconnected"}
            </div>
          </div>
        </header>

        {/* Game Viewport */}
        <div className="flex-1 relative mb-8 group">
          <div className="absolute inset-0 bg-white/5 backdrop-blur-3xl rounded-[40px] border border-white/10 shadow-2xl overflow-hidden flex flex-col">
            {/* Transcript Area */}
            <div className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide mask-gradient">
              {transcript.length === 0 && !isConnected && (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-6 opacity-60">
                  <Compass className="w-16 h-16 text-[#ff4e00]/40 animate-spin-slow" />
                  <div className="space-y-2">
                    <h2 className="text-2xl font-light italic">অ্যাডভেঞ্চার শুরু করতে প্রস্তুত?</h2>
                    <p className="text-sm font-sans max-w-xs mx-auto text-[#e0d8d0]/60">
                      আপনার মাইক্রোফোন ব্যবহার করে গেম মাস্টারের সাথে কথা বলুন এবং রহস্যময় জঙ্গলের গভীরে প্রবেশ করুন।
                    </p>
                  </div>
                </div>
              )}
              
              {transcript.map((line, i) => (
                <div 
                  key={i} 
                  className={cn(
                    "text-xl leading-relaxed animate-in fade-in slide-in-from-bottom-4 duration-700",
                    line.startsWith("গেম মাস্টার") ? "text-white italic" : "text-[#ff4e00]/80 font-sans font-medium"
                  )}
                >
                  {line}
                </div>
              ))}
              <div ref={transcriptEndRef} />
            </div>

            {/* Visualizer / Status */}
            <div className="h-24 border-t border-white/5 flex items-center justify-between px-10 bg-black/20">
              <div className="flex items-center gap-4">
                <div className="flex gap-1 items-end h-6">
                  {[...Array(5)].map((_, i) => (
                    <div 
                      key={i} 
                      className={cn(
                        "w-1 bg-[#ff4e00] rounded-full transition-all duration-300",
                        isSpeaking ? "animate-bounce" : "h-1 opacity-30"
                      )} 
                      style={{ 
                        height: isSpeaking ? `${Math.random() * 100 + 20}%` : '4px',
                        animationDelay: `${i * 0.1}s` 
                      }}
                    />
                  ))}
                </div>
                <span className="text-[10px] uppercase tracking-widest font-sans font-bold text-white/40">
                  {isSpeaking ? "গেম মাস্টার কথা বলছেন..." : isConnected ? "আপনার কথা শোনা হচ্ছে..." : "অপেক্ষা করা হচ্ছে"}
                </span>
              </div>

              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 text-white/40">
                  <Volume2 className="w-4 h-4" />
                  <div className="w-24 h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="w-2/3 h-full bg-[#ff4e00]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Decorative Elements */}
          <div className="absolute -top-4 -right-4 w-24 h-24 bg-[#ff4e00]/20 blur-3xl rounded-full pointer-events-none" />
          <div className="absolute -bottom-4 -left-4 w-32 h-32 bg-[#3a1510]/40 blur-3xl rounded-full pointer-events-none" />
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-6">
          <button
            onClick={isConnected ? stopSession : startSession}
            disabled={isConnecting}
            className={cn(
              "group relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500 transform active:scale-95",
              isConnected 
                ? "bg-[#ff4e00] shadow-[0_0_50px_rgba(255,78,0,0.4)]" 
                : "bg-white/10 hover:bg-white/20 border border-white/20"
            )}
          >
            {isConnecting ? (
              <Sparkles className="w-8 h-8 text-white animate-spin" />
            ) : isConnected ? (
              <MicOff className="w-8 h-8 text-white" />
            ) : (
              <Mic className="w-8 h-8 text-white group-hover:scale-110 transition-transform" />
            )}
            
            {/* Ring Animation */}
            {isConnected && (
              <div className="absolute inset-0 rounded-full border-2 border-[#ff4e00] animate-ping opacity-20" />
            )}
          </button>
          
          <div className="text-center">
            <p className="text-sm font-sans text-white/60">
              {isConnected ? "সেশন বন্ধ করতে ক্লিক করুন" : "অ্যাডভেঞ্চার শুরু করতে ক্লিক করুন"}
            </p>
            <p className="text-[10px] uppercase tracking-[0.3em] font-sans font-bold text-[#ff4e00]/50 mt-2">
              Voice Guided Experience
            </p>
          </div>
        </div>
      </main>

      {/* Floating Icons */}
      <div className="fixed bottom-12 right-12 opacity-10 pointer-events-none">
        <ScrollText className="w-64 h-64 rotate-12" />
      </div>
      
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 20s linear infinite;
        }
        .mask-gradient {
          mask-image: linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%);
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}} />
    </div>
  );
}
