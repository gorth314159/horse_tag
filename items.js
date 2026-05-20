// Derby Kart - Items, Projectiles, and Particle Systems
import sound from './sound.js';

export class ItemBox {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 24;
        this.active = true;
        this.respawnTimer = 0;
        this.rotation = Math.random() * Math.PI;
    }

    update() {
        this.rotation += 0.04;
        if (!this.active) {
            this.respawnTimer--;
            if (this.respawnTimer <= 0) {
                this.active = true;
            }
        }
    }

    draw(ctx, camera) {
        if (!this.active) return;

        const screenX = this.x - camera.x;
        const screenY = this.y - camera.y;

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(this.rotation);

        // Neon crystal visual (spinning diamond)
        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "rgba(0, 240, 255, 0.4)";
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 18);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        
        ctx.fill();
        ctx.stroke();

        // Inner core
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    draw3D(ctx, screenX, screenY, scale) {
        if (!this.active) return;
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.scale(scale, scale);
        ctx.rotate(this.rotation);

        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "rgba(0, 240, 255, 0.4)";
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 18);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    checkCollision(horse) {
        if (!this.active) return false;
        const dist = Math.hypot(this.x - horse.x, this.y - horse.y);
        // Box hitbox is radius + horse radius (approx 20)
        if (dist < this.radius + 18) {
            this.active = false;
            this.respawnTimer = 300; // 5 seconds respawn
            
            // Trigger item slot machine
            this.triggerItemRoulette(horse);
            return true;
        }
        return false;
    }

    triggerItemRoulette(horse) {
        sound.playItemPickup();
        if (horse.item) return; // already holds item

        horse.itemRollTimer = 60; // 1 second animation in HUD
        
        const itemsList = ['carrot', 'fart', 'horseshoe', 'shield'];
        // Pick random item
        const rand = Math.floor(Math.random() * itemsList.length);
        horse.item = itemsList[rand];
    }
}

export class FartObstacle {
    constructor(x, y, ownerId) {
        this.x = x;
        this.y = y;
        this.radius = 18;
        this.ownerId = ownerId;
        this.active = true;
        this.safeTimer = 60; // Owner cannot hit their own fart for 1 second
        this.scale = 1.0;
        this.pulse = 0;
    }

    update() {
        if (this.safeTimer > 0) this.safeTimer--;
        this.pulse += 0.15;
        this.scale = 1.0 + Math.sin(this.pulse) * 0.1;
    }

    draw(ctx, camera) {
        if (!this.active) return;
        const screenX = this.x - camera.x;
        const screenY = this.y - camera.y;

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.scale(this.scale, this.scale);

        // Spicy fart representation - bubbly gas bubble
        ctx.shadowColor = "#39ff14";
        ctx.shadowBlur = 10;
        
        // Green puddle base
        ctx.fillStyle = "rgba(57, 255, 20, 0.4)";
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();

        // Bubbles
        ctx.fillStyle = "rgba(100, 255, 100, 0.75)";
        ctx.strokeStyle = "#39ff14";
        ctx.lineWidth = 1.5;
        
        ctx.beginPath();
        ctx.arc(-5, -4, 6, 0, Math.PI * 2);
        ctx.arc(6, 3, 5, 0, Math.PI * 2);
        ctx.arc(-2, 7, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    draw3D(ctx, screenX, screenY, scale) {
        if (!this.active) return;
        ctx.save();
        ctx.translate(screenX, screenY);
        // Flatten green puddle vertically for 3D perspective mapping
        ctx.scale(this.scale * scale, this.scale * scale * 0.4);

        ctx.shadowColor = "#39ff14";
        ctx.shadowBlur = 10;
        
        ctx.fillStyle = "rgba(57, 255, 20, 0.4)";
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(100, 255, 100, 0.75)";
        ctx.strokeStyle = "#39ff14";
        ctx.lineWidth = 1.5;
        
        ctx.beginPath();
        ctx.arc(-5, -4, 6, 0, Math.PI * 2);
        ctx.arc(6, 3, 5, 0, Math.PI * 2);
        ctx.arc(-2, 7, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    checkCollision(horse, particles) {
        if (!this.active) return false;
        
        // Owner immunity window
        if (horse.id === this.ownerId && this.safeTimer > 0) return false;
        
        // Jump safety
        if (horse.z > 8) return false;

        const dist = Math.hypot(this.x - horse.x, this.y - horse.y);
        if (dist < this.radius + 15) {
            this.active = false;
            horse.applyItemImpact('fart');

            // Generate green puff particles
            for (let i = 0; i < 20; i++) {
                particles.push(new Particle(this.x, this.y, {
                    color: "rgba(57, 255, 20, 0.8)",
                    vx: (Math.random() - 0.5) * 5,
                    vy: (Math.random() - 0.5) * 5,
                    life: 40 + Math.random() * 20,
                    size: 8 + Math.random() * 12
                }));
            }
            return true;
        }
        return false;
    }
}

export class HomingHorseshoe {
    constructor(x, y, target, owner, track) {
        this.x = x;
        this.y = y;
        this.target = target;
        this.owner = owner;
        this.track = track;
        this.active = true;
        this.speed = 13; // movement speed along track checkpoints
        
        // Find index on finePath closest to thrower
        this.finePathIndex = this.owner.checkpointIndex;
        this.rotation = 0;
        this.lifetime = 400; // max frames
    }

    update(particles) {
        this.lifetime--;
        if (this.lifetime <= 0 || !this.target) {
            this.active = false;
            return;
        }

        this.rotation += 0.3;

        // Advance along track towards target
        // We look at target's checkpoint.
        // We move forward along the fine path array
        const finePath = this.track.finePath;
        const totalPoints = finePath.length;

        // Advance finePathIndex by 12 points per frame (representing horseshoe speed)
        this.finePathIndex = (this.finePathIndex + 10) % totalPoints;
        const currentPt = finePath[this.finePathIndex];
        
        this.x = currentPt.x;
        this.y = currentPt.y;

        // Add glow trail particles
        if (Math.random() < 0.6) {
            particles.push(new Particle(this.x, this.y, {
                color: "rgba(0, 240, 255, 0.7)",
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                life: 25,
                size: 4 + Math.random() * 4
            }));
        }

        // Check distance to target
        const dist = Math.hypot(this.x - this.target.x, this.y - this.target.y);
        
        // Target collision (radius ~22)
        // Also can hit other opponents in the way if they are extremely close
        if (dist < 35) {
            this.explode(this.target, particles);
        }
    }

    explode(hitHorse, particles) {
        this.active = false;
        hitHorse.applyItemImpact('horseshoe');

        // Explode particles
        for (let i = 0; i < 30; i++) {
            particles.push(new Particle(this.x, this.y, {
                color: Math.random() > 0.4 ? "#ff4500" : "#ffd700",
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                life: 30 + Math.random() * 30,
                size: 6 + Math.random() * 8
            }));
        }
    }

    draw(ctx, camera) {
        if (!this.active) return;
        const screenX = this.x - camera.x;
        const screenY = this.y - camera.y;

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(this.rotation);

        // Neon Blue Horseshoe
        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 10;
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 3.5;
        
        ctx.beginPath();
        // Draw U shape (horseshoe)
        ctx.arc(0, 0, 9, 0.25 * Math.PI, 1.75 * Math.PI, false);
        ctx.stroke();
        
        // End caps
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(6, 6, 2.5, 0, Math.PI * 2);
        ctx.arc(6, -6, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    draw3D(ctx, screenX, screenY, scale) {
        if (!this.active) return;
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.scale(scale, scale);
        ctx.rotate(this.rotation);

        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 10;
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 3.5;
        
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0.25 * Math.PI, 1.75 * Math.PI, false);
        ctx.stroke();
        
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(6, 6, 2.5, 0, Math.PI * 2);
        ctx.arc(6, -6, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// Spark and dirt particles
export class Particle {
    constructor(x, y, config) {
        this.x = x;
        this.y = y;
        this.color = config.color || "#ffffff";
        this.vx = config.vx || 0;
        this.vy = config.vy || 0;
        this.maxLife = config.life || 30;
        this.life = this.maxLife;
        this.size = config.size || 5;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        
        // Apply friction
        this.vx *= 0.96;
        this.vy *= 0.96;
        
        this.life--;
    }

    draw(ctx, camera) {
        if (this.life <= 0) return;
        const screenX = this.x - camera.x;
        const screenY = this.y - camera.y;

        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(screenX, screenY, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    draw3D(ctx, screenX, screenY, scale) {
        if (this.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(screenX, screenY, Math.max(1, this.size * scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
