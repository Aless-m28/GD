// Original score for VELUM. Every track is described here as data and
// synthesised live with the Web Audio API: no audio files are loaded.

export interface TrackDef {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  /** Root note as a MIDI number. */
  root: number;
  /** Semitone offsets for the scale used by the lead. */
  scale: number[];
  /** Four-bar chord degrees (semitones from the root) with quality. */
  progression: { deg: number; minor?: boolean }[];
  /** 16 sixteenth-note steps for one bar; null = rest, otherwise scale degree. */
  lead: (number | null)[];
  /** 16 steps, semitone offsets for the bass or null. */
  bass: (number | null)[];
  /** 16 steps for the arpeggio (chord-tone index or null). */
  arp: (number | null)[];
  /** Drum style per world. */
  drums: 'dawn' | 'garden' | 'library' | 'clock' | 'zenith' | 'menu' | 'theatre' | 'boss';
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  padWave: OscillatorType;
  arpWave: OscillatorType;
  leadVolume: number;
  padVolume: number;
  arpVolume: number;
  /** Lead octave lift. */
  leadOctave: number;
  /** Filter cutoff factor for pads (0..1). */
  brightness: number;
  /** Optional swing on off-beat sixteenths (0..0.35). */
  swing?: number;
}

export const TRACKS: Record<string, TrackDef> = {
  vestibule: {
    id: 'vestibule', title: 'Vestibule', subtitle: 'Thème du menu',
    bpm: 84, root: 50, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0 }, { deg: 5, minor: true }, { deg: 3, minor: true }, { deg: 7 }],
    lead: [0, null, 2, null, 4, null, null, 3, null, 2, null, 4, null, 5, null, null],
    bass: [0, null, null, null, null, null, 7, null, null, null, null, null, 0, null, null, null],
    arp: [0, null, 1, null, 2, null, 3, null, null, 2, null, 1, null, 2, null, 3],
    drums: 'menu', leadWave: 'sine', bassWave: 'sine', padWave: 'triangle', arpWave: 'sine',
    leadVolume: 0.16, padVolume: 0.12, arpVolume: 0.07, leadOctave: 2, brightness: 0.45,
  },
  eveil: {
    id: 'eveil', title: 'Éveil', subtitle: "L'Atelier des Aubes · I",
    bpm: 100, root: 50, scale: [0, 2, 4, 5, 7, 9, 11],
    progression: [{ deg: 0 }, { deg: 5 }, { deg: 3, minor: true }, { deg: 7 }],
    lead: [0, null, 2, 4, null, 5, null, 4, 2, null, 4, null, 7, null, 5, null],
    bass: [0, null, null, null, 0, null, null, null, 7, null, null, null, 7, null, 5, null],
    arp: [0, 1, 2, 3, null, 2, 1, null, 0, 1, 2, 3, null, 4, 3, null],
    drums: 'dawn', leadWave: 'triangle', bassWave: 'sine', padWave: 'sine', arpWave: 'sine',
    leadVolume: 0.2, padVolume: 0.13, arpVolume: 0.08, leadOctave: 2, brightness: 0.55,
  },
  escalier: {
    id: 'escalier', title: 'Escalier de Nuages', subtitle: "L'Atelier des Aubes · II",
    bpm: 108, root: 52, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0 }, { deg: 3 }, { deg: 5, minor: true }, { deg: 7 }],
    lead: [0, null, 3, null, 5, 4, null, 3, null, 2, null, 3, 5, null, 7, null],
    bass: [0, null, null, 0, null, null, 7, null, 0, null, null, 0, null, null, 5, null],
    arp: [0, null, 2, 1, null, 3, null, 2, 4, null, 3, null, 2, 1, null, 3],
    drums: 'dawn', leadWave: 'triangle', bassWave: 'triangle', padWave: 'sine', arpWave: 'sine',
    leadVolume: 0.19, padVolume: 0.12, arpVolume: 0.08, leadOctave: 2, brightness: 0.58,
  },
  opaline: {
    id: 'opaline', title: "Nuages d'Opaline", subtitle: "L'Atelier des Aubes · III",
    bpm: 112, root: 53, scale: [0, 2, 4, 5, 7, 9, 11],
    progression: [{ deg: 0 }, { deg: 4, minor: true }, { deg: 5 }, { deg: 2, minor: true }],
    lead: [0, 2, null, 4, null, 7, 5, null, 4, null, 2, null, 4, 5, null, 7],
    bass: [0, null, 0, null, null, 0, null, 7, null, null, 5, null, null, 0, null, 0],
    arp: [0, null, 1, 2, null, 3, null, 4, null, 3, 2, null, 1, null, 2, null],
    drums: 'dawn', leadWave: 'sine', bassWave: 'triangle', padWave: 'triangle', arpWave: 'triangle',
    leadVolume: 0.2, padVolume: 0.12, arpVolume: 0.09, leadOctave: 2, brightness: 0.62, swing: 0.08,
  },
  porte: {
    id: 'porte', title: "Porte d'Aurore", subtitle: "L'Atelier des Aubes · IV",
    bpm: 118, root: 55, scale: [0, 2, 4, 5, 7, 9, 11],
    progression: [{ deg: 0 }, { deg: 5 }, { deg: 3, minor: true }, { deg: 4, minor: true }],
    lead: [0, null, 4, null, 7, 5, 4, null, 2, null, 4, null, 9, null, 7, 5],
    bass: [0, null, null, 7, null, null, 0, null, 5, null, null, 7, null, null, 0, null],
    arp: [0, 1, null, 2, 3, null, 2, 1, 0, 1, null, 3, 4, null, 3, 2],
    drums: 'dawn', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sine', arpWave: 'sine',
    leadVolume: 0.18, padVolume: 0.14, arpVolume: 0.075, leadOctave: 2, brightness: 0.64,
  },
  maree: {
    id: 'maree', title: 'Marée Basse', subtitle: 'Le Jardin des Marées · I',
    bpm: 116, root: 48, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 7 }],
    lead: [0, null, 3, null, 5, null, 7, 5, null, 3, null, 2, 0, null, 3, null],
    bass: [0, null, null, null, 0, null, 7, null, 0, null, null, null, 5, null, 3, null],
    arp: [0, null, 2, null, 1, null, 3, null, 2, null, 4, null, 3, null, 2, null],
    drums: 'garden', leadWave: 'sine', bassWave: 'sine', padWave: 'triangle', arpWave: 'sine',
    leadVolume: 0.19, padVolume: 0.14, arpVolume: 0.09, leadOctave: 2, brightness: 0.5,
  },
  lucioles: {
    id: 'lucioles', title: 'Lucioles', subtitle: 'Le Jardin des Marées · II',
    bpm: 122, root: 50, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 3 }, { deg: 5, minor: true }, { deg: 7 }],
    lead: [0, null, 2, 3, null, 5, null, 7, 5, null, 3, 2, null, 3, null, 0],
    bass: [0, null, null, 0, null, null, 7, null, null, 0, null, null, 5, null, null, 7],
    arp: [0, 2, null, 1, 3, null, 2, null, 4, null, 3, 1, null, 2, null, 3],
    drums: 'garden', leadWave: 'triangle', bassWave: 'sine', padWave: 'sine', arpWave: 'triangle',
    leadVolume: 0.19, padVolume: 0.13, arpVolume: 0.09, leadOctave: 2, brightness: 0.58, swing: 0.05,
  },
  miroir: {
    id: 'miroir', title: "Miroir d'Eau", subtitle: 'Le Jardin des Marées · III',
    bpm: 126, root: 51, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 2 }, { deg: 7 }],
    lead: [0, 3, null, 5, 7, null, 5, 3, null, 2, 3, null, 5, null, 7, 8],
    bass: [0, null, 0, null, null, 7, null, null, 0, null, 0, null, null, 5, null, 7],
    arp: [0, null, 1, null, 2, 3, null, 2, null, 4, null, 3, 2, null, 1, null],
    drums: 'garden', leadWave: 'sine', bassWave: 'triangle', padWave: 'triangle', arpWave: 'sine',
    leadVolume: 0.18, padVolume: 0.14, arpVolume: 0.085, leadOctave: 2, brightness: 0.55,
  },
  lotus: {
    id: 'lotus', title: 'Lotus de Verre', subtitle: 'Le Jardin des Marées · IV',
    bpm: 130, root: 53, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 4 }, { deg: 5, minor: true }, { deg: 7 }],
    lead: [0, null, 3, 5, null, 7, 8, null, 7, 5, null, 3, null, 2, 3, null],
    bass: [0, null, null, 7, null, 0, null, null, 5, null, null, 7, null, 5, null, 0],
    arp: [0, 2, 3, null, 2, 1, null, 3, 4, null, 3, 2, 1, null, 2, 3],
    drums: 'garden', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sine', arpWave: 'triangle',
    leadVolume: 0.18, padVolume: 0.13, arpVolume: 0.085, leadOctave: 2, brightness: 0.6, swing: 0.06,
  },
  pages: {
    id: 'pages', title: 'Pages Volantes', subtitle: 'La Bibliothèque des Échos · I',
    bpm: 128, root: 52, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 6 }],
    lead: [0, null, 2, null, 3, 5, null, 4, null, 3, null, 2, 0, null, 5, null],
    bass: [0, null, null, null, 0, null, null, 7, 0, null, null, null, 5, null, 3, null],
    arp: [0, 2, null, 1, 3, null, 2, 4, null, 3, null, 2, 1, null, 3, null],
    drums: 'library', leadWave: 'triangle', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.17, padVolume: 0.07, arpVolume: 0.085, leadOctave: 2, brightness: 0.38,
  },
  encre: {
    id: 'encre', title: 'Encre & Or', subtitle: 'La Bibliothèque des Échos · II',
    bpm: 134, root: 50, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 3 }, { deg: 6 }, { deg: 5, minor: true }],
    lead: [0, null, 3, null, 5, 3, null, 2, null, 3, 5, null, 7, null, 5, 4],
    bass: [0, null, 0, null, null, 0, null, 7, null, 0, null, 5, null, null, 3, null],
    arp: [0, 2, null, 3, 1, null, 4, null, 3, null, 2, 1, null, 3, 2, null],
    drums: 'library', leadWave: 'sawtooth', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.11, padVolume: 0.075, arpVolume: 0.085, leadOctave: 3, brightness: 0.34, swing: 0.1,
  },
  choeur: {
    id: 'choeur', title: "Chœur d'Encre", subtitle: 'La Bibliothèque des Échos · III',
    bpm: 138, root: 53, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 0, minor: true }],
    lead: [0, 3, null, 5, null, 7, 8, null, 7, null, 5, 3, null, 2, null, 0],
    bass: [0, null, null, 0, null, 7, null, null, 0, null, 3, null, 5, null, null, 7],
    arp: [0, null, 2, 1, null, 3, null, 2, 4, null, 3, null, 2, 1, null, 3],
    drums: 'library', leadWave: 'triangle', bassWave: 'sine', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.18, padVolume: 0.075, arpVolume: 0.085, leadOctave: 2, brightness: 0.36,
  },
  epilogue: {
    id: 'epilogue', title: 'Épilogue', subtitle: 'La Bibliothèque des Échos · IV',
    bpm: 142, root: 55, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 4 }, { deg: 5, minor: true }, { deg: 3 }],
    lead: [0, null, 3, 5, 4, null, 3, null, 2, 3, null, 5, null, 7, 8, null],
    bass: [0, null, 0, null, 7, null, 0, null, 5, null, 5, null, 7, null, 3, null],
    arp: [0, 2, 3, null, 1, 3, null, 2, 0, 2, 4, null, 3, 1, null, 2],
    drums: 'library', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.105, padVolume: 0.07, arpVolume: 0.08, leadOctave: 3, brightness: 0.35, swing: 0.07,
  },
  rouages: {
    id: 'rouages', title: 'Rouages de Cristal', subtitle: "L'Horloge de Verre · I",
    bpm: 140, root: 52, scale: [0, 2, 3, 5, 7, 9, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 7 }],
    lead: [0, null, 2, 3, null, 5, 7, null, 5, 3, null, 2, null, 3, 5, null],
    bass: [0, null, null, 0, null, 7, null, 0, null, 0, null, 5, null, 7, null, 0],
    arp: [0, 2, null, 1, 3, null, 2, 4, null, 3, 1, null, 2, 4, null, 3],
    drums: 'clock', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sine', arpWave: 'triangle',
    leadVolume: 0.19, padVolume: 0.12, arpVolume: 0.085, leadOctave: 2, brightness: 0.6,
  },
  balancier: {
    id: 'balancier', title: "Balancier d'Argent", subtitle: "L'Horloge de Verre · II",
    bpm: 144, root: 54, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 3 }, { deg: 6 }, { deg: 7 }],
    lead: [0, 3, null, 5, 7, null, 5, 3, 2, null, 3, 5, null, 4, 3, null],
    bass: [0, null, 0, null, null, 7, null, null, 5, null, null, 3, null, 7, null, 0],
    arp: [0, null, 2, 3, 1, null, 4, null, 2, 3, null, 1, null, 2, 4, null],
    drums: 'clock', leadWave: 'sine', bassWave: 'triangle', padWave: 'triangle', arpWave: 'triangle',
    leadVolume: 0.2, padVolume: 0.11, arpVolume: 0.085, leadOctave: 2, brightness: 0.62, swing: 0.08,
  },
  prisme: {
    id: 'prisme', title: 'Prisme Nocturne', subtitle: "L'Horloge de Verre · III",
    bpm: 148, root: 56, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 4 }, { deg: 3 }],
    lead: [0, null, 3, 5, 7, null, 8, 7, 5, 3, null, 5, null, 4, 3, null],
    bass: [0, null, 0, null, 7, null, 0, null, 5, null, 5, null, 3, null, 7, null],
    arp: [0, 3, null, 2, 4, null, 1, 3, null, 4, 2, null, 3, 1, null, 4],
    drums: 'clock', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.1, padVolume: 0.07, arpVolume: 0.085, leadOctave: 3, brightness: 0.42, swing: 0.06,
  },
  carrousel: {
    id: 'carrousel', title: 'Carrousel de Verre', subtitle: "L'Horloge de Verre · IV",
    bpm: 152, root: 57, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 4 }, { deg: 5, minor: true }, { deg: 6 }],
    lead: [0, 2, null, 3, 5, null, 7, 5, 4, null, 3, 2, null, 5, 7, 8],
    bass: [0, null, 0, null, 7, null, null, 0, 5, null, 5, null, 7, null, 3, null],
    arp: [0, 2, 4, null, 3, 1, null, 2, 4, null, 3, 1, 2, null, 4, 3],
    drums: 'clock', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sine', arpWave: 'triangle',
    leadVolume: 0.19, padVolume: 0.11, arpVolume: 0.085, leadOctave: 2, brightness: 0.66, swing: 0.05,
  },
  seve: {
    id: 'seve', title: "Sève d'Or", subtitle: 'Le Cœur du Zénith · I',
    bpm: 150, root: 50, scale: [0, 1, 4, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 4 }, { deg: 3 }],
    lead: [0, null, 4, 5, null, 7, 8, null, 7, 5, null, 4, 3, null, 1, 0],
    bass: [0, 0, null, 0, null, 7, null, 0, 5, null, 5, null, 7, null, 3, null],
    arp: [0, 3, null, 2, 4, null, 1, 3, null, 4, 2, null, 3, 1, null, 4],
    drums: 'zenith', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.1, padVolume: 0.075, arpVolume: 0.08, leadOctave: 3, brightness: 0.4, swing: 0.06,
  },
  eclipse1: {
    id: 'eclipse1', title: 'Éclipse I', subtitle: 'Le Cœur du Zénith · II',
    bpm: 154, root: 49, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 3 }, { deg: 5, minor: true }, { deg: 4 }],
    lead: [0, 3, null, 4, 5, null, 7, 5, null, 4, 3, null, 1, 0, null, 3],
    bass: [0, null, 0, 0, null, 7, null, null, 5, null, 5, null, 7, null, 3, null],
    arp: [0, 2, 4, null, 1, 3, null, 2, 4, null, 3, 1, null, 2, 4, null],
    drums: 'zenith', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.105, padVolume: 0.07, arpVolume: 0.08, leadOctave: 3, brightness: 0.38,
  },
  eclipse2: {
    id: 'eclipse2', title: 'Éclipse II', subtitle: 'Le Cœur du Zénith · III',
    bpm: 158, root: 51, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 6 }, { deg: 5, minor: true }, { deg: 4 }],
    lead: [0, null, 3, 5, 4, null, 3, 2, null, 3, 5, null, 7, 8, null, 7],
    bass: [0, 0, null, 0, 7, null, 0, null, 5, null, 5, 5, null, 7, null, 3],
    arp: [0, 3, null, 1, 2, 4, null, 3, 1, null, 4, 2, null, 3, 1, null],
    drums: 'zenith', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.1, padVolume: 0.07, arpVolume: 0.08, leadOctave: 3, brightness: 0.37, swing: 0.04,
  },
  couronne: {
    id: 'couronne', title: 'Bris de Couronne', subtitle: 'Le Cœur du Zénith · IV',
    bpm: 164, root: 52, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 4 }, { deg: 3 }, { deg: 6 }],
    lead: [0, 3, null, 5, 7, 8, null, 7, null, 5, 4, 3, null, 2, 3, null],
    bass: [0, null, 0, null, 0, null, 7, null, 5, null, 5, null, 3, null, 7, null],
    arp: [0, 2, null, 4, 3, null, 1, 2, 4, null, 3, 1, null, 2, 4, 3],
    drums: 'zenith', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.105, padVolume: 0.07, arpVolume: 0.08, leadOctave: 3, brightness: 0.39,
  },
  derniere_aube: {
    id: 'derniere_aube', title: 'La Dernière Aube', subtitle: 'Le Cœur du Zénith · V',
    bpm: 172, root: 54, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 4 }],
    lead: [0, null, 3, 5, 7, null, 8, 7, 5, null, 4, 3, null, 2, 3, 5],
    bass: [0, 0, null, 0, 7, null, 0, null, 5, 5, null, 5, 3, null, 7, null],
    arp: [0, 3, 2, null, 4, 1, null, 3, 2, null, 4, 1, 3, null, 2, 4],
    drums: 'zenith', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.19, padVolume: 0.075, arpVolume: 0.085, leadOctave: 2, brightness: 0.45, swing: 0.04,
  },
  endless: {
    id: 'endless', title: 'La Course sans Fin', subtitle: 'Mode Endless',
    bpm: 138, root: 50, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 6 }],
    lead: [0, 3, null, 5, 7, null, 5, 3, 2, null, 3, 5, 7, 8, null, 5],
    bass: [0, null, 0, null, 7, null, 0, null, 5, null, 5, null, 7, null, 3, null],
    arp: [0, 2, null, 3, 1, 4, null, 2, 3, null, 1, 4, null, 2, 3, null],
    drums: 'clock', leadWave: 'sawtooth', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.1, padVolume: 0.075, arpVolume: 0.085, leadOctave: 3, brightness: 0.4, swing: 0.05,
  },
  journal: {
    id: 'journal', title: 'Le Journal du Jour', subtitle: 'Défi du jour',
    bpm: 124, root: 53, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 3 }, { deg: 5, minor: true }, { deg: 7 }],
    lead: [0, null, 2, 3, null, 5, 3, null, 5, null, 7, 5, 3, null, 2, null],
    bass: [0, null, null, 0, null, 7, null, null, 5, null, null, 5, null, 7, null, null],
    arp: [0, null, 2, 1, 3, null, 2, null, 4, null, 3, 1, null, 2, 4, null],
    drums: 'garden', leadWave: 'triangle', bassWave: 'triangle', padWave: 'triangle', arpWave: 'sine',
    leadVolume: 0.19, padVolume: 0.12, arpVolume: 0.085, leadOctave: 2, brightness: 0.55, swing: 0.06,
  },
  // ── World VI · Le Théâtre des Heures (v1.1)
  rideau: {
    id: 'rideau', title: 'Le Rideau se Lève', subtitle: 'Le Théâtre des Heures · I',
    bpm: 132, root: 50, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0 }, { deg: 5, minor: true }, { deg: 3 }, { deg: 7 }],
    lead: [0, null, 2, 3, null, 5, null, 3, 2, null, 3, 5, null, 7, 5, null],
    bass: [0, null, null, 0, null, 7, null, null, 5, null, null, 5, null, 7, null, null],
    arp: [0, 2, null, 1, 3, null, 2, 4, null, 3, 1, null, 4, 2, null, 3],
    drums: 'theatre', leadWave: 'triangle', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'sine',
    leadVolume: 0.2, padVolume: 0.1, arpVolume: 0.08, leadOctave: 2, brightness: 0.5, swing: 0.05,
  },
  diapasons: {
    id: 'diapasons', title: 'Les Diapasons', subtitle: 'Le Théâtre des Heures · II',
    bpm: 138, root: 52, scale: [0, 2, 3, 5, 7, 9, 10],
    progression: [{ deg: 0 }, { deg: 3, minor: true }, { deg: 5, minor: true }, { deg: 7 }],
    lead: [0, null, 3, null, 5, 7, null, 5, 3, null, 2, 3, null, 5, null, 7],
    bass: [0, null, 0, null, null, 7, null, 0, 5, null, 5, null, null, 7, null, 3],
    arp: [0, null, 2, 3, null, 1, 4, null, 2, 3, null, 1, null, 4, 2, null],
    drums: 'theatre', leadWave: 'sine', bassWave: 'triangle', padWave: 'triangle', arpWave: 'sine',
    leadVolume: 0.21, padVolume: 0.11, arpVolume: 0.085, leadOctave: 2, brightness: 0.52, swing: 0.04,
  },
  scene: {
    id: 'scene', title: 'La Scène Avance', subtitle: 'Le Théâtre des Heures · III',
    bpm: 146, root: 53, scale: [0, 2, 4, 5, 7, 9, 11],
    progression: [{ deg: 0 }, { deg: 4, minor: true }, { deg: 5 }, { deg: 3, minor: true }],
    lead: [0, 2, null, 4, 5, null, 7, 4, 5, null, 4, 2, null, 0, 2, null],
    bass: [0, null, 0, null, 7, null, 0, 7, 5, null, 5, null, 3, null, 7, null],
    arp: [0, 1, null, 3, 2, 4, null, 1, 3, null, 2, 4, null, 3, 1, null],
    drums: 'theatre', leadWave: 'sawtooth', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.13, padVolume: 0.09, arpVolume: 0.085, leadOctave: 2, brightness: 0.55, swing: 0.04,
  },
  coulisses: {
    id: 'coulisses', title: 'Coulisses', subtitle: 'Le Théâtre des Heures · IV',
    bpm: 152, root: 49, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 6 }],
    lead: [0, null, 3, 5, 7, 5, null, 3, 2, 3, null, 5, 7, null, 8, 7],
    bass: [0, 0, null, 0, null, 7, null, null, 5, 5, null, 5, null, 3, null, 7],
    arp: [0, 2, null, 3, 1, null, 4, 2, 3, null, 1, 4, null, 2, 3, null],
    drums: 'theatre', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.12, padVolume: 0.08, arpVolume: 0.085, leadOctave: 3, brightness: 0.44, swing: 0.05,
  },
  repetition: {
    id: 'repetition', title: 'La Grande Répétition', subtitle: 'Le Théâtre des Heures · V',
    bpm: 160, root: 51, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 3 }, { deg: 5, minor: true }, { deg: 4 }],
    lead: [0, 3, null, 5, 7, null, 5, 3, 5, null, 7, 8, null, 7, 5, null],
    bass: [0, null, 0, 0, null, 7, null, 0, 5, null, 5, 5, null, 7, null, 3],
    arp: [0, 2, 4, null, 3, 1, null, 4, 2, 3, null, 1, 4, null, 2, 3],
    drums: 'theatre', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.12, padVolume: 0.08, arpVolume: 0.09, leadOctave: 3, brightness: 0.42, swing: 0.04,
  },
  verite: {
    id: 'verite', title: 'L’Heure de Vérité', subtitle: 'Le Théâtre des Heures · VI',
    bpm: 166, root: 54, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 4 }, { deg: 3 }],
    lead: [0, 3, 5, null, 7, 8, null, 7, 5, null, 7, 8, 10, null, 8, 7],
    bass: [0, 0, null, 0, 7, null, 0, null, 5, 5, null, 5, 3, null, 7, null],
    arp: [0, 3, 2, null, 4, 1, null, 3, 2, null, 4, 1, 3, null, 2, 4],
    drums: 'theatre', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.2, padVolume: 0.08, arpVolume: 0.09, leadOctave: 2, brightness: 0.46, swing: 0.03,
  },
  // ── Bosses (v1.1) — structured in 8-bar phrases with a lift and a transition.
  boss_metronome: {
    id: 'boss_metronome', title: 'Le Métronome', subtitle: 'Gardien des Heures · Boss I',
    bpm: 150, root: 50, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 6 }, { deg: 4 }],
    lead: [0, null, 3, null, 5, null, 3, null, 7, null, 5, 3, null, 2, 3, null],
    bass: [0, null, 0, null, 0, null, 7, null, 0, null, 0, null, 7, null, 5, null],
    arp: [0, 2, 3, null, 1, 3, null, 4, 0, 2, 4, null, 3, 1, null, 2],
    drums: 'boss', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.12, padVolume: 0.085, arpVolume: 0.09, leadOctave: 3, brightness: 0.45, swing: 0.04,
  },
  boss_cantatrice: {
    id: 'boss_cantatrice', title: 'La Cantatrice des Cendres', subtitle: 'Gardien des Heures · Boss II',
    bpm: 142, root: 52, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 4 }, { deg: 5, minor: true }, { deg: 3 }],
    lead: [0, null, 3, 5, 7, null, 8, 7, 5, null, 3, 5, 7, null, 3, null],
    bass: [0, null, 0, null, 7, null, 0, null, 5, null, 5, null, 3, null, 7, null],
    arp: [0, null, 2, 3, 1, null, 4, 2, 3, null, 1, 4, 2, null, 3, 1],
    drums: 'boss', leadWave: 'sine', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.23, padVolume: 0.085, arpVolume: 0.09, leadOctave: 2, brightness: 0.44, swing: 0.05,
  },
  boss_horloger: {
    id: 'boss_horloger', title: 'L’Horloger Noir', subtitle: 'Gardien des Heures · Boss III',
    bpm: 160, root: 49, scale: [0, 1, 3, 5, 6, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 6 }, { deg: 5, minor: true }, { deg: 4 }],
    lead: [0, 3, null, 5, 6, 8, null, 6, 5, null, 6, 8, 10, null, 8, 6],
    bass: [0, 0, null, 0, 7, null, 0, null, 6, 6, null, 6, 5, null, 7, null],
    arp: [0, 1, 3, null, 2, 4, null, 3, 0, 1, 4, null, 3, 2, null, 4],
    drums: 'boss', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.12, padVolume: 0.08, arpVolume: 0.09, leadOctave: 3, brightness: 0.42, swing: 0.04,
  },
  jardins: {
    id: 'jardins', title: 'Les Jardins Suspendus', subtitle: 'Monde VII · Les Jardins Suspendus',
    bpm: 148, root: 50, scale: [0, 2, 3, 5, 7, 9, 10],
    progression: [{ deg: 0 }, { deg: 4, minor: true }, { deg: 5 }, { deg: 3, minor: true }],
    lead: [0, 2, 4, null, 5, 4, 2, null, 3, 5, 7, null, 6, 4, 2, null],
    bass: [0, null, 0, 0, null, 4, null, 0, 5, null, 5, 5, null, 3, null, 4],
    arp: [null, 0, 2, 4, null, 2, 4, null, null, 1, 3, 5, null, 3, 5, null],
    drums: 'garden', leadWave: 'triangle', bassWave: 'sine', padWave: 'sawtooth', arpWave: 'sine',
    leadVolume: 0.12, padVolume: 0.075, arpVolume: 0.09, leadOctave: 2, brightness: 0.55, swing: 0.06,
  },
  cime: {
    id: 'cime', title: 'La Cime des Jardins', subtitle: 'Monde VII · Les Jardins Suspendus',
    bpm: 168, root: 52, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5 }, { deg: 3 }, { deg: 6, minor: true }],
    lead: [0, 3, 5, 7, null, 5, 3, null, 4, 6, 7, null, 5, 3, 2, null],
    bass: [0, 0, null, 0, 5, null, 0, null, 3, 3, null, 3, 6, null, 5, null],
    arp: [0, 2, null, 4, 2, null, 5, null, 0, 3, null, 5, 3, null, 4, null],
    drums: 'zenith', leadWave: 'sawtooth', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.12, padVolume: 0.075, arpVolume: 0.095, leadOctave: 3, brightness: 0.48, swing: 0.03,
  },
  // ── World VIII · La Mer Sans Fond (v2.1) — 4 pistes originales
  marees: {
    id: 'marees', title: 'Marées Hautes', subtitle: 'Monde VIII · La Mer Sans Fond · I',
    bpm: 150, root: 50, scale: [0, 2, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 3 }, { deg: 6 }],
    lead: [0, null, 3, 5, null, 7, 5, null, 3, null, 2, 3, null, 5, null, 7],
    bass: [0, null, 0, null, 7, null, 0, null, 5, null, 5, null, 3, null, 7, null],
    arp: [0, 2, null, 1, 3, null, 2, 4, null, 3, 1, null, 2, 4, null, 3],
    drums: 'garden', leadWave: 'sine', bassWave: 'triangle', padWave: 'sawtooth', arpWave: 'sine',
    leadVolume: 0.19, padVolume: 0.08, arpVolume: 0.09, leadOctave: 2, brightness: 0.5, swing: 0.05,
  },
  ressac: {
    id: 'ressac', title: 'Ressac', subtitle: 'Monde VIII · La Mer Sans Fond · II',
    bpm: 150, root: 52, scale: [0, 2, 3, 5, 7, 9, 10],
    progression: [{ deg: 0, minor: true }, { deg: 4 }, { deg: 5, minor: true }, { deg: 3 }],
    lead: [0, 2, null, 4, 5, null, 7, 5, 4, null, 2, 4, null, 5, 7, 8],
    bass: [0, 0, null, 0, null, 7, null, 0, 5, null, 5, 5, null, 3, null, 7],
    arp: [0, null, 2, 3, 1, null, 4, 2, 3, null, 1, 4, null, 2, 3, null],
    drums: 'clock', leadWave: 'triangle', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.19, padVolume: 0.08, arpVolume: 0.09, leadOctave: 2, brightness: 0.54, swing: 0.04,
  },
  abysses: {
    id: 'abysses', title: 'Abysses', subtitle: 'Monde VIII · La Mer Sans Fond · III',
    bpm: 156, root: 48, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 6 }, { deg: 5, minor: true }, { deg: 4 }],
    lead: [0, 3, null, 5, 7, 8, null, 7, 5, null, 6, 8, 10, null, 8, 6],
    bass: [0, 0, null, 0, 7, null, 0, null, 6, 6, null, 6, 5, null, 7, null],
    arp: [0, 3, null, 1, 2, 4, null, 3, 1, null, 4, 2, null, 3, 1, null],
    drums: 'zenith', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.11, padVolume: 0.075, arpVolume: 0.09, leadOctave: 3, brightness: 0.4, swing: 0.03,
  },
  baleine: {
    id: 'baleine', title: 'La Baleine des Marées', subtitle: 'Monde VIII · La Mer Sans Fond · IV & Gardien',
    bpm: 156, root: 49, scale: [0, 1, 3, 5, 7, 8, 10],
    progression: [{ deg: 0, minor: true }, { deg: 5, minor: true }, { deg: 4 }, { deg: 3 }],
    lead: [0, null, 3, 5, 6, null, 8, 6, 5, null, 7, 8, null, 6, 5, 3],
    bass: [0, 0, null, 0, 7, null, 0, null, 5, 5, null, 5, 6, null, 7, null],
    arp: [0, 2, null, 4, 1, 3, null, 2, 4, null, 3, 1, null, 2, 4, 3],
    drums: 'boss', leadWave: 'sawtooth', bassWave: 'sawtooth', padWave: 'sawtooth', arpWave: 'triangle',
    leadVolume: 0.12, padVolume: 0.08, arpVolume: 0.095, leadOctave: 3, brightness: 0.42, swing: 0.04,
  },
};

export const TRACK_IDS = Object.keys(TRACKS);

export function trackFor(id: string): TrackDef {
  return TRACKS[id] ?? TRACKS.vestibule;
}
