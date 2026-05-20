// Derby Kart - Retro Sound Synthesizer using Web Audio API
class SoundManager {
    constructor() {
        this.ctx = null;
        this.masterVolume = null;
        this.musicVolume = null;
        this.sfxVolume = null;
        this.muted = false;
        this.musicInterval = null;
        this.isPlayingMusic = false;
        this.gallopInterval = null;
        this.currentTempo = 110;
        this.beatCount = 0;
        
        // Synth melody definition for background music (looping 16-step patterns)
        // A simple retro bassline and synth hook in C minor / G mixolydian
        this.bassline = [
            'C2', 'C2', 'Eb2', 'F2', 'G2', 'G2', 'Bb2', 'G2',
            'Ab2', 'Ab2', 'C3', 'Bb2', 'G2', 'F2', 'Eb2', 'D2'
        ];
        this.melody = [
            'C4', 'Eb4', 'G4', 'Bb4', 'C5', 'Bb4', 'G4', 'Eb4',
            'F4', 'Ab4', 'C5', 'Eb5', 'D5', 'B4', 'G4', 'F4'
        ];
        
        this.frequencies = {
            'C2': 65.41, 'D2': 73.42, 'Eb2': 77.78, 'F2': 87.31, 'G2': 98.00, 'Ab2': 103.83, 'Bb2': 116.54,
            'C3': 130.81, 'Bb2': 116.54, 'D3': 146.83, 'Eb3': 155.56,
            'C4': 261.63, 'D4': 293.66, 'Eb4': 311.13, 'F4': 349.23, 'G4': 392.00, 'Ab4': 415.30, 'Bb4': 466.16, 'B4': 493.88,
            'C5': 523.25, 'D5': 587.33, 'Eb5': 622.25, 'F5': 698.46, 'G5': 783.99, 'C6': 1046.50
        };
    }

    init() {
        if (this.ctx) return;
        
        // Create context
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        
        this.ctx = new AudioContext();
        
        // Setup gain nodes
        this.masterVolume = this.ctx.createGain();
        this.masterVolume.gain.setValueAtTime(0.3, this.ctx.currentTime); // Default moderate volume
        this.masterVolume.connect(this.ctx.destination);
        
        this.musicVolume = this.ctx.createGain();
        this.musicVolume.gain.setValueAtTime(0.5, this.ctx.currentTime);
        this.musicVolume.connect(this.masterVolume);
        
        this.sfxVolume = this.ctx.createGain();
        this.sfxVolume.gain.setValueAtTime(0.8, this.ctx.currentTime);
        this.sfxVolume.connect(this.masterVolume);
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setMute(mute) {
        this.muted = mute;
        if (this.masterVolume && this.ctx) {
            this.masterVolume.gain.setValueAtTime(mute ? 0 : 0.3, this.ctx.currentTime);
        }
    }

    // --- SFX SYNTHESIS ---

    playJump() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.2);
        
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
        
        osc.connect(gain);
        gain.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + 0.2);
    }

    playLand() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        
        // Low frequency thud
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.linearRampToValueAtTime(40, now + 0.15);
        
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        
        osc.connect(gain);
        gain.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + 0.15);

        // Sub noise burst for dirt effect
        this.playNoise(0.08, 0.2, 200);
    }

    playBoost() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        
        // Upward laser slide
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(300, now);
        osc1.frequency.exponentialRampToValueAtTime(1200, now + 0.5);
        
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(305, now);
        osc2.frequency.exponentialRampToValueAtTime(1210, now + 0.5);
        
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.5);
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.sfxVolume);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.5);
        osc2.stop(now + 0.5);
    }

    playFart() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        // Raspiness: very low frequency, sliding down
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.linearRampToValueAtTime(35, now + 0.4);
        
        // Filter out high frequencies to make it sound muffled
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.linearRampToValueAtTime(120, now + 0.4);
        
        gain.gain.setValueAtTime(0.5, now);
        // Add wobble
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.setValueAtTime(30, now);
        lfoGain.gain.setValueAtTime(10, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxVolume);
        
        lfo.start(now);
        osc.start(now);
        
        lfo.stop(now + 0.4);
        osc.stop(now + 0.4);
    }

    playItemPickup() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = ['C5', 'E5', 'G5', 'C6'];
        const duration = 0.08;
        
        notes.forEach((note, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(this.frequencies[note] || 523, now + index * duration);
            
            gain.gain.setValueAtTime(0.15, now + index * duration);
            gain.gain.exponentialRampToValueAtTime(0.01, now + (index + 1.2) * duration);
            
            osc.connect(gain);
            gain.connect(this.sfxVolume);
            
            osc.start(now + index * duration);
            osc.stop(now + (index + 1.5) * duration);
        });
    }

    playShoot() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.linearRampToValueAtTime(80, now + 0.2);
        
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
        
        osc.connect(gain);
        gain.connect(this.sfxVolume);
        
        osc.start(now);
        osc.stop(now + 0.2);
    }

    playExplode() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        const now = this.ctx.currentTime;
        
        // Deep explosion thud
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(10, now + 0.5);
        
        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        
        osc.connect(gain);
        gain.connect(this.sfxVolume);
        osc.start(now);
        osc.stop(now + 0.5);
        
        // Noise burst for debris
        this.playNoise(0.5, 0.4, 500);
    }

    playCrash() {
        this.init();
        this.resume();
        if (this.muted || !this.ctx) return;

        // Wall hit noise burst
        this.playNoise(0.25, 0.25, 400);
    }

    playNoise(duration, volume, filterFreq) {
        if (!this.ctx || this.muted) return;
        
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Fill buffer with random noise
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, now);
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
        
        noiseNode.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxVolume);
        
        noiseNode.start(now);
        noiseNode.stop(now + duration);
    }

    // --- MUSIC SEQUENCER ---

    startMusic() {
        this.init();
        this.resume();
        if (this.isPlayingMusic) return;
        this.isPlayingMusic = true;
        
        const stepTime = 60 / this.currentTempo / 2; // Eighth notes
        let nextNoteTime = this.ctx ? this.ctx.currentTime : 0;
        
        const scheduleNextSteps = () => {
            if (!this.isPlayingMusic || !this.ctx || this.muted) return;
            
            const lookahead = 0.1; // schedule 100ms in advance
            while (nextNoteTime < this.ctx.currentTime + lookahead) {
                this.playMusicStep(this.beatCount, nextNoteTime, stepTime);
                nextNoteTime += stepTime;
                this.beatCount = (this.beatCount + 1) % 16;
            }
            
            this.musicInterval = setTimeout(scheduleNextSteps, 25);
        };
        
        if (this.ctx) {
            scheduleNextSteps();
        }
    }

    stopMusic() {
        this.isPlayingMusic = false;
        if (this.musicInterval) {
            clearTimeout(this.musicInterval);
            this.musicInterval = null;
        }
    }

    playMusicStep(step, time, duration) {
        if (!this.ctx || this.muted) return;

        // 1. Play Bass Note
        const bassNote = this.bassline[step];
        const bassFreq = this.frequencies[bassNote];
        if (bassFreq) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            // Retro synth bass
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(bassFreq, time);
            
            gain.gain.setValueAtTime(0.12, time);
            gain.gain.exponentialRampToValueAtTime(0.005, time + duration * 0.95);
            
            osc.connect(gain);
            gain.connect(this.musicVolume);
            
            osc.start(time);
            osc.stop(time + duration);
        }

        // 2. Play Melody Note (skip on some beats to keep it interesting)
        // e.g. play melody notes on alternate beats or specific patterns
        if (step % 2 === 0 || step === 5 || step === 11 || step === 15) {
            const melodyNote = this.melody[(step + 4) % 16]; // Shift offset for variety
            const melFreq = this.frequencies[melodyNote];
            
            if (melFreq) {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                
                osc.type = 'square'; // Classic retro chiptune lead
                osc.frequency.setValueAtTime(melFreq, time);
                
                // Add a subtle vibrato
                const vib = this.ctx.createOscillator();
                const vibGain = this.ctx.createGain();
                vib.frequency.value = 6; // 6Hz vibrato
                vibGain.gain.value = 5; // pitch variation in Hz
                vib.connect(vibGain);
                vibGain.connect(osc.frequency);
                
                gain.gain.setValueAtTime(0.03, time); // keep lead soft so it's not piercing
                gain.gain.exponentialRampToValueAtTime(0.001, time + duration * 1.8);
                
                osc.connect(gain);
                gain.connect(this.musicVolume);
                
                vib.start(time);
                osc.start(time);
                
                vib.stop(time + duration * 2);
                osc.stop(time + duration * 2);
            }
        }

        // 3. Simple high-hat tick on offbeats
        if (step % 4 === 2) {
            const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.02, this.ctx.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < data.length; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            
            const noiseNode = this.ctx.createBufferSource();
            noiseNode.buffer = noiseBuffer;
            
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(8000, time);
            
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.015, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.02);
            
            noiseNode.connect(filter);
            filter.connect(gain);
            gain.connect(this.musicVolume);
            
            noiseNode.start(time);
            noiseNode.stop(time + 0.02);
        }
    }
}

// Global Sound Instance
const sound = new SoundManager();
window.sound = sound;
export default sound;
