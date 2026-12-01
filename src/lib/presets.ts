/** Pad sets that come with Blurt. The audio is uploaded by the admin, never in git. */
export const PRESETS = [
  { id: 'drums', name: 'Drums', sounds: ['Kick', 'Snare', 'Clap', 'Hi-hat', 'Open hat', 'High tom', 'Low tom', 'Crash', 'Rim', 'Cowbell', 'Shaker', '808'] },
  { id: 'party', name: 'Party', sounds: ['Air horn', 'Ba dum tss', 'Sad trombone', 'Siren', 'Wrong', 'Correct', 'Drum roll', 'Record scratch', 'Crickets', 'Whistle', 'Pop', 'Ta-da'] },
  { id: 'arcade', name: 'Arcade', sounds: ['Coin', 'Jump', 'Laser', 'Explosion', 'Power up', 'Level up', 'Game over', 'Hit', 'Blip', 'Door', 'Alarm', 'Warp'] },
] as const;
/** Also the file's name without its ending: "Drums", "Hi-hat" is drums-hi-hat. */
export const keyOf = (set: string, title: string) => `${set}-${title}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const PRESET_KEYS: string[] = PRESETS.flatMap((p) => p.sounds.map((t) => keyOf(p.id, t)));
