"use client";

import * as React from "react";
import { Mic, MicOff } from "lucide-react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

export function formatSpeechError(errorCode: string): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Allow mic access in browser settings or type your request below.";
    case "no-speech":
      return "No speech detected. Try speaking clearly or type directly into the box.";
    case "audio-capture":
      return "No active microphone detected on this device. Use text input instead.";
    case "network":
      return "Speech recognition network error. You can type or retry shortly.";
    default:
      return "Voice input stopped unexpectedly. You can edit text or try again.";
  }
}

export interface VoiceInputControlProps {
  disabled?: boolean;
  onTranscriptChange: (transcript: string) => void;
}

export function VoiceInputControl({
  disabled = false,
  onTranscriptChange,
}: VoiceInputControlProps) {
  const [supported, setSupported] = React.useState<boolean | null>(null);
  const [listening, setListening] = React.useState(false);
  const [lang, setLang] = React.useState<"en-IN" | "hi-IN">("en-IN");
  const [voiceMessage, setVoiceMessage] = React.useState<string | null>(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(null);

  React.useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructorLike;
      webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    setSupported(Boolean(Ctor));

    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Safe cleanup
      }
      recognitionRef.current = null;
    };
  }, []);

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error if already stopped
    }
    setListening(false);
  }

  function startListening() {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructorLike;
      webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      setSupported(false);
      setVoiceMessage("Voice recognition is not supported in this browser. Type your order instead.");
      return;
    }

    setVoiceMessage(null);
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const alt = res?.[0];
        if (alt?.transcript) {
          combined += (combined ? " " : "") + alt.transcript.trim();
        }
      }
      if (combined) {
        onTranscriptChange(combined);
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      setVoiceMessage(formatSpeechError(event.error));
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setVoiceMessage("Unable to start microphone capture. Please use text input.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="voice-locale-select">
        Voice recognition language
      </label>
      <select
        id="voice-locale-select"
        value={lang}
        disabled={disabled || listening || supported === false}
        onChange={(e) => setLang(e.target.value as "en-IN" | "hi-IN")}
        aria-label="Voice input language"
        className="min-h-11 rounded-xl border border-border-hairline bg-surface-subtle/80 px-2.5 font-mono text-xs text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary disabled:opacity-50"
      >
        <option value="en-IN">EN / Hinglish</option>
        <option value="hi-IN">हिन्दी (HI)</option>
      </select>

      <button
        type="button"
        disabled={disabled || supported === false}
        aria-pressed={listening}
        aria-label={
          listening
            ? "Stop voice dictation"
            : supported === false
              ? "Voice input unavailable in this browser"
              : "Start voice dictation (fills editable text box)"
        }
        title={
          supported === false
            ? "Web Speech API unavailable in this browser — use text input"
            : "Dictate in English, Hinglish, or Hindi; review text before sending"
        }
        onClick={() => (listening ? stopListening() : startListening())}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary disabled:cursor-not-allowed disabled:opacity-45 ${
          listening
            ? "border-accent-coral bg-accent-coral/15 text-accent-coral"
            : "glass-pill text-ink-primary hover:border-accent-primary/60"
        }`}
      >
        {listening ? (
          <>
            <MicOff className="h-4 w-4 animate-pulse" aria-hidden="true" />
            <span>Stop</span>
          </>
        ) : (
          <>
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Voice</span>
          </>
        )}
      </button>

      {supported === false ? (
        <span className="sr-only">
          Voice input is unsupported in this browser. Text input remains active.
        </span>
      ) : null}

      {voiceMessage ? (
        <p role="status" className="w-full text-[11px] text-safety-warn">
          {voiceMessage}
        </p>
      ) : listening ? (
        <p role="status" className="w-full font-mono text-[11px] text-accent-primary">
          Listening ({lang})… Review &amp; edit transcript below before clicking Send.
        </p>
      ) : null}
    </div>
  );
}
