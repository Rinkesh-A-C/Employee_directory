export type DirectorySoundEvent = 'add' | 'update' | 'delete' | 'unlock' | 'passwordSet' | 'error';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playToneSequence(notes: Array<{ freq: number; delay: number; duration: number; type?: OscillatorType }>) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type ?? 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(0.14, now + note.delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.duration + 0.02);
  }
}

export function playChime(event: DirectorySoundEvent): void {
  try {
    switch (event) {
      case 'add':
        playToneSequence([
          { freq: 523.25, delay: 0, duration: 0.14, type: 'triangle' },
          { freq: 659.25, delay: 0.09, duration: 0.14, type: 'triangle' },
          { freq: 783.99, delay: 0.18, duration: 0.24, type: 'triangle' },
        ]);
        break;
      case 'update':
        playToneSequence([
          { freq: 587.33, delay: 0, duration: 0.13, type: 'triangle' },
          { freq: 880.0, delay: 0.1, duration: 0.22, type: 'triangle' },
        ]);
        break;
      case 'delete':
        playToneSequence([
          { freq: 523.25, delay: 0, duration: 0.13, type: 'sine' },
          { freq: 392.0, delay: 0.1, duration: 0.22, type: 'sine' },
        ]);
        break;
      case 'unlock':
      case 'passwordSet':
        playToneSequence([
          { freq: 659.25, delay: 0, duration: 0.11, type: 'triangle' },
          { freq: 987.77, delay: 0.09, duration: 0.2, type: 'triangle' },
        ]);
        break;
      case 'error':
        playToneSequence([
          { freq: 260, delay: 0, duration: 0.14, type: 'sine' },
          { freq: 220, delay: 0.12, duration: 0.18, type: 'sine' },
        ]);
        break;
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function speakAnnouncement(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    utterance.pitch = 1.0;
    utterance.volume = 0.9;

    const voices = synth.getVoices();
    const preferred = voices.find(
      (v) => v.lang.startsWith('en') && (v.localService || v.default),
    );
    if (preferred) {
      utterance.voice = preferred;
    }

    synth.speak(utterance);
  } catch {
    // Ignore speech synthesis errors in restricted environments
  }
}

export function announceDirectoryEvent(
  event: DirectorySoundEvent,
  enabled: boolean,
  detailName?: string,
): void {
  if (!enabled) return;
  playChime(event);

  const label = detailName?.trim();
  switch (event) {
    case 'add':
      speakAnnouncement(label ? `Employee added. ${label}` : 'Employee added');
      break;
    case 'update':
      speakAnnouncement(label ? `Employee updated. ${label}` : 'Employee updated');
      break;
    case 'delete':
      speakAnnouncement(label ? `Employee deleted. ${label}` : 'Employee deleted');
      break;
    case 'unlock':
      speakAnnouncement('Admin access unlocked');
      break;
    case 'passwordSet':
      speakAnnouncement('Admin password saved');
      break;
    case 'error':
      break;
  }
}

export function playCameraShutter(): void {
  try {
    playToneSequence([
      { freq: 1100, delay: 0, duration: 0.04, type: 'triangle' },
      { freq: 840, delay: 0.045, duration: 0.06, type: 'sine' },
    ]);
  } catch {
    // Ignore audio errors
  }
}
