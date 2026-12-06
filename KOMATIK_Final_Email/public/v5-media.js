let audio=null,gain=null,timer=null,playing=false,volume=.12,step=0;
// Original synthesized pentatonic melody; no third-party recording.
const melody=[60,64,67,69,67,64,62,60,64,67,72,69,67,64,62,60];
export function musicToggle(){if(playing){clearInterval(timer);gain.gain.setTargetAtTime(0,audio.currentTime,.15);playing=false;return}audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();if(!gain){gain=audio.createGain();gain.connect(audio.destination);}gain.gain.value=volume;const note=()=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='sine';o.frequency.value=440*Math.pow(2,(melody[step++%melody.length]-69)/12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.25,t+.05);g.gain.exponentialRampToValueAtTime(.001,t+1.2);o.connect(g);g.connect(gain);o.start(t);o.stop(t+1.25)};note();timer=setInterval(note,700);playing=true;}
export function musicVolume(n){volume=n/100;if(gain&&playing)gain.gain.value=volume;}
export function musicControls(){return `<div class="music-controls"><button class="btn soft small" data-action="music">Musik: ${playing?'ON':'OFF'}</button><label class="sr-only" for="music-volume">Volume musik</label><input id="music-volume" type="range" min="0" max="30" value="${volume*100}" aria-label="Volume musik"></div>`}
const paths={beranda:'M3 11L12 3l9 8v10h-6v-7H9v7H3Z',materi:'M4 3h16v18H4ZM8 7h8M8 11h8M8 15h6',aktivitas:'M12 3l9 9-9 9-9-9ZM12 8v8M8 12h8',kuis:'M12 2l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z',game:'M6 7h12l4 11-4 2-4-4h-4l-4 4-4-2ZM5 12h6M8 9v6M16 11h1M18 14h1',evaluasi:'M4 3h12v4M4 3v18h16V11M9 13l10-10 3 3-10 10-4 1Z',lab:'M8 2h8M10 2v7L3 20h18L14 9V2M7 15h10',profil:'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M3 22v-3c0-8 18-8 18 0v3Z'};
export function icon(id){const path=paths[id]||paths.aktivitas;return `<svg class="v5-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`}

if (typeof Image !== 'undefined') {
  const atlas = new Image();
  atlas.onload = () => document.documentElement.classList.add('art-ready');
  atlas.src = new URL('./assets/ikon-belajar.webp', import.meta.url).href;
}
