// Live band: a tiny WebAudio synth sequencer that plays public-domain carols with drums, bass,
// keys, sleigh bells and a lead. It runs in real time, so the robots move on the actual beat.
const N = { C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, B3: 59, C4: 60, D4: 62, E4: 64, F4: 65, Fs4: 66, G4: 67, A4: 69, B4: 71, C5: 72 };
const CH = { C: [48, 52, 55], F: [53, 57, 60], G: [55, 59, 62], D: [50, 54, 57] };

const JINGLE = { bpm: 138, bars: 16, chords: 'C C C C F C D G C C C C F C G C'.split(' '), mel: (() => {
  const { E4: E, G4: G, C4: C, D4: D, F4: F } = N;
  const a = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4]];
  return [...a, [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2],
    ...a, [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5], [G, 1], [G, 1], [F, 1], [D, 1], [C, 4]];
})() };
const DECK = { bpm: 124, bars: 16, chords: 'C C G C C C G C G C D G C C F C'.split(' '), mel: (() => {
  const { G4: G, F4: F, E4: E, D4: D, C4: C, B3: B, A4: A, Fs4: Fs, B4: Bh, C5: Ch } = N;
  const line = [[G, 1.5], [F, 0.5], [E, 1], [D, 1], [C, 1], [D, 1], [E, 1], [C, 1], [D, 0.5], [E, 0.5], [F, 0.5], [D, 0.5], [E, 1.5], [D, 0.5], [C, 1], [B, 1], [C, 2]];
  return [...line, ...line, [D, 1.5], [E, 0.5], [F, 1], [D, 1], [E, 1.5], [F, 0.5], [G, 1], [D, 1], [E, 0.5], [Fs, 0.5], [G, 1], [A, 0.5], [Bh, 0.5], [Ch, 1], [Bh, 1], [A, 1], [G, 2],
    [G, 1.5], [F, 0.5], [E, 1], [D, 1], [C, 1], [D, 1], [E, 1], [C, 1], [A, 0.5], [A, 0.5], [A, 0.5], [A, 0.5], [G, 1.5], [F, 0.5], [E, 1], [D, 1], [C, 2]];
})() };
const SONGS = [JINGLE, DECK];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export function createBand() {
  let ctx = null, out, pan, noiseBuf, songIdx = 0, events = [], ei = 0, songStart = 0, timer = null, started = false;
  const vol = { target: 0, cur: 0 };

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    out = ctx.createGain(); out.gain.value = 0;
    pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    // a little room: short feedback delay
    const dl = ctx.createDelay(); dl.delayTime.value = 0.11; const fb = ctx.createGain(); fb.gain.value = 0.28; const wet = ctx.createGain(); wet.gain.value = 0.22;
    out.connect(pan); out.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(pan);
    pan.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const env = (g, t, a, peak, dec, sus, rel, len) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + dec);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sus), t + Math.max(a + dec, len));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + dec, len) + rel);
  };
  const tone = (type, f, t, len, peak, cutoff, dec = 0.15, sus = 0.6, rel = 0.12, detune = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = f; o.detune.value = detune; lp.type = 'lowpass'; lp.frequency.value = cutoff;
    o.connect(lp); lp.connect(g); g.connect(out); env(g, t, 0.008, peak, dec, sus, rel, len);
    o.start(t); o.stop(t + len + rel + 0.3);
  };
  const noise = (t, len, peak, type, f, q = 1) => {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    s.connect(fl); fl.connect(g); g.connect(out);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  };
  const kick = t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35); };

  function build(song) {
    const ev = [], len = song.bars * 4;
    let b = 0; for (const [m, d] of song.mel) { ev.push({ b, k: 'lead', m, d }); b += d; }
    for (let bar = 0; bar < song.bars; bar++) {
      const ch = CH[song.chords[bar]], b0 = bar * 4;
      for (let i = 0; i < 8; i++) { const bb = b0 + i / 2; ev.push({ b: bb, k: 'hat', acc: i % 2 === 0 }); ev.push({ b: bb, k: 'bell' }); }
      ev.push({ b: b0, k: 'kick' }, { b: b0 + 2, k: 'kick' }, { b: b0 + 2.5, k: 'kick', soft: true }, { b: b0 + 1, k: 'snare' }, { b: b0 + 3, k: 'snare' });
      ev.push({ b: b0, k: 'bass', m: ch[0] - 12, d: 0.9 }, { b: b0 + 1.5, k: 'bass', m: ch[0] - 12, d: 0.4 }, { b: b0 + 2, k: 'bass', m: ch[2] - 12, d: 0.9 }, { b: b0 + 3.5, k: 'bass', m: ch[1] - 12, d: 0.4 });
      for (const off of [0.5, 1.5, 2.5, 3.5]) ev.push({ b: b0 + off, k: 'keys', ch, d: 0.3 });
    }
    ev.sort((a, c) => a.b - c.b);
    return { ev, len };
  }
  let cur = null;
  function play(e, t) {
    const spb = 60 / SONGS[songIdx].bpm;
    switch (e.k) {
      case 'lead': tone('square', hz(e.m), t, e.d * spb * 0.9, 0.16, 2600, 0.1, 0.55, 0.15); tone('triangle', hz(e.m + 12), t, e.d * spb * 0.9, 0.08, 4000, 0.1, 0.4, 0.15, 6); break;
      case 'bass': tone('triangle', hz(e.m), t, e.d * spb, 0.5, 900, 0.08, 0.7, 0.08); break;
      case 'keys': for (const m of e.ch) tone('sawtooth', hz(m + 12), t, e.d * spb, 0.05, 1500, 0.08, 0.3, 0.08); break;
      case 'kick': kick(t); break;
      case 'snare': noise(t, 0.18, 0.5, 'bandpass', 1800, 0.8); tone('triangle', 190, t, 0.05, 0.25, 2000, 0.05, 0.1, 0.05); break;
      case 'hat': noise(t, e.acc ? 0.06 : 0.035, e.acc ? 0.18 : 0.1, 'highpass', 8000); break;
      case 'bell': noise(t, 0.12, 0.09, 'bandpass', 9500, 6); noise(t + 0.03, 0.08, 0.05, 'bandpass', 7200, 6); break;
    }
  }
  function schedule() {
    const ahead = ctx.currentTime + 0.15;
    for (;;) {
      if (ei >= cur.ev.length) { // next song after a one-bar breath
        songStart += (cur.len + 4) * 60 / SONGS[songIdx].bpm; songIdx = (songIdx + 1) % SONGS.length; cur = build(SONGS[songIdx]); ei = 0;
      }
      const e = cur.ev[ei], t = songStart + e.b * 60 / SONGS[songIdx].bpm;
      if (t > ahead) break;
      if (t > ctx.currentTime - 0.05) play(e, t);
      ei++;
    }
    vol.cur += (vol.target - vol.cur) * 0.15;
    out.gain.setTargetAtTime(vol.cur, ctx.currentTime, 0.05);
  }
  return {
    start() {
      if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
      started = true; init(); cur = build(SONGS[songIdx]); songStart = ctx.currentTime + 0.2; ei = 0;
      timer = setInterval(schedule, 25);
    },
    /** level 0..1 from distance; p -1..1 stereo position */
    update(level, p, muted) {
      vol.target = muted ? 0 : level * 0.55;
      if (pan && pan.pan) pan.pan.setTargetAtTime(p * 0.7, ctx.currentTime, 0.1);
    },
    beat() {
      if (!started) return null;
      const b = (ctx.currentTime - (ctx.outputLatency || 0.03) - songStart) * SONGS[songIdx].bpm / 60;
      return b < 0 ? null : b;
    },
    get playing() { return started; },
  };
}
