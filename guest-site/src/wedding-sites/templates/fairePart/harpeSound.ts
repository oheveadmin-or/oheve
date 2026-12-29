/**
 * Sons de « La Harpe de David » : les treize cordes, la mélodie d'accueil et
 * l'enregistrement .wav de la mélodie de l'invité. Tout est synthétisé dans le
 * navigateur (Web Audio) : aucun fichier à télécharger.
 */
export const NOTES_FR = ['Do', 'Ré', 'Mi', 'Sol', 'La', 'Do', 'Ré', 'Mi', 'Sol', 'La', 'Do', 'Ré', 'Mi'];
export const NOTES_HE = ['דו', 'רה', 'מי', 'סול', 'לה', 'דו', 'רה', 'מי', 'סול', 'לה', 'דו', 'רה', 'מי'];
/** Longueur visible de chaque corde (en % de la harpe) */
export const LENGTHS = [85, 86, 86, 83, 79, 76, 73, 71, 69, 67, 67, 67, 68];
/** Écart entre deux notes quand on réécoute la mélodie */
export const BEAT = 0.28;

const TONES = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

let ctx: AudioContext | null = null;

/** À appeler dans un geste de l'invité : les navigateurs bloquent le son sinon */
export function wakeAudio(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctx && Ctor) ctx = new Ctor();
  if (ctx?.state === 'suspended') void ctx.resume();
  return ctx;
}

export function pluckSound(k: number): void {
  if (!ctx) return;
  for (const h of [1, 2, 3]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    osc.frequency.value = hz(TONES[k]) * h;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.113 / h ** 1.9, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.35 / h);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 2.4 / h);
  }
}

/** Mélodie d'accueil (arpèges + temps entre deux notes, en ms), jouée seulement si la famille n'a pas choisi de musique */
export type Tune = { chords: number[][]; beat: number; /** Morceau enregistré : les accords ne servent que s'il ne se charge pas */ src?: string };
const HARPE_TUNE: Tune = {
  chords: [
    [60, 67, 72, 76, 79, 84],
    [57, 64, 72, 76, 81, 79],
    [53, 60, 69, 72, 77, 76],
    [55, 62, 71, 74, 79, 77],
  ],
  beat: 306,
};
/** Mélodie du « 770 » */
export const TUNE_770: Tune = {
  chords: [
    [50, 57, 65, 69, 70, 69, 64, 62],
    [46, 53, 62, 65, 70, 69, 65, 62],
    [43, 50, 58, 62, 65, 62, 60, 58],
    [45, 52, 61, 64, 69, 70, 69, 64],
  ],
  beat: 385,
};

/** Mélodie de « La Flamme » */
export const TUNE_FLAMME: Tune = {
  chords: [
    [62, 66, 69, 74, 73, 69],
    [59, 66, 71, 74, 78, 73],
    [55, 62, 69, 71, 74, 71],
    [59, 66, 71, 78, 75, 73],
  ],
  beat: 359,
};

/** Mélodie du « Soleil » (Coupe de cheveux) */
export const TUNE_SOLEIL: Tune = {
  chords: [
    [62, 69, 76, 78, 81, 78, 74, 69],
    [59, 66, 74, 78, 81, 83, 78, 74],
    [55, 62, 69, 71, 74, 81, 78, 74],
    [57, 64, 69, 73, 79, 76, 73, 69],
  ],
  beat: 353,
};

/** Mélodie du « Papillon » : les mêmes accords que la harpe, plus lents */
export const TUNE_PAPILLON: Tune = { chords: HARPE_TUNE.chords, beat: 442 };
/** Mélodie du « Billet de Match » (Coupe de cheveux) */
export const TUNE_BASKET: Tune = {
  chords: [
    [53, 60, 67, 69, 72, 79, 76, 74],
    [55, 62, 69, 71, 74, 76, 71, 69],
    [52, 59, 64, 67, 71, 74, 76, 71],
    [57, 64, 69, 72, 79, 76, 72, 69],
  ],
  beat: 313,
};
/** Mélodie du « Taxi Jaune » (Coupe de cheveux) */
export const TUNE_TAXI: Tune = {
  chords: [
    [60, 67, 72, 74, 75, 74, 72, 67],
    [56, 63, 68, 72, 74, 75, 74, 72],
    [53, 60, 65, 68, 70, 72, 75, 72],
    [55, 62, 67, 71, 74, 80, 74, 71],
  ],
  beat: 331,
};

/** Mélodie de « Petit roi de la savane » (Brit Mila) : une berceuse */
export const TUNE_SAVANE: Tune = {
  chords: [
    [60, 67, 72, 76, 79, 76, 72, 67],
    [57, 64, 69, 72, 76, 72, 69, 64],
    [53, 60, 65, 69, 72, 69, 65, 60],
    [55, 62, 67, 71, 74, 71, 67, 62],
  ],
  beat: 410,
};

/** Mélodie de « Petit matelot » (Brit Mila) : une barcarolle, au rythme des vagues */
export const TUNE_MATELOT: Tune = {
  chords: [
    [55, 62, 67, 71, 74, 71, 67, 62],
    [52, 59, 64, 67, 71, 67, 64, 59],
    [48, 55, 60, 64, 67, 64, 60, 55],
    [50, 57, 62, 66, 69, 66, 62, 57],
  ],
  beat: 390,
};

/** Mélodie de « Dolce vita » (Brit Mila) : les arpèges de la maquette */
export const TUNE_DOLCE_VITA: Tune = {
  chords: [
    [53, 60, 69, 72, 81, 72, 77, 69],
    [57, 64, 69, 72, 76, 79, 72, 64],
    [46, 53, 62, 65, 69, 74, 70, 65],
    [48, 55, 64, 67, 72, 79, 76, 67],
  ],
  beat: 270,
};

/** Mélodie du « petit cirque » (Brit Mila) : une boîte à musique, plus sautillante */
export const TUNE_CIRQUE: Tune = {
  chords: [
    [53, 65, 69, 72, 77, 72, 69, 72],
    [50, 62, 65, 69, 74, 69, 65, 69],
    [46, 58, 65, 70, 74, 70, 65, 70],
    [48, 60, 64, 70, 72, 76, 72, 67],
  ],
  beat: 300,
};

/** Mélodie d'« Au clair de la lune » (Brit Mila) : une berceuse plus lente, à la manière d'une boîte à musique */
export const TUNE_LUNE: Tune = {
  chords: [
    [65, 72, 77, 81, 84, 81, 77, 72],
    [62, 69, 74, 77, 81, 77, 74, 69],
    [58, 65, 70, 74, 77, 74, 70, 65],
    [60, 67, 72, 76, 79, 76, 72, 67],
  ],
  beat: 450,
};

/** Mélodie de « Noisette » (Brit Mila) : le morceau de la maquette */
export const TUNE_NOISETTE: Tune = { ...TUNE_SAVANE, src: '/faire-part-noisette/melodie.mp3' };

/** Sortie de la mélodie en cours : les petits sons du modèle ne sonnent que si elle joue */
let playing: AudioNode | null = null;

function tone(audio: AudioContext, out: AudioNode, n: number, duration: number, g: number, delay = 0) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const t = audio.currentTime + delay + 0.015;
  osc.frequency.value = hz(n);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(g, t + 0.039);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(out);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}

/** Petit tintement (note, durée, volume, retard), par-dessus la mélodie */
export function chime(...notes: [number, number, number, number?][]): void {
  if (!ctx || !playing) return;
  for (const [n, duration, g, delay] of notes) tone(ctx, playing, n, duration, g, delay);
}

/** Lance la mélodie d'accueil ; renvoie la fonction qui l'arrête */
export function playLullaby(tune: Tune = HARPE_TUNE): () => void {
  const audio = wakeAudio();
  if (!audio) return () => undefined;
  return tune.src ? playRecording(audio, tune, tune.src) : playChords(audio, tune);
}

/** Le morceau enregistré, en boucle ; sans réseau, les accords prennent sa place */
function playRecording(audio: AudioContext, tune: Tune, src: string): () => void {
  let stopped = false;
  let stop = () => undefined as void;
  fetch(src)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('melody'))))
    // Forme à rappels : Safari avant 14.1 ne renvoie pas de promesse
    .then((data) => new Promise<AudioBuffer>((resolve, reject) => { void audio.decodeAudioData(data, resolve, reject); }))
    .then((buffer) => {
      if (stopped) return;
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0.6;
      source.connect(gain);
      gain.connect(audio.destination);
      source.start();
      stop = () => {
        gain.gain.setTargetAtTime(0.0001, audio.currentTime, 0.11);
        source.stop(audio.currentTime + 0.9);
      };
    })
    .catch(() => { if (!stopped) stop = playChords(audio, tune); });
  return () => { stopped = true; stop(); };
}

function playChords(audio: AudioContext, { chords, beat }: Tune): () => void {
  const bus = audio.createGain();
  bus.gain.value = 0.0001;
  bus.connect(audio.destination);
  bus.gain.setTargetAtTime(0.71, audio.currentTime, 0.11);
  let step = 0;
  let timer = 0;
  playing = bus;
  const size = chords[0].length;
  const note = (n: number, duration: number, g: number, delay = 0) => tone(audio, bus, n, duration, g, delay);
  const tick = () => {
    const s = step % size;
    const chord = chords[Math.floor(step / size) % 4];
    note(chord[s], s === 0 ? 3.5 : 2, s === 0 ? 0.12 : 0.07);
    if (s === 0 || s === 3) {
      const k = chord[(step + 4) % size] + (step % (size * 8) >= size * 4 ? 0 : 12);
      note(k, 2.1, 0.035, 0.08);
      note(k + 12, 1, 0.005, 0.12);
    }
    step += 1;
    timer = window.setTimeout(tick, beat);
  };
  tick();
  return () => {
    window.clearTimeout(timer);
    if (playing === bus) playing = null;
    bus.gain.cancelScheduledValues(audio.currentTime);
    bus.gain.setTargetAtTime(0.0001, audio.currentTime, 0.11);
    window.setTimeout(() => bus.disconnect(), 900);
  };
}

/** La mélodie de l'invité en fichier .wav (mono, 22 kHz) */
export function melodyWav(tune: number[]): Blob {
  const rate = 22050;
  const n = Math.ceil(((tune.length - 1) * BEAT + 2.37) * rate);
  const data = new Float32Array(n);
  tune.forEach((k, i) => {
    const w = hz(TONES[k]) * Math.PI * 2;
    const pos = Math.round(i * rate * BEAT);
    for (let m = 0; m < rate * 2.35 && pos + m < n; m += 1) {
      const t = m / rate;
      const z = Math.exp(-3.15 * t);
      data[pos + m] += 0.47 * Math.min(1, t * 200) * z * (Math.sin(t * w) + 0.265 * z * Math.sin(t * w * 2) + 0.124 * z * z * Math.sin(t * w * 3));
    }
  });
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const chars = (at: number, text: string) => [...text].forEach((a, k) => v.setUint8(at + k, a.charCodeAt(0)));
  chars(0, 'RIFF');
  chars(8, 'WAVEfmt ');
  chars(36, 'data');
  ([[4, 36 + n * 2], [16, 16], [24, rate], [28, rate * 2], [40, n * 2]] as const).forEach(([i, x]) => v.setUint32(i, x, true));
  ([[20, 1], [22, 1], [32, 2], [34, 16]] as const).forEach(([i, x]) => v.setUint16(i, x, true));
  for (let j = 0; j < n; j += 1) v.setInt16(44 + 2 * j, Math.max(-1, Math.min(1, data[j])) * 32767, true);
  return new Blob([buf], { type: 'audio/wav' });
}
