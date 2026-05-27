import React, { useState, useEffect, useRef } from 'react';
import { Music, Play, Download, Settings, Loader2, History, Trash2, Clock, Pause } from 'lucide-react';
import './index.css';

// Wave Visualizer Component
function WaveVisualizer({ audioUrl, isPlaying }) {
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const analyserRef = useRef(null);
  const animationIdRef = useRef(null);

  useEffect(() => {
    const setupAudioContext = async () => {
      if (!audioUrl) return;
      
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;

        const audio = new Audio(audioUrl);
        audio.crossOrigin = 'anonymous';
        audioRef.current = audio;

        const source = audioContext.createMediaElementAudioSource(audio);
        source.connect(analyser);
        analyser.connect(audioContext.destination);
      } catch (error) {
        console.log('Audio context setup skipped:', error);
      }
    };

    setupAudioContext();

    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
    };
  }, [audioUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analyserRef.current) return;

    const ctx = canvas.getContext('2d');
    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationIdRef.current = requestAnimationFrame(draw);

      analyserRef.current.getByteFrequencyData(dataArray);

      // Clear canvas
      ctx.fillStyle = 'rgba(13, 10, 21, 0.1)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw waves
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2;
      ctx.beginPath();

      const sliceWidth = (canvas.width * 1.0) / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      // Draw mirror waves
      ctx.strokeStyle = '#ec4899';
      ctx.beginPath();
      x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = canvas.height / 2 + (v * canvas.height) / 2;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    };

    if (isPlaying) {
      draw();
    }

    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
    };
  }, [isPlaying]);

  return <canvas ref={canvasRef} className="wave-visualizer" width={600} height={200} />;
}

function hashString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function midiToFrequency(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getStyleLabel(temp) {
  if (temp < 0.6) return '🔒 Strict & Classical';
  if (temp <= 1.0) return '⚖️ Balanced & Musical';
  if (temp <= 1.3) return '🎨 Creative & Adventurous';
  return '🌀 Avant-Garde & Chaotic';
}

function buildMelody(prompt, numNotes, temperature) {
  const seed = hashString(prompt + Date.now().toString());
  const rand = mulberry32(seed);
  const scale = prompt.toLowerCase().includes('minor') ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const rootMidi = 60 + Math.floor(rand() * 5);
  const notes = [];

  for (let i = 0; i < numNotes; i++) {
    if (rand() < 0.08 + (temperature - 1) * 0.1) {
      notes.push({ isRest: true, duration: 0.14 + rand() * 0.18 });
      continue;
    }

    const degree = scale[Math.floor(rand() * scale.length)];
    const octaveOffset = Math.floor(rand() * 2) * 12;
    const midi = rootMidi + degree + octaveOffset;
    const durationFactors = [0.15, 0.18, 0.22, 0.28, 0.34];
    const durationIndex = Math.min(durationFactors.length - 1, Math.floor(rand() * durationFactors.length));
    const duration = durationFactors[durationIndex] * (1 + (1 - temperature) * 0.3);

    notes.push({
      isRest: false,
      frequency: midiToFrequency(midi),
      duration: Math.max(0.12, duration)
    });
  }

  return notes;
}

function createWaveBlob(notes) {
  const sampleRate = 44100;
  const totalSamples = Math.ceil(notes.reduce((sum, note) => sum + note.duration, 0) * sampleRate) + 1;
  const buffer = new Float32Array(totalSamples);
  let offset = 0;

  function envelope(sampleIndex, noteSamples) {
    const t = sampleIndex / noteSamples;
    if (t < 0.08) return t / 0.08;
    if (t > 0.88) return (1 - t) / 0.12;
    return 1;
  }

  for (const note of notes) {
    const noteSamples = Math.ceil(note.duration * sampleRate);
    if (!note.isRest) {
      for (let i = 0; i < noteSamples; i++) {
        const t = i / sampleRate;
        const env = envelope(i, noteSamples);
        const freq = note.frequency;
        const harmonic = Math.sin(2 * Math.PI * freq * t) * 0.6;
        const overtone = Math.sin(2 * Math.PI * freq * 2 * t) * 0.25;
        const sub = Math.sin(2 * Math.PI * freq * 0.5 * t) * 0.15;
        buffer[offset + i] += (harmonic + overtone + sub) * env * 0.18;
      }
    }
    offset += noteSamples;
  }

  let maxSample = 0;
  for (let i = 0; i < totalSamples; i++) {
    maxSample = Math.max(maxSample, Math.abs(buffer[i]));
  }
  if (maxSample > 1) {
    for (let i = 0; i < totalSamples; i++) {
      buffer[i] /= maxSample;
    }
  }

  const wavBuffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(wavBuffer);

  function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i += 1) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  let offsetBytes = 44;
  for (let i = 0; i < totalSamples; i += 1, offsetBytes += 2) {
    const s = Math.max(-1, Math.min(1, buffer[i]));
    view.setInt16(offsetBytes, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

function writeVarLen(value) {
  const buffer = [];
  let val = value & 0xffffffff;
  let bytes = val & 0x7f;
  val >>= 7;
  while (val > 0) {
    buffer.unshift((bytes | 0x80) & 0xff);
    bytes = val & 0x7f;
    val >>= 7;
  }
  buffer.push(bytes & 0x7f);
  return buffer;
}

function createMidiBlob(notes, tempo = 120) {
  const ticksPerQuarter = 480;
  const events = [];
  let timeSeconds = 0;

  for (const note of notes) {
    const start = timeSeconds;
    const duration = note.duration || 0.2;
    if (!note.isRest) {
      const midi = Math.max(0, Math.min(127, Math.round(69 + 12 * Math.log2(note.frequency / 440))));
      events.push({ time: start, type: 'on', note: midi, vel: 80 });
      events.push({ time: start + duration, type: 'off', note: midi, vel: 64 });
    }
    timeSeconds += duration;
  }

  events.sort((a, b) => a.time - b.time);

  const trackBytes = [];

  // set tempo meta event
  const microsecondsPerQuarter = Math.round(60000000 / tempo);
  trackBytes.push(...writeVarLen(0));
  trackBytes.push(0xff, 0x51, 0x03);
  trackBytes.push((microsecondsPerQuarter >> 16) & 0xff, (microsecondsPerQuarter >> 8) & 0xff, microsecondsPerQuarter & 0xff);

  let lastTick = 0;
  for (const ev of events) {
    const tick = Math.round(ev.time * (ticksPerQuarter * tempo / 60));
    const delta = Math.max(0, tick - lastTick);
    trackBytes.push(...writeVarLen(delta));
    if (ev.type === 'on') {
      trackBytes.push(0x90, ev.note & 0x7f, ev.vel & 0x7f);
    } else {
      trackBytes.push(0x80, ev.note & 0x7f, ev.vel & 0x7f);
    }
    lastTick = tick;
  }

  // end of track
  trackBytes.push(...writeVarLen(0));
  trackBytes.push(0xff, 0x2f, 0x00);

  function write32(n) {
    return [(n >> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
  }

  function write16(n) {
    return [(n >> 8) & 0xff, n & 0xff];
  }

  const header = [];
  header.push(...[...Array.from('MThd').map(c => c.charCodeAt(0))]);
  header.push(...write32(6));
  header.push(...write16(0)); // format 0
  header.push(...write16(1)); // one track
  header.push(...write16(ticksPerQuarter));

  const trackHeader = [...Array.from('MTrk').map(c => c.charCodeAt(0))];
  trackHeader.push(...write32(trackBytes.length));

  const bytes = new Uint8Array([...header, ...trackHeader, ...trackBytes]);
  return new Blob([bytes], { type: 'audio/midi' });
}

function App() {
  const [prompt, setPrompt] = useState('Dreamy ambient piano');
  const [numNotes, setNumNotes] = useState(150);
  const [temperature, setTemperature] = useState(1.0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioUrlRef = useRef(null);
  const midiUrlRef = useRef(null);
  const playbackRef = useRef(null);

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      if (midiUrlRef.current) {
        URL.revokeObjectURL(midiUrlRef.current);
      }
    };
  }, []);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setResult(null);

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (midiUrlRef.current) {
      URL.revokeObjectURL(midiUrlRef.current);
      midiUrlRef.current = null;
    }

    try {
      const notes = buildMelody(prompt, numNotes, temperature);
      const audioBlob = createWaveBlob(notes);
      const audioUrl = URL.createObjectURL(audioBlob);
      audioUrlRef.current = audioUrl;

      const midiBlob = createMidiBlob(notes, 120);
      const midiUrl = URL.createObjectURL(midiBlob);
      midiUrlRef.current = midiUrl;

      const newResult = {
        id: Date.now().toString(),
        audio_url: audioUrl,
        midi_url: midiUrl,
        num_notes: numNotes,
        temperature,
        prompt,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + new Date().toLocaleDateString()
      };

      setResult(newResult);
      setHistory((prev) => [newResult, ...prev]);
    } finally {
      setIsGenerating(false);
    }
  };

  const clearHistory = () => {
    if (window.confirm('Clear composition history?')) {
      setHistory([]);
    }
  };

  return (
    <div>
      <div className="hero">
        <h1 className="gradient-text">AetherHarmonics</h1>
        <p className="subtitle">In-browser AI music prototype with live synthesis</p>

        <div className="status-badge ready">
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'currentColor', boxShadow: '0 0 8px currentColor' }} />
          System Status: Ready
        </div>
      </div>

      <div className="main-grid">
        <div className="glass-panel">
          <h2 className="panel-title">
            <Settings className="panel-title-icon" color="#a78bfa" />
            Parameters
          </h2>

          <div className="control-group">
            <label className="control-label">
              <span>Prompt / Mood</span>
              <span className="control-value">{prompt}</span>
            </label>
            <textarea
              rows={3}
              className="prompt-input"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. cinematic synth, gentle piano, driving arpeggio"
            />
          </div>

          <div className="control-group">
            <label className="control-label">
              <span>Sequence Length</span>
              <span className="control-value">{numNotes} notes</span>
            </label>
            <input
              type="range"
              min="50"
              max="400"
              step="10"
              value={numNotes}
              onChange={(e) => setNumNotes(parseInt(e.target.value, 10))}
              className="slider"
            />
          </div>

          <div className="control-group">
            <label className="control-label">
              <span>Creativity (Temp)</span>
              <span className="control-value">{temperature.toFixed(1)}</span>
            </label>
            <input
              type="range"
              min="0.2"
              max="1.6"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="slider"
            />
            <div style={{ marginTop: '8px' }}>
              <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mode: </span>
              <span style={{ fontSize: '0.85rem', color: '#e5e1f4' }}>{getStyleLabel(temperature)}</span>
            </div>
          </div>

          <button className="btn-primary" onClick={handleGenerate} disabled={isGenerating} style={{ marginTop: '40px' }}>
            {isGenerating ? (
              <><Loader2 className="animate-spin" /> Synthesizing...</>
            ) : (
              <><Music /> Generate AI Masterpiece</>
            )}
          </button>
        </div>

        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <h2 className="panel-title">
            <Play className="panel-title-icon" color="#ec4899" />
            Studio Output
          </h2>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            {!result && !isGenerating && (
              <div style={{ textAlign: 'center', color: '#9ca3af', padding: '40px 0' }}>
                <Music size={56} style={{ opacity: 0.15, margin: '0 auto 20px' }} />
                <p style={{ fontSize: '1.1rem' }}>Awaiting your command to compose.</p>
                <p style={{ fontSize: '0.9rem', marginTop: '8px', opacity: 0.7 }}>Enter a prompt, tune the sliders, and click Generate.</p>
              </div>
            )}

            {isGenerating && (
              <div style={{ textAlign: 'center', color: '#a78bfa', padding: '40px 0' }}>
                <Loader2 size={56} className="animate-spin" style={{ margin: '0 auto 20px', filter: 'drop-shadow(0 0 10px rgba(167, 139, 250, 0.5))' }} />
                <p style={{ fontSize: '1.1rem', fontWeight: 600 }}>Composing your track...</p>
                <div style={{ width: '60%', height: '4px', background: 'rgba(255,255,255,0.1)', margin: '20px auto 0', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: '100%', height: '100%', background: 'linear-gradient(90deg, #a78bfa, #ec4899)', animation: 'slideIn 1s infinite alternate' }} />
                </div>
              </div>
            )}

            {result && !isGenerating && (
              <div className="animate-fadein composition-container">
                <div className="piano-background">
                  <div className="composition-ready-display">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                      <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#34d399', boxShadow: '0 0 10px #34d399' }} />
                      <h3 style={{ fontSize: '1.3rem', fontWeight: 600, color: '#e5e1f4' }}>Composition Ready</h3>
                    </div>

                    <div className="wave-container">
                      <WaveVisualizer audioUrl={result.audio_url} isPlaying={isPlaying} />
                    </div>

                    <audio 
                      ref={playbackRef}
                      src={result.audio_url} 
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      style={{ width: '100%', marginTop: '20px' }}
                      controls
                    />

                    <div style={{ display: 'flex', gap: '16px', marginTop: '24px' }}>
                      <a href={result.audio_url} download={`aetherharmonics-${result.id}.wav`} className="btn-secondary">
                        <Download size={18} /> Download WAV
                      </a>
                      {result.midi_url && (
                        <a href={result.midi_url} download={`aetherharmonics-${result.id}.mid`} className="btn-secondary">
                          <Download size={18} /> Download MIDI
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h2 className="panel-title" style={{ marginBottom: 0 }}>
              <History className="panel-title-icon" color="#34d399" />
              History
            </h2>
            {history.length > 0 && (
              <button onClick={clearHistory} style={{ background: 'none', border: 'none', color: '#f43f5e', cursor: 'pointer', opacity: 0.7, transition: 'opacity 0.2s' }} onMouseOver={e => e.currentTarget.style.opacity = 1} onMouseOut={e => e.currentTarget.style.opacity = 0.7} title="Clear History">
                <Trash2 size={18} />
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: '30px 0' }}>
              <Clock size={32} style={{ opacity: 0.2, margin: '0 auto 12px' }} />
              <p style={{ fontSize: '0.9rem' }}>No past compositions.</p>
            </div>
          ) : (
            <div className="history-list">
              {history.map((item) => (
                <div key={item.id} className="history-item">
                  <div className="history-item-header">
                    <span>{item.timestamp}</span>
                  </div>
                  <audio controls src={item.audio_url} style={{ height: '36px', marginBottom: '12px' }} />
                  <div className="history-tags">
                    <span className="history-tag">{item.prompt}</span>
                    <span className="history-tag">{item.num_notes} notes</span>
                    <span className="history-tag">temp {item.temperature.toFixed(1)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
