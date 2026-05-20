// Derby Kart - Horse Class (Player & AI Entities)
import sound from './sound.js';

export class Horse {
    constructor(x, y, angle, config, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.angle = angle;
        this.targetAngle = angle; // For AI
        
        // Character Config
        this.id = config.id;
        this.name = config.name;
        this.color = config.color;
        this.accentColor = config.accentColor;
        this.isPlayer = isPlayer;
        this.isAI = !isPlayer;
        
        // Stats
        this.maxSpeed = config.maxSpeed;
        this.accel = config.accel;
        this.turnSpeed = config.turnSpeed;
        this.jumpPower = config.jumpPower; // vertical velocity impulse
        this.weight = config.weight || 1.0;
        
        // Dynamic States
        this.speed = 0;
        this.z = 0; // vertical height for jump
        this.vz = 0; // vertical velocity
        this.isJumping = false;
        this.isSpinning = false;
        this.spinTimer = 0;
        this.isKnockedOut = false;
        this.knockOutTimer = 0;
        
        // Boosts & Slows
        this.boostTimer = 0;
        this.boostMultiplier = 1.0;
        this.mudSlowTimer = 0;
        this.lavaBurnTimer = 0;
        
        // Drift mechanics
        this.isDrifting = false;
        this.driftDirection = 0; // -1 for Left, 1 for Right
        this.driftCharge = 0; // Accumulates drift energy
        this.driftTurbo = 0; // Active turbo frames remaining
        
        // Shield
        this.shieldActive = false;
        
        // Inventory
        this.item = null;
        this.itemRollTimer = 0; // HUD slot animation
        
        // Race progression
        this.checkpointIndex = 0;
        this.currentLap = 1;
        this.totalDistanceTravelled = 0;
        this.racePosition = 1;
        this.completedRace = false;
        this.raceTime = 0;
        
        // Animation
        this.gallopCycle = Math.random() * Math.PI * 2;
        this.tailWaviness = 0;
        
        // AI profile
        this.aiDecisionTimer = Math.random() * 30;
        this.aiTargetOffset = (Math.random() - 0.5) * 60; // offset from lane center
    }

    triggerJump() {
        if (this.isJumping || this.isSpinning || this.isKnockedOut) return;
        this.z = 0.1;
        this.vz = this.jumpPower;
        this.isJumping = true;
        
        if (this.isPlayer) {
            sound.playJump();
        }
    }

    applyItemImpact(type) {
        // Invincibility window while already affected
        if (this.isSpinning || this.isKnockedOut) return;

        if (this.shieldActive) {
            this.shieldActive = false;
            sound.playExplode();
            return; // Shield absorbed!
        }

        if (type === 'fart') {
            this.isSpinning = true;
            this.spinTimer = 75; // 1.25 seconds spin
            this.speed *= 0.15;
            sound.playFart();
        } else if (type === 'horseshoe') {
            this.isKnockedOut = true;
            this.knockOutTimer = 100; // 1.6 seconds KO
            this.speed = -1; // minor backwards recoil
            sound.playExplode();
        }
    }

    update(keys, track, opponents, frameCount) {
        // Increment race time
        if (!this.completedRace) {
            this.raceTime += 1000 / 60; // Approx ms per frame
        }

        // --- STATUS EFECT TIMERS ---
        if (this.boostTimer > 0) this.boostTimer--;
        if (this.mudSlowTimer > 0) this.mudSlowTimer--;
        if (this.lavaBurnTimer > 0) this.lavaBurnTimer--;
        if (this.driftTurbo > 0) this.driftTurbo--;

        if (this.isSpinning) {
            this.spinTimer--;
            if (this.spinTimer <= 0) this.isSpinning = false;
        }
        if (this.isKnockedOut) {
            this.knockOutTimer--;
            if (this.knockOutTimer <= 0) this.isKnockedOut = false;
        }

        // Galloping audio for player
        if (this.isPlayer && !this.isJumping && this.speed > 0.5 && frameCount % 12 === 0) {
            // We don't have separate gallop, but let's thud at a rate proportional to speed
            // Wait, we can trigger a low land-like synth click
            // sound.playLand() is too heavy, we can play a small low click in future if needed
        }

        // --- JUMP PHYSICS ---
        if (this.isJumping) {
            this.z += this.vz;
            this.vz -= 0.28; // gravity
            if (this.z <= 0) {
                this.z = 0;
                this.vz = 0;
                this.isJumping = false;
                sound.playLand();
                // If drift was active, release land boost or slide
            }
        }

        // --- SPEED COEFFICIENT DETERMINATION ---
        let currentMaxSpeed = this.maxSpeed;
        let accelerationRate = this.accel;
        
        // Apply Speed Boost
        if (this.boostTimer > 0) {
            currentMaxSpeed *= 1.6;
            accelerationRate *= 2.0;
        } else if (this.driftTurbo > 0) {
            currentMaxSpeed *= 1.3;
            accelerationRate *= 1.5;
        }

        // Apply Terrain Penalties (only if on ground)
        if (!this.isJumping) {
            if (this.mudSlowTimer > 0) {
                currentMaxSpeed *= 0.4;
            }
            if (this.lavaBurnTimer > 0) {
                currentMaxSpeed *= 0.55;
            }
        }

        // Spin / KO inhibits movement
        if (this.isSpinning || this.isKnockedOut) {
            currentMaxSpeed = 0;
            accelerationRate = 0;
        }

        // --- CONTROLS / AI PATHFINDING ---
        if (this.isPlayer && !this.completedRace) {
            this.updatePlayerControls(keys, currentMaxSpeed, accelerationRate);
        } else {
            this.updateAIControls(track, currentMaxSpeed, accelerationRate, opponents);
        }

        // --- VECTOR MOVEMENT ---
        // Friction and velocity calculations
        const drag = 0.93;
        this.vx *= drag;
        this.vy *= drag;

        // Apply movement forces along the heading
        // If drifting, push a bit sideways
        if (this.isDrifting && this.speed > 2) {
            // Apply drift slide: blend facing angle and velocity direction
            const driftSlip = 0.12; // Slide amount
            const moveAngle = this.angle + (this.driftDirection * driftSlip * 1.5);
            this.vx += Math.cos(moveAngle) * this.speed * 0.08;
            this.vy += Math.sin(moveAngle) * this.speed * 0.08;
        } else {
            this.vx += Math.cos(this.angle) * this.speed * 0.1;
            this.vy += Math.sin(this.angle) * this.speed * 0.1;
        }

        // Cap absolute velocity to max speed
        const speedMagnitude = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        const limit = currentMaxSpeed * 1.2; // Allow slightly higher velocity from bumps/slides
        if (speedMagnitude > limit && limit > 0) {
            this.vx = (this.vx / speedMagnitude) * limit;
            this.vy = (this.vy / speedMagnitude) * limit;
        }

        // Update positions
        this.x += this.vx;
        this.y += this.vy;

        // Keep internal speed tracker updated
        this.speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);

        // --- LAP AND CHECKPOINT TRACKER ---
        this.updateCheckpoints(track);

        // Update animation cycle
        this.gallopCycle += (this.speed * 0.07 + 0.05);
        this.tailWaviness = Math.sin(frameCount * 0.1) * 0.2;
    }

    updatePlayerControls(keys, maxSpd, accelRate) {
        // Accelerate / Brake / Reverse
        const pressUp = keys['w'] || keys['W'] || keys['ArrowUp'];
        const pressDown = keys['s'] || keys['S'] || keys['ArrowDown'];
        const pressLeft = keys['a'] || keys['A'] || keys['ArrowLeft'];
        const pressRight = keys['d'] || keys['D'] || keys['ArrowRight'];

        if (pressUp) {
            this.speed = Math.min(this.speed + accelRate, maxSpd);
        } else if (pressDown) {
            this.speed = Math.max(this.speed - accelRate * 1.5, -maxSpd * 0.3); // reverse speed
        } else {
            // Decelerate naturally
            this.speed *= 0.95;
        }

        // Steering
        let steerFactor = this.turnSpeed;
        // Allow turning even at low speeds or standstill, scaling down slightly at crawling speeds
        if (this.speed < 1.8) {
            steerFactor *= Math.max(0.75, this.speed / 1.8);
        }
        
        // Drifting modifies steering
        if (this.isDrifting) {
            steerFactor *= 1.35; // sharper turning during drift
        }

        if (pressLeft) {
            this.angle -= steerFactor;
        }
        if (pressRight) {
            this.angle += steerFactor;
        }

        // Drifting initiation (Shift key while turning)
        const isTurning = pressLeft || pressRight;
        if ((keys['Shift'] || keys['Space']) && this.speed > 2.5 && isTurning && !this.isJumping) {
            if (!this.isDrifting) {
                this.isDrifting = true;
                this.driftDirection = pressLeft ? -1 : 1;
                this.driftCharge = 0;
            }
            this.driftCharge++;
        } else {
            // Drift release boost!
            if (this.isDrifting) {
                if (this.driftCharge > 80) {
                    this.driftTurbo = 70; // Gold turbo boost!
                    sound.playBoost();
                } else if (this.driftCharge > 40) {
                    this.driftTurbo = 35; // Blue mini turbo!
                    sound.playBoost();
                }
                this.isDrifting = false;
            }
        }

        // Jump trigger (Spacebar if space isn't holding drift, or handle separately. Let's make Space jump and Shift drift, or J jump)
        // Let's support both Space and 'e' for Jump/Item respectively to prevent key conflicts.
        // Controls: Space = JUMP, E = Use Item, Shift = DRIFT.
        if (keys[' '] && !this.isJumping) {
            this.triggerJump();
        }
    }

    updateAIControls(track, maxSpd, accelRate, opponents) {
        this.aiDecisionTimer--;
        
        // Periodic AI adjustment
        if (this.aiDecisionTimer <= 0) {
            this.aiDecisionTimer = 20 + Math.random() * 30;
            this.aiTargetOffset = (Math.random() - 0.5) * (track.roadWidth * 0.6);
        }

        // 1. Calculate path target
        // Look ahead about 12 points on finePath
        const finePath = track.finePath;
        const targetIndex = (this.checkpointIndex + 14) % finePath.length;
        const baseTarget = finePath[targetIndex];
        
        // Find direction of road to apply offset perpendicularly
        const nextTarget = finePath[(targetIndex + 1) % finePath.length];
        const rDx = nextTarget.x - baseTarget.x;
        const rDy = nextTarget.y - baseTarget.y;
        const roadAngle = Math.atan2(rDy, rDx);
        
        // Apply offset perpendicularly so AI spread out on track
        const perpX = -Math.sin(roadAngle);
        const perpY = Math.cos(roadAngle);
        const targetX = baseTarget.x + perpX * this.aiTargetOffset;
        const targetY = baseTarget.y + perpY * this.aiTargetOffset;

        // 2. Steer towards target
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        let desiredAngle = Math.atan2(dy, dx);
        
        // Normalize angle differences
        let angleDiff = desiredAngle - this.angle;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

        let steerFactor = this.turnSpeed * 0.85; // AI is slightly less sensitive
        if (this.speed < 1.0) steerFactor *= this.speed;

        if (angleDiff < -0.05) {
            this.angle -= steerFactor;
        } else if (angleDiff > 0.05) {
            this.angle += steerFactor;
        }

        // 3. Acceleration
        if (!this.isSpinning && !this.isKnockedOut) {
            this.speed = Math.min(this.speed + accelRate * 0.9, maxSpd);
        } else {
            this.speed *= 0.9;
        }

        // 4. Obstacle Avoidance (Lava, Mud, Hurdles, Farts)
        // Check a line in front of the horse
        const checkDist = 120;
        const checkX = this.x + Math.cos(this.angle) * checkDist;
        const checkY = this.y + Math.sin(this.angle) * checkDist;

        track.interactiveElements.forEach(el => {
            // Avoid Farts
            if (el.type === 'fart_active' || el.type === 'lava_pool') {
                const dist = Math.hypot(el.x - checkX, el.y - checkY);
                if (dist < 60) {
                    // Turn away from hazard
                    const perpAngle = Math.atan2(checkY - el.y, checkX - el.x);
                    this.angle = this.angle * 0.7 + perpAngle * 0.3;
                }
            }
            // Jump over hurdles
            if (el.type === 'hurdle' || el.type === 'neon_hurdle' || el.type === 'lava_hurdle') {
                const dist = Math.hypot(el.x - this.x, el.y - this.y);
                if (dist < 100 && !this.isJumping && Math.random() < 0.25) {
                    this.triggerJump();
                }
            }
        });

        // 5. Intelligent Item usage
        if (this.item && Math.random() < 0.01) {
            // AI drops fart if player/opponent is close behind
            // AI fires horseshoe if opponent is ahead
            // AI uses carrot immediately
            this.useItemAI(opponents);
        }
    }

    useItemAI(opponents) {
        if (!this.item) return;
        
        // Find if someone is behind or in front
        let playerAhead = false;
        let playerBehind = false;
        
        opponents.forEach(op => {
            const dx = op.x - this.x;
            const dy = op.y - this.y;
            const dist = Math.hypot(dx, dy);
            
            if (dist < 250) {
                const angleToOp = Math.atan2(dy, dx);
                let diff = angleToOp - this.angle;
                while (diff < -Math.PI) diff += Math.PI * 2;
                while (diff > Math.PI) diff -= Math.PI * 2;
                
                if (Math.abs(diff) < Math.PI / 3) {
                    playerAhead = true;
                } else if (Math.abs(diff) > Math.PI * (2/3)) {
                    playerBehind = true;
                }
            }
        });

        if (this.item === 'carrot') {
            this.triggerBoost();
        } else if (this.item === 'fart' && playerBehind) {
            // Drop fart
            this.dropFartTrigger = true; // Flag picked up by game.js
            this.item = null;
        } else if (this.item === 'horseshoe' && playerAhead) {
            // Shoot projectile
            this.shootProjectileTrigger = true; // Flag picked up by game.js
            this.item = null;
        } else if (this.item === 'shield') {
            // Activate shield
            this.shieldActive = true;
            this.item = null;
        }
    }

    triggerBoost() {
        this.boostTimer = 180; // 3 seconds boost
        this.item = null;
        sound.playBoost();
    }

    updateCheckpoints(track) {
        const finePath = track.finePath;
        const currentCheckpoint = finePath[this.checkpointIndex];
        
        // Search next few checkpoints ahead to see if we've moved forward
        const searchRange = 15;
        let closestIdx = this.checkpointIndex;
        let minDist = Math.hypot(this.x - currentCheckpoint.x, this.y - currentCheckpoint.y);
        
        for (let i = 1; i <= searchRange; i++) {
            const idx = (this.checkpointIndex + i) % finePath.length;
            const pt = finePath[idx];
            const dist = Math.hypot(this.x - pt.x, this.y - pt.y);
            if (dist < minDist) {
                minDist = dist;
                closestIdx = idx;
            }
        }
        
        // If we made a big jump forward along checkpoints
        if (closestIdx !== this.checkpointIndex) {
            // Check for lap transition
            // Lap completes if crossing index 0 going forward
            const halfWay = Math.floor(finePath.length / 2);
            if (this.checkpointIndex > halfWay && closestIdx < 100) {
                if (this.currentLap < track.laps) {
                    this.currentLap++;
                    // Play lap chime if player
                    if (this.isPlayer) {
                        sound.playItemPickup(); // Nice chime
                    }
                } else {
                    this.completedRace = true;
                }
            }
            this.checkpointIndex = closestIdx;
        }

        if (this.completedRace) {
            this.totalDistanceTravelled = track.laps * finePath.length;
        } else {
            this.totalDistanceTravelled = (this.currentLap - 1) * finePath.length + this.checkpointIndex;
        }
    }

    draw(ctx, camera) {
        // Screen position
        const screenX = this.x - camera.x;
        const screenY = this.y - camera.y;

        ctx.save();
        
        // --- DRAW SHADOW ---
        const shadowScale = Math.max(0.4, 1.0 - (this.z / 120));
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.beginPath();
        ctx.ellipse(screenX, screenY + 12, 22 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Translate to horse position (adjust Y for height/jump)
        ctx.translate(screenX, screenY - this.z);
        
        // Handle hit effects
        if (this.isSpinning) {
            ctx.rotate(this.spinTimer * 0.25);
        } else if (this.isKnockedOut) {
            ctx.rotate(Math.PI / 2); // Knocked over on side
        } else {
            ctx.rotate(this.angle);
        }

        // Draw drift particles
        if (this.isDrifting && this.speed > 2) {
            this.drawDriftSparks(ctx);
        }

        // --- DRAW PROCEDURAL HORSE ---
        this.drawProceduralHorse(ctx);

        // --- DRAW SHIELD (Lucky Clover) ---
        if (this.shieldActive) {
            this.drawShield(ctx);
        }

        ctx.restore();
    }

    draw3D(ctx, screenX, screenY, scale, cameraAngle) {
        ctx.save();
        
        // --- DRAW SHADOW (offset vertically based on z height) ---
        const shadowScreenY = screenY + (this.z * scale);
        const shadowScale = Math.max(0.2, 1.0 - (this.z / 90)) * scale;
        
        ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
        ctx.beginPath();
        ctx.ellipse(screenX, shadowScreenY + 11 * scale, 22 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Translate to projected screen position and scale
        ctx.translate(screenX, screenY);
        ctx.scale(scale, scale);
        
        // Handle spin / crash rotation
        if (this.isSpinning) {
            ctx.rotate(this.spinTimer * 0.25);
        } else if (this.isKnockedOut) {
            ctx.rotate(Math.PI / 2); // Fall sideways
        } else {
            // View-relative angle: offset so facing camera's angle = pointing up
            const relAngle = this.angle - cameraAngle;
            ctx.rotate(relAngle - Math.PI / 2);
        }

        // Draw drift sparks relative to local coordinate frame
        if (this.isDrifting && this.speed > 2) {
            this.drawDriftSparks(ctx);
        }

        // Procedural body/head/legs
        this.drawProceduralHorse(ctx);

        // Clover shield bubble
        if (this.shieldActive) {
            this.drawShield(ctx);
        }

        ctx.restore();
    }

    drawProceduralHorse(ctx) {
        // Horse colors
        const coatColor = this.color;
        const hairColor = this.accentColor;
        const saddleColor = "#5c4033";
        const skinColor = "#000000";

        // Gallop math
        const cycle = this.gallopCycle;
        const leg1Angle = Math.sin(cycle) * 0.6;
        const leg2Angle = -Math.sin(cycle) * 0.6;
        const leg3Angle = Math.sin(cycle + Math.PI/2) * 0.6;
        const leg4Angle = -Math.sin(cycle + Math.PI/2) * 0.6;
        const headBob = Math.sin(cycle * 2) * 2;

        // Draw legs (under body)
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.strokeStyle = coatColor;

        // Front Left Leg (Z-depth adjustment)
        ctx.beginPath();
        ctx.moveTo(8, 6);
        ctx.lineTo(8 + Math.sin(leg1Angle) * 12, 14 + Math.cos(leg1Angle) * 4);
        ctx.stroke();

        // Front Right Leg
        ctx.beginPath();
        ctx.moveTo(8, -6);
        ctx.lineTo(8 + Math.sin(leg2Angle) * 12, -14 - Math.cos(leg2Angle) * 4);
        ctx.stroke();

        // Back Left Leg
        ctx.beginPath();
        ctx.moveTo(-12, 6);
        ctx.lineTo(-12 + Math.sin(leg3Angle) * 12, 14 + Math.cos(leg3Angle) * 4);
        ctx.stroke();

        // Back Right Leg
        ctx.beginPath();
        ctx.moveTo(-12, -6);
        ctx.lineTo(-12 + Math.sin(leg4Angle) * 12, -14 - Math.cos(leg4Angle) * 4);
        ctx.stroke();

        // Hooves
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        // Back Hooves
        ctx.beginPath();
        ctx.moveTo(-12 + Math.sin(leg3Angle) * 12, 14 + Math.cos(leg3Angle) * 4);
        ctx.lineTo(-12 + Math.sin(leg3Angle) * 14, 16 + Math.cos(leg3Angle) * 4);
        ctx.stroke();
        // Front Hooves
        ctx.beginPath();
        ctx.moveTo(8 + Math.sin(leg1Angle) * 12, 14 + Math.cos(leg1Angle) * 4);
        ctx.lineTo(8 + Math.sin(leg1Angle) * 14, 16 + Math.cos(leg1Angle) * 4);
        ctx.stroke();

        // Body Oval (Main coat)
        ctx.fillStyle = coatColor;
        ctx.beginPath();
        ctx.ellipse(-2, 0, 16, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Saddle
        ctx.fillStyle = saddleColor;
        ctx.beginPath();
        ctx.ellipse(-3, 0, 8, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.accentColor; // Saddle cloth
        ctx.fillRect(-6, -8, 7, 16);

        // Neck (moves with headbob)
        ctx.strokeStyle = coatColor;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(20, headBob * 0.4);
        ctx.stroke();

        // Head
        ctx.fillStyle = coatColor;
        ctx.beginPath();
        ctx.ellipse(22, headBob * 0.4, 7, 4.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        
        // Mane (Hair)
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.ellipse(14, headBob * 0.4 - 2, 5, 2.5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(19, headBob * 0.4 - 2, 4, 2, -0.4, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(22, headBob * 0.4 - 2.5, 1.8, 0, Math.PI * 2);
        ctx.arc(22, headBob * 0.4 + 2.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.arc(22.3, headBob * 0.4 - 2.5, 0.9, 0, Math.PI * 2);
        ctx.arc(22.3, headBob * 0.4 + 2.5, 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Jockey Helmet / Hat
        ctx.fillStyle = this.accentColor;
        ctx.beginPath();
        ctx.arc(19, headBob * 0.4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Helmet Visor
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(21, headBob * 0.4 - 3);
        ctx.lineTo(24, headBob * 0.4);
        ctx.lineTo(21, headBob * 0.4 + 3);
        ctx.stroke();

        // Waving Tail
        ctx.strokeStyle = hairColor;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.quadraticCurveTo(-22, this.tailWaviness * 25, -28 - Math.abs(this.tailWaviness * 10), this.tailWaviness * 15);
        ctx.stroke();
    }

    drawDriftSparks(ctx) {
        const offsetSide = -this.driftDirection * 15;
        ctx.fillStyle = this.driftCharge > 80 ? "#ffd700" : (this.driftCharge > 40 ? "#00ffff" : "#ffffff");
        
        for (let i = 0; i < 4; i++) {
            const px = -20 - Math.random() * 15;
            const py = offsetSide + (Math.random() - 0.5) * 12;
            const r = 2 + Math.random() * 2;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawShield(ctx) {
        const shieldPulse = 1.0 + Math.sin(Date.now() * 0.015) * 0.08;
        ctx.strokeStyle = "rgba(50, 255, 50, 0.65)";
        ctx.lineWidth = 3;
        ctx.shadowColor = "#32ff32";
        ctx.shadowBlur = 10;
        
        ctx.beginPath();
        ctx.arc(0, 0, 32 * shieldPulse, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.shadowBlur = 0; // reset
        
        // Draw leaves around
        const numLeaves = 4;
        ctx.fillStyle = "rgba(100, 255, 100, 0.8)";
        for (let i = 0; i < numLeaves; i++) {
            const leafAngle = (Date.now() * 0.003) + (i * Math.PI / 2);
            const lx = Math.cos(leafAngle) * 32 * shieldPulse;
            const ly = Math.sin(leafAngle) * 32 * shieldPulse;
            ctx.beginPath();
            ctx.arc(lx, ly, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}
