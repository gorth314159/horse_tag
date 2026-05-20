// Derby Kart - Main Game Engine
import sound from './sound.js';
import { Tracks } from './tracks.js';
import { Horse } from './horse.js';
import { ItemBox, FartObstacle, HomingHorseshoe, Particle } from './items.js';

export class Game {
    constructor(canvas, uiCallbacks) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.uiCallbacks = uiCallbacks; // Callbacks to update HTML UI (menus, HUD)
        
        // Game States: 'MENU', 'COUNTDOWN', 'RACING', 'PAUSED', 'GAMEOVER'
        this.state = 'MENU';
        
        this.currentTrack = null;
        this.player = null;
        this.horses = [];
        this.itemBoxes = [];
        this.fartObstacles = [];
        this.projectiles = [];
        this.particles = [];
        
        // Camera
        this.camera = { x: 0, y: 0, z: 38, angle: 0 };
        this.screenShake = 0;
        
        // Countdown
        this.countdownValue = 3;
        this.countdownTimer = 0;
        
        // Controls state
        this.keys = {};
        this.setupInput();
        
        // Frame counter
        this.frameCount = 0;
        
        // Selected configuration
        this.selectedHorseConfig = null;
        this.selectedTrackConfig = null;

        // Visual effects
        this.flashScreen = false;
        this.flashTimer = 0;
        this.postRaceTimer = 0;
    }

    setupInput() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            if (e.key.length === 1) {
                this.keys[e.key.toLowerCase()] = true;
                this.keys[e.key.toUpperCase()] = true;
            }

            // Handle Item Use (E or Enter)
            if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter') && this.state === 'RACING') {
                this.usePlayerItem();
            }

            // Handle Jump fallback (J key)
            if ((e.key === 'j' || e.key === 'J') && this.state === 'RACING') {
                if (this.player) this.player.triggerJump();
            }

            // Mute toggle (M key)
            if (e.key === 'm' || e.key === 'M') {
                sound.setMute(!sound.muted);
                if (this.uiCallbacks.onMuteToggle) {
                    this.uiCallbacks.onMuteToggle(sound.muted);
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
            if (e.key.length === 1) {
                this.keys[e.key.toLowerCase()] = false;
                this.keys[e.key.toUpperCase()] = false;
            }
        });

        // Focus loss pauses game
        window.addEventListener('blur', () => {
            if (this.state === 'RACING') {
                this.pauseGame();
            }
        });
    }

    startSetup(horseConfig, trackConfig) {
        this.selectedHorseConfig = horseConfig;
        this.selectedTrackConfig = trackConfig;
        this.currentTrack = trackConfig;
        
        this.state = 'COUNTDOWN';
        this.countdownValue = 3;
        this.countdownTimer = 180; // 3 seconds at 60fps
        this.postRaceTimer = 0;
        
        // Reset lists
        this.fartObstacles = [];
        this.projectiles = [];
        this.particles = [];
        
        // Load interactive elements
        this.itemBoxes = [];
        this.trackObstacles = []; // Custom elements
        
        this.currentTrack.interactiveElements.forEach(el => {
            if (el.type === 'item_box') {
                this.itemBoxes.push(new ItemBox(el.x, el.y));
            } else {
                // Hurdles, boost pads, lava pools, mud patches
                this.trackObstacles.push(Object.assign({}, el));
            }
        });

        // Create horses from starting grid
        const grid = this.currentTrack.startingGrid;
        
        // Player horse
        this.player = new Horse(grid[0].x, grid[0].y, grid[0].angle, horseConfig, true);
        
        // AI Opponents (3 configurations)
        const aiConfigs = [
            { id: 'ai_speedy', name: 'Stallion Swift', color: '#ff3333', accentColor: '#ffea00', maxSpeed: 6.2, accel: 0.11, turnSpeed: 0.038, jumpPower: 4.8 },
            { id: 'ai_steer', name: 'Neigh Sayer', color: '#3333ff', accentColor: '#ff00ff', maxSpeed: 5.7, accel: 0.17, turnSpeed: 0.055, jumpPower: 5.0 },
            { id: 'ai_jumpy', name: 'Pegasus Peak', color: '#33ff33', accentColor: '#00ffff', maxSpeed: 5.9, accel: 0.13, turnSpeed: 0.044, jumpPower: 6.0 }
        ];

        this.horses = [this.player];
        for (let i = 0; i < 3; i++) {
            const ai = new Horse(grid[i+1].x, grid[i+1].y, grid[i+1].angle, aiConfigs[i], false);
            this.horses.push(ai);
        }
        
        // Camera init
        this.camera.angle = this.player.angle;
        this.camera.x = this.player.x - Math.cos(this.camera.angle) * 135;
        this.camera.y = this.player.y - Math.sin(this.camera.angle) * 135;
        this.camera.z = 38;

        // Play countdown sound
        sound.playLand(); 
    }

    usePlayerItem() {
        if (!this.player || !this.player.item || this.player.itemRollTimer > 0) return;
        
        const itemType = this.player.item;
        
        if (itemType === 'carrot') {
            this.player.triggerBoost();
            this.triggerScreenFlash();
        } else if (itemType === 'fart') {
            this.dropFart(this.player);
            this.player.item = null;
        } else if (itemType === 'horseshoe') {
            this.shootProjectile(this.player);
            this.player.item = null;
        } else if (itemType === 'shield') {
            this.player.shieldActive = true;
            this.player.item = null;
            sound.playItemPickup();
        }
    }

    dropFart(horse) {
        // Drop behind the horse
        const backAngle = horse.angle + Math.PI;
        const fx = horse.x + Math.cos(backAngle) * 35;
        const fy = horse.y + Math.sin(backAngle) * 35;
        this.fartObstacles.push(new FartObstacle(fx, fy, horse.id));
        sound.playFart();
    }

    shootProjectile(horse) {
        // Find target.
        // Homing Horseshoe targets the racer immediately in front in the leaderboard
        const sorted = [...this.horses].sort((a, b) => b.totalDistanceTravelled - a.totalDistanceTravelled);
        const rankIdx = sorted.findIndex(h => h.id === horse.id);
        
        let target = null;
        if (rankIdx > 0) {
            // Target the horse directly in front
            target = sorted[rankIdx - 1];
        } else if (sorted.length > 1) {
            // Thrower is in 1st place! Target 2nd place horse
            target = sorted[1];
        }
        
        if (target) {
            const px = horse.x + Math.cos(horse.angle) * 35;
            const py = horse.y + Math.sin(horse.angle) * 35;
            this.projectiles.push(new HomingHorseshoe(px, py, target, horse, this.currentTrack));
            sound.playShoot();
        }
    }

    triggerScreenFlash() {
        this.flashScreen = true;
        this.flashTimer = 10; // flash for 10 frames
    }

    pauseGame() {
        if (this.state === 'RACING') {
            this.state = 'PAUSED';
            sound.stopMusic();
            if (this.uiCallbacks.onPauseChange) this.uiCallbacks.onPauseChange(true);
        }
    }

    resumeGame() {
        if (this.state === 'PAUSED') {
            this.state = 'RACING';
            sound.startMusic();
            if (this.uiCallbacks.onPauseChange) this.uiCallbacks.onPauseChange(false);
        }
    }

    update() {
        this.frameCount++;
        
        if (this.state === 'COUNTDOWN') {
            this.updateCountdown();
        } else if (this.state === 'RACING') {
            this.updateRace();
        }
    }

    updateCountdown() {
        this.countdownTimer--;
        
        const prevVal = this.countdownValue;
        this.countdownValue = Math.ceil(this.countdownTimer / 60);
        
        if (prevVal !== this.countdownValue && this.countdownValue > 0) {
            sound.playLand(); // Beep
        }
        
        if (this.countdownTimer <= 0) {
            this.state = 'RACING';
            sound.playBoost(); // Go!
            sound.startMusic();
        }
        
        // Keep camera centered on player even in countdown
        this.updateCamera(1.0);
    }

    updateRace() {
        // Update all horses
        this.horses.forEach(horse => {
            // Find opponents list
            const opponents = this.horses.filter(h => h.id !== horse.id);
            
            horse.update(this.keys, this.currentTrack, opponents, this.frameCount);
            
            // Check boundary collisions (keep on track)
            this.checkTrackBoundaries(horse);

            // Handle AI trigger flags for item deployment
            if (horse.isAI) {
                if (horse.dropFartTrigger) {
                    this.dropFart(horse);
                    horse.dropFartTrigger = false;
                }
                if (horse.shootProjectileTrigger) {
                    this.shootProjectile(horse);
                    horse.shootProjectileTrigger = false;
                }
            }

            // Animate item roll
            if (horse.itemRollTimer > 0) {
                horse.itemRollTimer--;
                if (horse.itemRollTimer === 0 && horse.isPlayer) {
                    // Completed roll
                }
            }
        });

        // Update item boxes
        this.itemBoxes.forEach(box => {
            box.update();
            this.horses.forEach(horse => {
                box.checkCollision(horse);
            });
        });

        // Update active dropped farts
        this.fartObstacles.forEach(fart => {
            fart.update();
            this.horses.forEach(horse => {
                fart.checkCollision(horse, this.particles);
            });
        });
        // Filter out inactive farts
        this.fartObstacles = this.fartObstacles.filter(f => f.active);

        // Update projectiles
        this.projectiles.forEach(proj => {
            proj.update(this.particles);
        });
        this.projectiles = this.projectiles.filter(p => p.active);

        // Update particles
        this.particles.forEach(part => {
            part.update();
        });
        this.particles = this.particles.filter(p => p.life > 0);

        // Check hazard collisions (mud, hurdles, boost pads)
        this.checkObstacleCollisions();

        // Sort leaderboard positions
        this.updateRaceStandings();

        // Update Camera
        this.updateCamera(0.1);

        // Check Game Over
        if (this.player.completedRace) {
            this.postRaceTimer++;
        }

        const allFinished = this.horses.every(h => h.completedRace);
        const timeoutReached = this.postRaceTimer >= 300; // 5 seconds at 60fps

        if (allFinished || (this.player.completedRace && timeoutReached)) {
            this.state = 'GAMEOVER';
            sound.stopMusic();
            
            // Trigger UI Gameover callback
            const standings = this.getStandingsData();
            if (this.uiCallbacks.onGameOver) {
                this.uiCallbacks.onGameOver(standings);
            }
        }
    }

    checkTrackBoundaries(horse) {
        const finePath = this.currentTrack.finePath;
        const closestPt = finePath[horse.checkpointIndex];
        
        // Compute displacement vector
        const dx = horse.x - closestPt.x;
        const dy = horse.y - closestPt.y;
        const dist = Math.hypot(dx, dy);
        
        const halfRoad = this.currentTrack.roadWidth / 2;
        const horseRadius = 16;
        const maxDist = halfRoad - horseRadius;

        if (dist > maxDist) {
            // Horse is off-track!
            if (this.currentTrack.id === 'neon_speedway') {
                // HARD WALL BOUNCE physics
                // Push horse back to boundary
                horse.x = closestPt.x + (dx / dist) * maxDist;
                horse.y = closestPt.y + (dy / dist) * maxDist;
                
                // Bounce velocity vector (reflect normal)
                const nx = -dx / dist; // normal pointing inward
                const ny = -dy / dist;
                
                const dot = horse.vx * nx + horse.vy * ny;
                
                // Bounce back with recoil
                horse.vx = (horse.vx - 2 * dot * nx) * 0.45;
                horse.vy = (horse.vy - 2 * dot * ny) * 0.45;
                
                // Speed penalty
                horse.speed *= 0.4;
                
                // Sparks and screen shake
                this.screenShake = Math.max(this.screenShake, 5);
                sound.playCrash();
                
                for (let i = 0; i < 5; i++) {
                    this.particles.push(new Particle(horse.x, horse.y, {
                        color: "#ff007f", // Neon pink spark
                        vx: nx * 3 + (Math.random() - 0.5) * 3,
                        vy: ny * 3 + (Math.random() - 0.5) * 3,
                        life: 20,
                        size: 3 + Math.random() * 3
                    }));
                }
            } else {
                // SOFT OFF-ROAD grass / mud slow-down
                // If player has boost active, ignore off-road slow penalty!
                if (horse.boostTimer === 0 && horse.driftTurbo === 0) {
                    horse.speed *= 0.88; // Apply drag friction
                    
                    // Generate dirt particles
                    if (this.frameCount % 4 === 0) {
                        const particleColor = this.currentTrack.id === 'emerald_valley' ? "#2d6a4f" : "#d84a1b";
                        this.particles.push(new Particle(horse.x, horse.y, {
                            color: particleColor,
                            vx: -Math.cos(horse.angle) * 2 + (Math.random() - 0.5) * 2,
                            vy: -Math.sin(horse.angle) * 2 + (Math.random() - 0.5) * 2,
                            life: 25,
                            size: 3 + Math.random() * 5
                        }));
                    }
                }
                
                // Pull horse back soft boundary so they can't fly miles off-screen
                const outerLimit = halfRoad + 40;
                if (dist > outerLimit) {
                    horse.x = closestPt.x + (dx / dist) * outerLimit;
                    horse.y = closestPt.y + (dy / dist) * outerLimit;
                }
            }
        }
    }

    checkObstacleCollisions() {
        this.horses.forEach(horse => {
            this.trackObstacles.forEach(obs => {
                const dist = Math.hypot(horse.x - obs.x, horse.y - obs.y);
                
                // COLLISION WITH HURDLES (width/height bounds or simple radius)
                if (obs.type === 'hurdle' || obs.type === 'neon_hurdle' || obs.type === 'lava_hurdle') {
                    if (dist < 28 && !horse.isKnockedOut && !horse.isSpinning) {
                        if (horse.z < 12) {
                            // Horse trips! Knock back recoil, shake screen, KO effect
                            const pushAngle = Math.atan2(horse.y - obs.y, horse.x - obs.x);
                            horse.vx = Math.cos(pushAngle) * 3.5;
                            horse.vy = Math.sin(pushAngle) * 3.5;
                            horse.speed = 3.5;
                            
                            horse.isKnockedOut = true;
                            horse.knockOutTimer = 45; // 0.75 seconds trip
                            sound.playCrash();
                            this.screenShake = 8;
                            
                            // Visual splinters
                            const color = obs.type === 'neon_hurdle' ? "#ffff00" : (obs.type === 'lava_hurdle' ? "#ff4500" : "#d2b48c");
                            for (let i = 0; i < 10; i++) {
                                this.particles.push(new Particle(obs.x, obs.y, {
                                    color: color,
                                    vx: (Math.random() - 0.5) * 6,
                                    vy: (Math.random() - 0.5) * 6,
                                    life: 30,
                                    size: 2 + Math.random() * 4
                                }));
                            }
                        }
                    }
                }
                
                // COLLISION WITH BOOST PADS
                if (obs.type === 'boost_pad') {
                    if (dist < 32 && horse.z < 6) {
                        horse.boostTimer = 110; // Trigger speed boost
                        if (horse.isPlayer) {
                            this.triggerScreenFlash();
                            sound.playBoost();
                        }
                        
                        // Fire trails
                        for (let i = 0; i < 8; i++) {
                            this.particles.push(new Particle(horse.x, horse.y, {
                                color: "#ffff00",
                                vx: -Math.cos(horse.angle) * 5 + (Math.random() - 0.5) * 4,
                                vy: -Math.sin(horse.angle) * 5 + (Math.random() - 0.5) * 4,
                                life: 30,
                                size: 4 + Math.random() * 6
                            }));
                        }
                    }
                }

                // COLLISION WITH MUD PATCHES
                if (obs.type === 'mud') {
                    if (dist < obs.radius && horse.z < 5) {
                        // Apply mud slow (timer-based)
                        horse.mudSlowTimer = 15; // constantly refreshes while inside mud
                    }
                }

                // COLLISION WITH LAVA POOLS
                if (obs.type === 'lava_pool') {
                    if (dist < obs.radius && horse.z < 6) {
                        horse.lavaBurnTimer = 15; // Refreshes inside lava
                        
                        // Spawn lava splash
                        if (this.frameCount % 5 === 0) {
                            this.particles.push(new Particle(horse.x, horse.y, {
                                color: "#ff4500",
                                vx: (Math.random() - 0.5) * 4,
                                vy: (Math.random() - 0.5) * 4,
                                life: 20,
                                size: 5 + Math.random() * 8
                            }));
                        }
                    }
                }
            });
        });
    }

    updateRaceStandings() {
        // Sort horses:
        // 1. If both completed, sort by raceTime ascending
        // 2. If one completed, it goes first
        // 3. Otherwise, sort by totalDistanceTravelled descending
        const sorted = [...this.horses].sort((a, b) => {
            if (a.completedRace && b.completedRace) {
                return a.raceTime - b.raceTime;
            }
            if (a.completedRace) return -1;
            if (b.completedRace) return 1;
            return b.totalDistanceTravelled - a.totalDistanceTravelled;
        });
        
        sorted.forEach((horse, idx) => {
            horse.racePosition = idx + 1;
        });

        // Direct updates to UI HUD if changed
        if (this.uiCallbacks.onLeaderboardUpdate) {
            this.uiCallbacks.onLeaderboardUpdate(this.getStandingsData());
        }
    }

    getStandingsData() {
        return this.horses
            .map(h => ({
                id: h.id,
                name: h.name,
                color: h.color,
                position: h.racePosition,
                lap: h.currentLap,
                completed: h.completedRace,
                time: h.raceTime,
                isPlayer: h.isPlayer
            }))
            .sort((a, b) => a.position - b.position);
    }

    updateCamera(lerpFactor) {
        if (!this.player) return;
        
        // Camera smooth follow angle (handles wrapping)
        let diff = this.player.angle - this.camera.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.camera.angle += diff * 0.08;
        
        // Position camera behind player
        const followDist = 135;
        const targetCamX = this.player.x - Math.cos(this.camera.angle) * followDist;
        const targetCamY = this.player.y - Math.sin(this.camera.angle) * followDist;
        
        this.camera.x += (targetCamX - this.camera.x) * 0.12;
        this.camera.y += (targetCamY - this.camera.y) * 0.12;
        this.camera.z = 38 + (this.player.z * 0.5); // elevate camera slightly during player jumps
        
        // Screen Shake decay
        if (this.screenShake > 0.1) {
            this.camera.x += (Math.random() - 0.5) * this.screenShake;
            this.camera.y += (Math.random() - 0.5) * this.screenShake;
            this.screenShake *= 0.9;
        }
    }

    project3D(worldX, worldY, worldZ = 0) {
        const dx = worldX - this.camera.x;
        const dy = worldY - this.camera.y;
        
        const cosA = Math.cos(this.camera.angle);
        const sinA = Math.sin(this.camera.angle);
        
        const zCam = dx * cosA + dy * sinA;
        const xCam = -dx * sinA + dy * cosA;
        const yCam = worldZ - this.camera.z;
        
        const fov = 340;
        const zProj = Math.max(0.1, zCam); // prevent divide-by-zero
        
        const scale = fov / zProj;
        const screenX = this.canvas.width / 2 + xCam * scale;
        const screenY = 230 - yCam * scale; // Horizon level at Y = 230
        
        return {
            x: screenX,
            y: screenY,
            scale: scale,
            depth: zCam
        };
    }

    drawSky() {
        const horizon = 230;
        const gradient = this.ctx.createLinearGradient(0, 0, 0, horizon);
        
        if (this.currentTrack.id === 'emerald_valley') {
            gradient.addColorStop(0, '#102a43');
            gradient.addColorStop(0.6, '#243b53');
            gradient.addColorStop(1, '#486581');
        } else if (this.currentTrack.id === 'neon_speedway') {
            gradient.addColorStop(0, '#0d0221');
            gradient.addColorStop(0.5, '#2f004f');
            gradient.addColorStop(0.8, '#590066');
            gradient.addColorStop(1, '#ff007f');
        } else {
            gradient.addColorStop(0, '#0a0505');
            gradient.addColorStop(0.6, '#2b0909');
            gradient.addColorStop(1, '#5c0606');
        }
        
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, horizon);
        
        // Special visual features for tracks
        if (this.currentTrack.id === 'neon_speedway') {
            this.drawNeonSun(horizon);
        }
    }

    drawNeonSun(horizon) {
        // Pan the sun as the camera rotates
        const sunX = this.canvas.width / 2 - (this.camera.angle * 160) % this.canvas.width;
        let finalSunX = sunX;
        if (finalSunX < -150) finalSunX += this.canvas.width + 300;
        if (finalSunX > this.canvas.width + 150) finalSunX -= this.canvas.width + 300;
        
        const sunY = horizon - 5;
        const r = 50;
        
        this.ctx.save();
        this.ctx.shadowColor = "#ffea00";
        this.ctx.shadowBlur = 20;
        
        const sunGrad = this.ctx.createLinearGradient(0, sunY - r, 0, sunY);
        sunGrad.addColorStop(0, '#ffea00');
        sunGrad.addColorStop(1, '#ff007f');
        
        this.ctx.fillStyle = sunGrad;
        this.ctx.beginPath();
        this.ctx.arc(finalSunX, sunY, r, Math.PI, 0, false);
        this.ctx.fill();
        this.ctx.restore();
        
        // Draw cyber horizon line
        this.ctx.strokeStyle = "#ff007f";
        this.ctx.lineWidth = 2.5;
        this.ctx.beginPath();
        this.ctx.moveTo(0, horizon);
        this.ctx.lineTo(this.canvas.width, horizon);
        this.ctx.stroke();
    }

    drawGridBackdrop3D() {
        const horizon = 230;
        this.ctx.strokeStyle = "rgba(100, 50, 200, 0.15)";
        this.ctx.lineWidth = 2.5;
        
        // Fanning grid lines fanning out from the horizon to the screen bottom
        const numLines = 18;
        const centerX = this.canvas.width / 2;
        const angleOffset = (this.camera.angle * 120) % 80;
        
        for (let i = -10; i < numLines + 10; i++) {
            const screenXBottom = (i * 80) - angleOffset;
            this.ctx.beginPath();
            this.ctx.moveTo(centerX, horizon);
            this.ctx.lineTo(screenXBottom, this.canvas.height);
            this.ctx.stroke();
        }
        
        // Horizontal lines compressed in distance perspective
        this.ctx.lineWidth = 1.5;
        for (let z = 20; z < 500; z *= 1.35) {
            const scale = 340 / z;
            const screenY = horizon + 38 * scale;
            if (screenY >= this.canvas.height) continue;
            this.ctx.beginPath();
            this.ctx.moveTo(0, screenY);
            this.ctx.lineTo(this.canvas.width, screenY);
            this.ctx.stroke();
        }
    }

    draw() {
        if (!this.currentTrack || !this.player) return;
        
        const horizon = 230;
        
        // 1. Draw sky background
        this.drawSky();
        
        // 2. Draw ground background (below horizon)
        this.ctx.fillStyle = this.currentTrack.theme.bg;
        this.ctx.fillRect(0, horizon, this.canvas.width, this.canvas.height - horizon);
        
        // Draw retro grid if on neon speedway
        if (this.currentTrack.id === 'neon_speedway') {
            this.drawGridBackdrop3D();
        }
        
        // 3. Project all track checkpoints
        const finePath = this.currentTrack.finePath;
        const width = this.currentTrack.roadWidth;
        const theme = this.currentTrack.theme;
        
        const projectedPoints = [];
        for (let i = 0; i < finePath.length; i++) {
            const pt = finePath[i];
            const nextPt = finePath[(i + 1) % finePath.length];
            const roadAngle = Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x);
            
            const halfW = width / 2;
            const lx = pt.x - Math.sin(roadAngle) * halfW;
            const ly = pt.y + Math.cos(roadAngle) * halfW;
            const rx = pt.x + Math.sin(roadAngle) * halfW;
            const ry = pt.y - Math.cos(roadAngle) * halfW;
            
            // Curb boundary quads (12px wider)
            const lxOuter = pt.x - Math.sin(roadAngle) * (halfW + 12);
            const lyOuter = pt.y + Math.cos(roadAngle) * (halfW + 12);
            const rxOuter = pt.x + Math.sin(roadAngle) * (halfW + 12);
            const ryOuter = pt.y - Math.cos(roadAngle) * (halfW + 12);
            
            projectedPoints.push({
                center: this.project3D(pt.x, pt.y, 0),
                left: this.project3D(lx, ly, 0),
                right: this.project3D(rx, ry, 0),
                leftOuter: this.project3D(lxOuter, lyOuter, 0),
                rightOuter: this.project3D(rxOuter, ryOuter, 0)
            });
        }
        
        // 4. Compile renderables list separately for road and entities to prevent track clipping
        const roadRenderables = [];
        const entityRenderables = [];
        
        // Add road segments
        for (let i = 0; i < projectedPoints.length; i++) {
            const pA = projectedPoints[i];
            const pB = projectedPoints[(i + 1) % projectedPoints.length];
            
            // Skip segments completely behind camera
            if (pA.center.depth < -80 && pB.center.depth < -80) continue;
            
            const segmentDepth = Math.max(pA.center.depth, pB.center.depth);
            
            roadRenderables.push({
                depth: segmentDepth,
                draw: () => {
                    this.drawRoadSegment(i, pA, pB, theme);
                }
            });
        }
        
        // Add static interactive elements
        this.trackObstacles.forEach(obs => {
            const proj = this.project3D(obs.x, obs.y, 0);
            if (!proj || proj.depth < -20) return;
            entityRenderables.push({
                depth: proj.depth,
                draw: () => {
                    this.drawObstacle3D(obs, proj.x, proj.y, proj.scale);
                }
            });
        });
        
        // Add active Item Boxes
        this.itemBoxes.forEach(box => {
            if (!box.active) return;
            const proj = this.project3D(box.x, box.y, 0);
            if (!proj || proj.depth < -20) return;
            entityRenderables.push({
                depth: proj.depth,
                draw: () => {
                    box.draw3D(this.ctx, proj.x, proj.y, proj.scale);
                }
            });
        });
        
        // Add active Farts
        this.fartObstacles.forEach(fart => {
            if (!fart.active) return;
            const proj = this.project3D(fart.x, fart.y, 0);
            if (!proj || proj.depth < -20) return;
            entityRenderables.push({
                depth: proj.depth,
                draw: () => {
                    fart.draw3D(this.ctx, proj.x, proj.y, proj.scale);
                }
            });
        });
        
        // Add active Projectiles
        this.projectiles.forEach(proj => {
            if (!proj.active) return;
            const proj3D = this.project3D(proj.x, proj.y, 0);
            if (!proj3D || proj3D.depth < -20) return;
            entityRenderables.push({
                depth: proj3D.depth,
                draw: () => {
                    proj.draw3D(this.ctx, proj3D.x, proj3D.y, proj3D.scale);
                }
            });
        });
        
        // Add active Particles
        this.particles.forEach(part => {
            const proj = this.project3D(part.x, part.y, 0);
            if (!proj || proj.depth < -20) return;
            entityRenderables.push({
                depth: proj.depth,
                draw: () => {
                    part.draw3D(this.ctx, proj.x, proj.y, proj.scale);
                }
            });
        });
        
        // Add Horses (using their actual vertical height in coordinates)
        this.horses.forEach(horse => {
            const proj = this.project3D(horse.x, horse.y, horse.z);
            if (!proj || proj.depth < -20) return;
            entityRenderables.push({
                depth: proj.depth,
                draw: () => {
                    horse.draw3D(this.ctx, proj.x, proj.y, proj.scale, this.camera.angle);
                }
            });
        });
        
        // 5. Sort segments and entities separately from back to front (largest depth drawn first)
        roadRenderables.sort((a, b) => b.depth - a.depth);
        entityRenderables.sort((a, b) => b.depth - a.depth);
        
        // 6. Draw road first, then draw all entities on top of it
        roadRenderables.forEach(r => r.draw());
        entityRenderables.forEach(r => r.draw());
        
        // 7. Boost screen flash effect
        if (this.flashScreen) {
            this.ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.flashTimer--;
            if (this.flashTimer <= 0) this.flashScreen = false;
        }
        
        // 8. Countdown overlay
        if (this.state === 'COUNTDOWN') {
            this.drawCountdownOverlay();
        }
    }

    drawRoadSegment(idx, pA, pB, theme) {
        // Road asphalt
        this.ctx.fillStyle = theme.road;
        this.ctx.beginPath();
        this.ctx.moveTo(pA.left.x, pA.left.y);
        this.ctx.lineTo(pB.left.x, pB.left.y);
        this.ctx.lineTo(pB.right.x, pB.right.y);
        this.ctx.lineTo(pA.right.x, pA.right.y);
        this.ctx.closePath();
        this.ctx.fill();
        
        // Left Checkered Curb
        this.ctx.fillStyle = (idx % 2 === 0) ? (theme.borderInner || "#ffffff") : theme.border;
        this.ctx.beginPath();
        this.ctx.moveTo(pA.leftOuter.x, pA.leftOuter.y);
        this.ctx.lineTo(pB.leftOuter.x, pB.leftOuter.y);
        this.ctx.lineTo(pB.left.x, pB.left.y);
        this.ctx.lineTo(pA.left.x, pA.left.y);
        this.ctx.closePath();
        this.ctx.fill();
        
        // Right Checkered Curb (opposite phase checker)
        this.ctx.beginPath();
        this.ctx.moveTo(pA.right.x, pA.right.y);
        this.ctx.lineTo(pB.right.x, pB.right.y);
        this.ctx.lineTo(pB.rightOuter.x, pB.rightOuter.y);
        this.ctx.lineTo(pA.rightOuter.x, pA.rightOuter.y);
        this.ctx.closePath();
        this.ctx.fill();
        
        // Starting checkered line at segment 0
        if (idx === 0) {
            this.ctx.fillStyle = "#ffffff";
            this.ctx.beginPath();
            this.ctx.moveTo(pA.left.x, pA.left.y);
            this.ctx.lineTo(pB.left.x, pB.left.y);
            this.ctx.lineTo(pB.right.x, pB.right.y);
            this.ctx.lineTo(pA.right.x, pA.right.y);
            this.ctx.closePath();
            this.ctx.fill();
            
            this.ctx.fillStyle = "#000000";
            const numChecks = 12;
            for (let j = 0; j < numChecks; j += 2) {
                const t0 = j / numChecks;
                const t1 = (j + 1) / numChecks;
                
                const ax = pA.left.x + (pA.right.x - pA.left.x) * t0;
                const ay = pA.left.y + (pA.right.y - pA.left.y) * t0;
                const bx = pA.left.x + (pA.right.x - pA.left.x) * t1;
                const by = pA.left.y + (pA.right.y - pA.left.y) * t1;
                
                const cx = pB.left.x + (pB.right.x - pB.left.x) * t1;
                const cy = pB.left.y + (pB.right.y - pB.left.y) * t1;
                const dx = pB.left.x + (pB.right.x - pB.left.x) * t0;
                const dy = pB.left.y + (pB.right.y - pB.left.y) * t0;
                
                this.ctx.beginPath();
                this.ctx.moveTo(ax, ay);
                this.ctx.lineTo(bx, by);
                this.ctx.lineTo(cx, cy);
                this.ctx.lineTo(dx, dy);
                this.ctx.closePath();
                this.ctx.fill();
            }
        }
    }

    drawObstacle3D(obs, screenX, screenY, scale) {
        if (obs.type === 'hurdle' || obs.type === 'neon_hurdle' || obs.type === 'lava_hurdle') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            this.ctx.scale(scale, scale);
            
            if (obs.type === 'neon_hurdle') {
                this.ctx.shadowColor = "#ffff00";
                this.ctx.shadowBlur = 8;
                this.ctx.fillStyle = "#ffff00";
                this.ctx.strokeStyle = "#ffffff";
            } else if (obs.type === 'lava_hurdle') {
                this.ctx.shadowColor = "#ff4500";
                this.ctx.shadowBlur = 8;
                this.ctx.fillStyle = "#ff4500";
                this.ctx.strokeStyle = "#ffd700";
            } else {
                this.ctx.fillStyle = "#8b5a2b";
                this.ctx.strokeStyle = "#5c3a21";
            }
            
            this.ctx.lineWidth = 2.5;
            this.ctx.fillRect(-28, -5, 56, 10);
            this.ctx.strokeRect(-28, -5, 56, 10);
            
            // Support posts going down to ground
            this.ctx.fillStyle = "#111111";
            this.ctx.fillRect(-26, 5, 6, 12);
            this.ctx.fillRect(20, 5, 6, 12);
            this.ctx.restore();
        }

        if (obs.type === 'boost_pad') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            const relAngle = obs.angle - this.camera.angle;
            this.ctx.rotate(relAngle - Math.PI / 2);
            this.ctx.scale(scale, scale);

            this.ctx.shadowColor = "#00ff00";
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = "rgba(0, 255, 0, 0.4)";
            this.ctx.strokeStyle = "#00ff00";
            this.ctx.lineWidth = 2.5;

            this.ctx.beginPath();
            ctx_roundRect(this.ctx, -20, -14, 40, 28, 5);
            this.ctx.fill();
            this.ctx.stroke();

            this.ctx.fillStyle = "#00ff00";
            for (let ox = -8; ox <= 4; ox += 10) {
                this.ctx.beginPath();
                this.ctx.moveTo(ox, -8);
                this.ctx.lineTo(ox + 6, 0);
                this.ctx.lineTo(ox, 8);
                this.ctx.lineTo(ox - 3, 8);
                this.ctx.lineTo(ox + 3, 0);
                this.ctx.lineTo(ox - 3, -8);
                this.ctx.closePath();
                this.ctx.fill();
            }
            this.ctx.restore();
        }

        if (obs.type === 'mud') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            this.ctx.scale(scale, scale);
            this.ctx.fillStyle = "rgba(92, 64, 51, 0.6)";
            this.ctx.strokeStyle = "#402c20";
            this.ctx.lineWidth = 3;
            
            // Horizontal ellipse for perspective mapping
            this.ctx.beginPath();
            this.ctx.ellipse(0, 0, obs.radius, obs.radius * 0.4, 0, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
            this.ctx.restore();
        }

        if (obs.type === 'lava_pool') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            this.ctx.scale(scale, scale);
            this.ctx.shadowColor = "#ff4500";
            this.ctx.shadowBlur = 14;
            this.ctx.fillStyle = "rgba(255, 69, 0, 0.65)";
            this.ctx.strokeStyle = "#ffd700";
            this.ctx.lineWidth = 3;
            
            // Perspective ground ellipse
            this.ctx.beginPath();
            this.ctx.ellipse(0, 0, obs.radius, obs.radius * 0.4, 0, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
            this.ctx.restore();
        }
        
        if (obs.type === 'tree') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            this.ctx.scale(scale, scale);
            
            // Trunk
            this.ctx.fillStyle = "#5c4033";
            this.ctx.fillRect(-4, 0, 8, 20);
            
            // Green foliage
            this.ctx.fillStyle = "#228b22";
            this.ctx.beginPath();
            this.ctx.arc(0, -10, obs.size, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
        }

        if (obs.type === 'rock') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            this.ctx.scale(scale, scale);
            
            this.ctx.fillStyle = "#708090";
            this.ctx.strokeStyle = "#506070";
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, obs.size, 0, Math.PI*2);
            this.ctx.fill();
            this.ctx.stroke();
            this.ctx.restore();
        }

        if (obs.type === 'neon_pillar') {
            this.ctx.save();
            this.ctx.translate(screenX, screenY);
            this.ctx.scale(scale, scale);
            
            this.ctx.shadowColor = "#ff007f";
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = "#111111";
            this.ctx.strokeStyle = "#ff007f";
            this.ctx.lineWidth = 2.5;
            
            // pillar post
            this.ctx.fillRect(-6, -30, 12, 30);
            this.ctx.strokeRect(-6, -30, 12, 30);
            
            // glowing bulb
            this.ctx.fillStyle = "#ff007f";
            this.ctx.beginPath();
            this.ctx.arc(0, -32, 5, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.restore();
        }
    }

    drawCountdownOverlay() {
        this.ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.font = "800 120px 'Orbitron', sans-serif";
        this.ctx.fillStyle = "#00f0ff";
        this.ctx.shadowColor = "#00f0ff";
        this.ctx.shadowBlur = 20;
        this.ctx.textAlign = "center";
        this.ctx.textBaseline = "middle";

        let text = this.countdownValue;
        if (this.countdownValue === 0 || this.countdownTimer <= 10) {
            text = "RACE!";
            this.ctx.fillStyle = "#ff007f";
            this.ctx.shadowColor = "#ff007f";
        }

        this.ctx.fillText(text, this.canvas.width / 2, this.canvas.height / 2);
        this.ctx.shadowBlur = 0; // reset
    }
}

// Helper function to draw rounded rectangles
function ctx_roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}
