
// 游戏常量
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 600;
const GRAVITY = 0.6;
const GROUND_Y = 520;
const FRICTION = 0.85;

// 获取Canvas和Context
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const gameContainer = document.getElementById('gameContainer');

// 游戏状态枚举
const GameState = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameOver',
    VICTORY: 'victory'
};

// 输入系统
class InputManager {
    constructor() {
        this.keys = {};
        this.keyJustPressed = {};
        
        document.addEventListener('keydown', (e) => {
            if (!this.keys[e.key.toLowerCase()]) {
                this.keyJustPressed[e.key.toLowerCase()] = true;
            }
            this.keys[e.key.toLowerCase()] = true;
            
            // 防止方向键滚动页面
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
                e.preventDefault();
            }
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });
    }
    
    isKeyPressed(key) {
        return this.keys[key.toLowerCase()] || this.keys[key];
    }
    
    isKeyJustPressed(key) {
        const pressed = this.keyJustPressed[key.toLowerCase()] || this.keyJustPressed[key];
        return pressed;
    }
    
    update() {
        this.keyJustPressed = {};
    }
}

// 粒子系统
class Particle {
    constructor(x, y, vx, vy, color, life, size) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.life = life;
        this.maxLife = life;
        this.size = size;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.2;
        this.life--;
    }
    
    draw(ctx, cameraX) {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - cameraX, this.y, this.size, this.size);
        ctx.globalAlpha = 1;
    }
    
    isDead() {
        return this.life <= 0;
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }
    
    emit(x, y, color, count = 10, spread = 5) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * spread + 2;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            this.particles.push(new Particle(x, y, vx, vy, color, 30 + Math.random() * 20, 3 + Math.random() * 3));
        }
    }
    
    emitHitEffect(x, y) {
        this.emit(x, y, '#e94560', 15, 8);
        this.emit(x, y, '#ffd93d', 8, 4);
    }
    
    emitDeathEffect(x, y) {
        for (let i = 0; i < 30; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 10 + 3;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed - 5;
            this.particles.push(new Particle(x, y, vx, vy, '#e94560', 50, 4 + Math.random() * 4));
        }
        this.emit(x, y, '#ffd93d', 20, 6);
    }
    
    emitSkillEffect(x, y, color) {
        for (let i = 0; i < 40; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 12 + 5;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            this.particles.push(new Particle(x, y, vx, vy, color, 40, 5 + Math.random() * 5));
        }
    }
    
    update() {
        this.particles = this.particles.filter(p => {
            p.update();
            return !p.isDead();
        });
    }
    
    draw(ctx, cameraX) {
        this.particles.forEach(p => p.draw(ctx, cameraX));
    }
}

// 伤害数字系统
class DamageNumber {
    constructor(x, y, damage, isCrit = false) {
        this.x = x;
        this.y = y;
        this.damage = damage;
        this.isCrit = isCrit;
        this.life = 60;
        this.maxLife = 60;
        this.vy = -2;
    }
    
    update() {
        this.y += this.vy;
        this.vy += 0.05;
        this.life--;
    }
    
    draw(ctx, cameraX) {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        
        if (this.isCrit) {
            ctx.fillStyle = '#ffd93d';
            ctx.font = 'bold 28px Arial';
        } else {
            ctx.fillStyle = '#e94560';
            ctx.font = 'bold 20px Arial';
        }
        
        ctx.textAlign = 'center';
        ctx.fillText(Math.floor(this.damage), this.x - cameraX, this.y);
        ctx.globalAlpha = 1;
    }
    
    isDead() {
        return this.life <= 0;
    }
}

// 动画类
class Animation {
    constructor(frames, frameRate, loop = true) {
        this.frames = frames;
        this.frameRate = frameRate;
        this.loop = loop;
        this.currentFrame = 0;
        this.frameTimer = 0;
        this.finished = false;
    }
    
    update() {
        this.frameTimer++;
        if (this.frameTimer >= this.frameRate) {
            this.frameTimer = 0;
            this.currentFrame++;
            if (this.currentFrame >= this.frames.length) {
                if (this.loop) {
                    this.currentFrame = 0;
                } else {
                    this.finished = true;
                    this.currentFrame = this.frames.length - 1;
                }
            }
        }
    }
    
    getCurrentFrame() {
        return this.frames[this.currentFrame];
    }
    
    reset() {
        this.currentFrame = 0;
        this.frameTimer = 0;
        this.finished = false;
    }
    
    isFinished() {
        return this.finished;
    }
}

// 火柴人绘制器 - 优化版
class StickFigure {
    static draw(ctx, x, y, facing, state, frame, color = '#fff', scale = 1, velocityY = 0, isAttacking = false, attackProgress = 0) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(facing * scale, scale);
        
        const bodyColor = color;
        const limbColor = color;
        
        ctx.strokeStyle = bodyColor;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        const baseHeadY = -60;
        const baseTorsoTop = -40;
        const baseTorsoBottom = 0;
        const baseHipY = 5;
        
        const torsoBobY = Math.sin(frame * 0.15) * 2;
        const headBobY = torsoBobY * 0.5;
        
        let headY = baseHeadY + headBobY;
        let torsoTop = baseTorsoTop + torsoBobY;
        let torsoBottom = baseTorsoBottom + torsoBobY;
        let hipY = baseHipY + torsoBobY;
        
        let shoulderY = torsoTop + 8;
        let hipCenterY = hipY;
        
        const walkCycle = (frame % 60) / 60;
        const runCycle = (frame % 40) / 40;
        const jumpPhase = velocityY < 0 ? 'rising' : (velocityY > 5 ? 'falling' : 'peak');
        
        const pose = this.getPose(state, frame, walkCycle, runCycle, jumpPhase, velocityY, isAttacking, attackProgress);
        
        const {
            leftArmUpAngle, leftArmDownAngle,
            rightArmUpAngle, rightArmDownAngle,
            leftLegUpAngle, leftLegDownAngle,
            rightLegUpAngle, rightLegDownAngle,
            torsoLean, hipSway, headTilt
        } = pose;
        
        ctx.save();
        ctx.translate(hipSway, 0);
        
        ctx.save();
        ctx.rotate(torsoLean);
        ctx.translate(0, torsoBobY * 0.3);
        
        ctx.strokeStyle = bodyColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, torsoTop);
        ctx.lineTo(0, torsoBottom);
        ctx.stroke();
        
        ctx.save();
        ctx.translate(0, headY + 20);
        ctx.rotate(headTilt);
        ctx.beginPath();
        ctx.arc(0, -20, 12, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.arc(3, -22, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        
        this.drawArm(
            ctx, 
            0, shoulderY, 
            leftArmUpAngle, leftArmDownAngle, 
            true, limbColor
        );
        
        this.drawArm(
            ctx, 
            0, shoulderY, 
            rightArmUpAngle, rightArmDownAngle, 
            false, limbColor
        );
        
        ctx.restore();
        
        this.drawLeg(
            ctx, 
            -3, hipCenterY, 
            leftLegUpAngle, leftLegDownAngle, 
            true, limbColor
        );
        
        this.drawLeg(
            ctx, 
            3, hipCenterY, 
            rightLegUpAngle, rightLegDownAngle, 
            false, limbColor
        );
        
        ctx.restore();
        
        if (state === 'attack' || state === 'skill') {
            this.drawWeapon(ctx, state, frame, rightArmUpAngle, rightArmDownAngle, shoulderY, isAttacking, attackProgress);
        }
        
        ctx.restore();
    }
    
    static getPose(state, frame, walkCycle, runCycle, jumpPhase, velocityY, isAttacking, attackProgress) {
        let pose = {
            leftArmUpAngle: 0, leftArmDownAngle: 0,
            rightArmUpAngle: 0, rightArmDownAngle: 0,
            leftLegUpAngle: 0, leftLegDownAngle: 0,
            rightLegUpAngle: 0, rightLegDownAngle: 0,
            torsoLean: 0, hipSway: 0, headTilt: 0
        };
        
        switch (state) {
            case 'idle':
                pose = this.getIdlePose(frame, walkCycle);
                break;
                
            case 'walk':
                pose = this.getWalkPose(frame, walkCycle);
                break;
                
            case 'run':
                pose = this.getRunPose(frame, runCycle);
                break;
                
            case 'jump':
                pose = this.getJumpPose(frame, jumpPhase, velocityY);
                break;
                
            case 'attack':
                pose = this.getAttackPose(frame, isAttacking, attackProgress);
                break;
                
            case 'skill':
                pose = this.getSkillPose(frame);
                break;
                
            case 'hurt':
                pose = this.getHurtPose();
                break;
                
            case 'dead':
                pose = this.getDeadPose();
                break;
        }
        
        return pose;
    }
    
    static getIdlePose(frame, cycle) {
        const breathe = Math.sin(frame * 0.08) * 0.1;
        const sway = Math.sin(frame * 0.12) * 0.05;
        
        return {
            leftArmUpAngle: 0.2 + breathe + sway,
            leftArmDownAngle: -0.3,
            rightArmUpAngle: 0.2 + breathe - sway,
            rightArmDownAngle: -0.3,
            leftLegUpAngle: -0.05 + sway * 0.5,
            leftLegDownAngle: 0.1,
            rightLegUpAngle: -0.05 - sway * 0.5,
            rightLegDownAngle: 0.1,
            torsoLean: Math.sin(frame * 0.08) * 0.05,
            hipSway: Math.sin(frame * 0.08) * 1,
            headTilt: -Math.sin(frame * 0.08) * 0.025
        };
    }
    
    static getWalkPose(frame, cycle) {
        const phase = cycle * Math.PI * 2;
        
        const legSwing = Math.sin(phase) * 0.6;
        const armSwing = Math.sin(phase) * 0.5;
        
        return {
            leftArmUpAngle: 0.3 - armSwing,
            leftArmDownAngle: -0.4,
            rightArmUpAngle: 0.3 + armSwing,
            rightArmDownAngle: -0.4,
            leftLegUpAngle: -0.3 + legSwing,
            leftLegDownAngle: this.calculateKneeAngle(legSwing, false),
            rightLegUpAngle: -0.3 - legSwing,
            rightLegDownAngle: this.calculateKneeAngle(-legSwing, false),
            torsoLean: -0.1,
            hipSway: Math.sin(phase) * 4,
            headTilt: 0
        };
    }
    
    static getRunPose(frame, cycle) {
        const phase = cycle * Math.PI * 2;
        const intensity = 1.5;
        
        const legSwing = Math.sin(phase) * 1.0 * intensity;
        const armSwing = Math.sin(phase) * 0.8 * intensity;
        
        return {
            leftArmUpAngle: 0.5 - armSwing,
            leftArmDownAngle: -0.6,
            rightArmUpAngle: 0.5 + armSwing,
            rightArmDownAngle: -0.6,
            leftLegUpAngle: -0.5 + legSwing,
            leftLegDownAngle: this.calculateKneeAngle(legSwing, true),
            rightLegUpAngle: -0.5 - legSwing,
            rightLegDownAngle: this.calculateKneeAngle(-legSwing, true),
            torsoLean: -0.25,
            hipSway: Math.sin(phase) * 6,
            headTilt: 0.1
        };
    }
    
    static getJumpPose(frame, phase, velocityY) {
        if (phase === 'rising') {
            return {
                leftArmUpAngle: -1.0,
                leftArmDownAngle: -0.8,
                rightArmUpAngle: -1.0,
                rightArmDownAngle: -0.8,
                leftLegUpAngle: -0.6,
                leftLegDownAngle: 0.5,
                rightLegUpAngle: -0.6,
                rightLegDownAngle: 0.5,
                torsoLean: -0.15,
                hipSway: 0,
                headTilt: 0.1
            };
        } else if (phase === 'peak') {
            return {
                leftArmUpAngle: -0.5,
                leftArmDownAngle: -0.3,
                rightArmUpAngle: -0.5,
                rightArmDownAngle: -0.3,
                leftLegUpAngle: -0.2,
                leftLegDownAngle: 0.2,
                rightLegUpAngle: -0.2,
                rightLegDownAngle: 0.2,
                torsoLean: 0,
                hipSway: 0,
                headTilt: 0
            };
        } else {
            return {
                leftArmUpAngle: 0.2,
                leftArmDownAngle: -0.2,
                rightArmUpAngle: 0.2,
                rightArmDownAngle: -0.2,
                leftLegUpAngle: -0.8,
                leftLegDownAngle: 0.8,
                rightLegUpAngle: -0.8,
                rightLegDownAngle: 0.8,
                torsoLean: 0.1,
                hipSway: 0,
                headTilt: -0.05
            };
        }
    }
    
    static getAttackPose(frame, isAttacking, attackProgress) {
        const swingProgress = attackProgress;
        
        let rightArmUp, rightArmDown, leftLegUp, rightLegUp;
        const leftArmUp = 0.2 - swingProgress * 0.3;
        const leftArmDown = -0.4;
        const leftLegDown = 0.3;
        const rightLegDown = 0.1;
        
        const windupPhase = swingProgress < 0.3;
        const swingPhase = swingProgress >= 0.3 && swingProgress < 0.7;
        const followPhase = swingProgress >= 0.7;
        
        if (windupPhase) {
            const p = swingProgress / 0.3;
            rightArmUp = -0.5 - p * 1.0;
            rightArmDown = -0.2 - p * 0.3;
            leftLegUp = -0.1;
            rightLegUp = -0.2;
        } else if (swingPhase) {
            const p = (swingProgress - 0.3) / 0.4;
            const swingAngle = Math.sin(p * Math.PI) * 1.5;
            rightArmUp = -1.5 + swingAngle;
            rightArmDown = -0.5 + swingAngle * 0.3;
            leftLegUp = -0.4 + p * 0.3;
            rightLegUp = -0.1;
        } else {
            const p = (swingProgress - 0.7) / 0.3;
            rightArmUp = 0.0 - p * 0.3;
            rightArmDown = -0.3;
            leftLegUp = -0.1;
            rightLegUp = -0.1;
        }
        
        return {
            leftArmUpAngle: leftArmUp,
            leftArmDownAngle: leftArmDown,
            rightArmUpAngle: rightArmUp,
            rightArmDownAngle: rightArmDown,
            leftLegUpAngle: leftLegUp,
            leftLegDownAngle: leftLegDown,
            rightLegUpAngle: rightLegUp,
            rightLegDownAngle: rightLegDown,
            torsoLean: -0.2 + swingProgress * 0.4,
            hipSway: -2 + swingProgress * 4,
            headTilt: 0.15
        };
    }
    
    static getSkillPose(frame) {
        return {
            leftArmUpAngle: -2.0,
            leftArmDownAngle: -0.3,
            rightArmUpAngle: 1.8,
            rightArmDownAngle: 0.5,
            leftLegUpAngle: -0.3,
            leftLegDownAngle: 0.2,
            rightLegUpAngle: 0.3,
            rightLegDownAngle: -0.2,
            torsoLean: -0.3,
            hipSway: Math.sin(frame * 0.5) * 2,
            headTilt: 0.2
        };
    }
    
    static getHurtPose() {
        return {
            leftArmUpAngle: 1.5,
            leftArmDownAngle: 0.8,
            rightArmUpAngle: 1.3,
            rightArmDownAngle: 0.6,
            leftLegUpAngle: -0.8,
            leftLegDownAngle: -0.3,
            rightLegUpAngle: 0.6,
            rightLegDownAngle: 0.4,
            torsoLean: 0.3,
            hipSway: 0,
            headTilt: 0.3
        };
    }
    
    static getDeadPose() {
        return {
            leftArmUpAngle: 2.0,
            leftArmDownAngle: 1.2,
            rightArmUpAngle: 1.8,
            rightArmDownAngle: 1.0,
            leftLegUpAngle: 1.0,
            leftLegDownAngle: 0.8,
            rightLegUpAngle: -0.5,
            rightLegDownAngle: -0.3,
            torsoLean: 0.8,
            hipSway: 0,
            headTilt: 0.5
        };
    }
    
    static drawArm(ctx, shoulderX, shoulderY, upAngle, downAngle, isLeft, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        
        const upperArmLength = 18;
        const lowerArmLength = 16;
        
        const dir = isLeft ? 1 : -1;
        const baseAngle = isLeft ? Math.PI / 2 : -Math.PI / 2;
        
        const elbowX = shoulderX + Math.cos(baseAngle + upAngle * dir) * upperArmLength * dir;
        const elbowY = shoulderY + Math.sin(baseAngle + upAngle * dir) * upperArmLength;
        
        ctx.beginPath();
        ctx.moveTo(shoulderX, shoulderY);
        ctx.lineTo(elbowX, elbowY);
        ctx.stroke();
        
        const wristX = elbowX + Math.cos(baseAngle + (upAngle + downAngle) * dir) * lowerArmLength * dir;
        const wristY = elbowY + Math.sin(baseAngle + (upAngle + downAngle) * dir) * lowerArmLength;
        
        ctx.beginPath();
        ctx.moveTo(elbowX, elbowY);
        ctx.lineTo(wristX, wristY);
        ctx.stroke();
        
        return { wristX, wristY };
    }
    
    static drawLeg(ctx, hipX, hipY, upAngle, downAngle, isLeft, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        
        const upperLegLength = 22;
        const lowerLegLength = 20;
        
        const dir = isLeft ? 1 : -1;
        const baseAngle = Math.PI / 2;
        
        const kneeX = hipX + Math.cos(baseAngle + upAngle * dir) * upperLegLength;
        const kneeY = hipY + Math.sin(baseAngle + upAngle * dir) * upperLegLength;
        
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.stroke();
        
        const ankleX = kneeX + Math.cos(baseAngle + (upAngle + downAngle) * dir) * lowerLegLength;
        const ankleY = kneeY + Math.sin(baseAngle + (upAngle + downAngle) * dir) * lowerLegLength;
        
        ctx.beginPath();
        ctx.moveTo(kneeX, kneeY);
        ctx.lineTo(ankleX, ankleY);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(ankleX, ankleY);
        ctx.lineTo(ankleX + dir * 8, ankleY);
        ctx.stroke();
    }
    
    static calculateKneeAngle(hipAngle, isRunning) {
        const minKneeBend = isRunning ? 0.2 : 0.1;
        const maxKneeBend = isRunning ? 1.0 : 0.6;
        
        const normalizedHip = (hipAngle + 1.0) / 2.0;
        const kneeBend = Math.sin(normalizedHip * Math.PI) * maxKneeBend;
        
        return Math.max(minKneeBend, kneeBend);
    }
    
    static drawWeapon(ctx, state, frame, armUpAngle, armDownAngle, shoulderY, isAttacking, attackProgress) {
        ctx.save();
        
        const baseAngle = -Math.PI / 2;
        const wristAngle = baseAngle + armUpAngle + armDownAngle;
        
        const upperArmLength = 18;
        const lowerArmLength = 16;
        
        const elbowX = Math.cos(baseAngle + armUpAngle * -1) * upperArmLength * -1;
        const elbowY = shoulderY + Math.sin(baseAngle + armUpAngle * -1) * upperArmLength;
        
        const wristX = elbowX + Math.cos(baseAngle + (armUpAngle + armDownAngle) * -1) * lowerArmLength * -1;
        const wristY = elbowY + Math.sin(baseAngle + (armUpAngle + armDownAngle) * -1) * lowerArmLength;
        
        const weaponLength = 35;
        const weaponAngle = wristAngle;
        
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 5;
        
        if (state === 'attack' && isAttacking) {
            const swingProgress = attackProgress;
            
            let swingAngle = weaponAngle;
            if (swingProgress < 0.3) {
                const p = swingProgress / 0.3;
                swingAngle = wristAngle - 1.0 + p * 0.5;
            } else if (swingProgress < 0.7) {
                const p = (swingProgress - 0.3) / 0.4;
                swingAngle = wristAngle - 0.5 + p * 1.8;
            } else {
                const p = (swingProgress - 0.7) / 0.3;
                swingAngle = wristAngle + 1.3 - p * 0.5;
            }
            
            const tipX = wristX + Math.cos(swingAngle) * weaponLength;
            const tipY = wristY + Math.sin(swingAngle) * weaponLength;
            
            ctx.beginPath();
            ctx.moveTo(wristX, wristY);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
            
            if (swingProgress >= 0.3 && swingProgress < 0.7) {
                ctx.strokeStyle = 'rgba(233, 69, 96, 0.6)';
                ctx.lineWidth = 20;
                ctx.beginPath();
                
                const startAngle = swingAngle - 0.6;
                const endAngle = swingAngle + 0.6;
                const arcCenterX = wristX;
                const arcCenterY = wristY;
                
                ctx.arc(arcCenterX, arcCenterY, weaponLength, startAngle, endAngle);
                ctx.stroke();
                
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
                ctx.lineWidth = 8;
                ctx.beginPath();
                ctx.arc(arcCenterX, arcCenterY, weaponLength - 5, startAngle + 0.1, endAngle - 0.1);
                ctx.stroke();
            }
        } else {
            const tipX = wristX + Math.cos(weaponAngle) * weaponLength;
            const tipY = wristY + Math.sin(weaponAngle) * weaponLength;
            
            ctx.beginPath();
            ctx.moveTo(wristX, wristY);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
        }
        
        ctx.restore();
    }
}

// 玩家类
class Player {
    constructor(game) {
        this.game = game;
        this.reset();
    }
    
    reset() {
        this.x = 200;
        this.y = GROUND_Y;
        this.width = 40;
        this.height = 80;
        this.vx = 0;
        this.vy = 0;
        this.facing = 1;
        this.state = 'idle';
        this.animFrame = 0;
        this.onGround = true;
        this.isAttacking = false;
        this.attackTimer = 0;
        this.attackCooldown = 0;
        this.invincible = false;
        this.invincibleTimer = 0;
        this.attackHitbox = null;
        this.isUsingSkill = false;
        this.skillTimer = 0;
        
        const upgrades = this.game.playerData.upgrades;
        this.maxHealth = 100 + (upgrades.health - 1) * 20;
        this.health = this.maxHealth;
        this.maxEnergy = 100;
        this.energy = this.maxEnergy;
        this.baseAttack = 15 + (upgrades.attack - 1) * 5;
        this.critChance = 0.1 + (upgrades.crit - 1) * 0.05;
        this.moveSpeed = 5 + (upgrades.speed - 1) * 0.8;
        this.jumpPower = -14;
        
        this.skills = {
            1: { name: '闪电斩', cooldown: 0, maxCooldown: 180, damage: 50 + (upgrades.skill1 - 1) * 15, energyCost: 30, color: '#4ecdc4' },
            2: { name: '烈焰冲', cooldown: 0, maxCooldown: 240, damage: 80 + (upgrades.skill2 - 1) * 20, energyCost: 50, color: '#e94560' },
            3: { name: '疾风步', cooldown: 0, maxCooldown: 300, damage: 0, energyCost: 40, color: '#ffd93d' }
        };
    }
    
    update(input) {
        this.animFrame++;
        this.energy = Math.min(this.maxEnergy, this.energy + 0.15);
        
        for (let key in this.skills) {
            if (this.skills[key].cooldown > 0) {
                this.skills[key].cooldown--;
            }
        }
        
        if (this.invincible) {
            this.invincibleTimer--;
            if (this.invincibleTimer <= 0) {
                this.invincible = false;
            }
        }
        
        if (this.attackCooldown > 0) {
            this.attackCooldown--;
        }
        
        if (this.isAttacking) {
            this.attackTimer--;
            if (this.attackTimer <= 0) {
                this.isAttacking = false;
                this.attackHitbox = null;
            }
            return;
        }
        
        if (this.isUsingSkill) {
            this.skillTimer--;
            if (this.skillTimer <= 0) {
                this.isUsingSkill = false;
            }
            return;
        }
        
        let moveInput = 0;
        if (input.isKeyPressed('a') || input.isKeyPressed('arrowleft')) moveInput = -1;
        if (input.isKeyPressed('d') || input.isKeyPressed('arrowright')) moveInput = 1;
        
        if (moveInput !== 0) {
            this.facing = moveInput;
            this.vx = moveInput * this.moveSpeed;
            this.state = this.onGround ? 'walk' : 'jump';
        } else {
            this.vx *= FRICTION;
            if (this.onGround && Math.abs(this.vx) < 0.5) {
                this.vx = 0;
                this.state = 'idle';
            }
        }
        
        if (input.isKeyJustPressed('k') || input.isKeyJustPressed('w') || input.isKeyJustPressed('arrowup')) {
            if (this.onGround) {
                this.vy = this.jumpPower;
                this.onGround = false;
                this.state = 'jump';
                this.game.particles.emit(this.x, this.y, '#667eea', 5, 3);
            }
        }
        
        if (input.isKeyJustPressed('j')) {
            this.attack();
        }
        
        if (input.isKeyJustPressed('1')) this.useSkill(1);
        if (input.isKeyJustPressed('2')) this.useSkill(2);
        if (input.isKeyJustPressed('3')) this.useSkill(3);
        
        this.vy += GRAVITY;
        this.x += this.vx;
        this.y += this.vy;
        
        this.checkCollisions();
        
        if (this.x < 20) this.x = 20;
        if (this.y > GROUND_Y) {
            this.y = GROUND_Y;
            this.vy = 0;
            if (!this.onGround) {
                this.onGround = true;
                this.state = 'idle';
            }
        }
    }
    
    attack() {
        if (this.attackCooldown > 0 || this.isAttacking) return;
        
        this.isAttacking = true;
        this.state = 'attack';
        this.attackTimer = 20;
        this.attackCooldown = 25;
        
        const attackRange = 70;
        const attackWidth = 60;
        this.attackHitbox = {
            x: this.x + this.facing * 30,
            y: this.y - 60,
            width: attackRange,
            height: attackWidth
        };
        
        this.game.combo++;
        this.game.comboTimer = 120;
    }
    
    useSkill(skillNum) {
        const skill = this.skills[skillNum];
        if (!skill || skill.cooldown > 0 || this.energy < skill.energyCost) return;
        
        this.energy -= skill.energyCost;
        skill.cooldown = skill.maxCooldown;
        this.isUsingSkill = true;
        this.skillTimer = 30;
        this.state = 'skill';
        
        if (skillNum === 1) {
            const hitbox = {
                x: this.x + this.facing * 50,
                y: this.y - 80,
                width: 150,
                height: 100
            };
            this.game.particles.emitSkillEffect(this.x + this.facing * 100, this.y - 40, skill.color);
            this.dealSkillDamage(hitbox, skill.damage);
        } else if (skillNum === 2) {
            const dashDistance = this.facing * 200;
            this.x += dashDistance;
            const hitbox = {
                x: this.x - 80,
                y: this.y - 80,
                width: 200,
                height: 100
            };
            this.game.particles.emitSkillEffect(this.x, this.y - 40, skill.color);
            this.dealSkillDamage(hitbox, skill.damage);
        } else if (skillNum === 3) {
            this.invincible = true;
            this.invincibleTimer = 120;
            this.moveSpeed *= 2;
            setTimeout(() => {
                this.moveSpeed = 5 + (this.game.playerData.upgrades.speed - 1) * 0.8;
            }, 2000);
            this.game.particles.emitSkillEffect(this.x, this.y - 40, skill.color);
        }
        
        this.game.updateSkillUI();
    }
    
    dealSkillDamage(hitbox, baseDamage) {
        const isCrit = Math.random() < this.critChance;
        const damage = baseDamage * (isCrit ? 2 : 1);
        
        this.game.enemies.forEach(enemy => {
            if (this.checkHitboxCollision(hitbox, enemy)) {
                enemy.takeDamage(damage, isCrit);
                this.game.particles.emitHitEffect(enemy.x, enemy.y - 40);
                this.game.addScore(100);
                this.game.combo++;
                this.game.comboTimer = 120;
            }
        });
    }
    
    checkCollisions() {
        this.game.currentLevel.platforms.forEach(platform => {
            if (this.vy > 0 &&
                this.x + this.width / 2 > platform.x &&
                this.x - this.width / 2 < platform.x + platform.width &&
                this.y < platform.y &&
                this.y + this.vy >= platform.y) {
                this.y = platform.y;
                this.vy = 0;
                this.onGround = true;
            }
        });
    }
    
    takeDamage(amount) {
        if (this.invincible) return;
        
        this.health -= amount;
        this.invincible = true;
        this.invincibleTimer = 60;
        this.state = 'hurt';
        
        this.game.combo = 0;
        this.game.shakeScreen(10);
        this.game.particles.emitHitEffect(this.x, this.y - 40);
        
        if (this.health <= 0) {
            this.health = 0;
            this.state = 'dead';
            this.game.gameOver(false);
        }
        
        this.game.updateHUD();
    }
    
    checkHitboxCollision(hitbox, entity) {
        return hitbox.x < entity.x + entity.width / 2 &&
               hitbox.x + hitbox.width > entity.x - entity.width / 2 &&
               hitbox.y < entity.y &&
               hitbox.y + hitbox.height > entity.y - entity.height;
    }
    
    getHitbox() {
        return {
            x: this.x - this.width / 2,
            y: this.y - this.height,
            width: this.width,
            height: this.height
        };
    }
    
    draw(ctx, cameraX) {
        if (this.invincible && Math.floor(this.animFrame / 5) % 2 === 0) {
            ctx.globalAlpha = 0.5;
        }
        
        const attackProgress = this.isAttacking ? (1 - this.attackTimer / 20) : 0;
        
        StickFigure.draw(
            ctx,
            this.x - cameraX,
            this.y,
            this.facing,
            this.state,
            this.animFrame,
            '#667eea',
            1,
            this.vy,
            this.isAttacking,
            attackProgress
        );
        
        ctx.globalAlpha = 1;
    }
}

// 敌人基类
class Enemy {
    constructor(x, y, game) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 70;
        this.vx = 0;
        this.vy = 0;
        this.facing = -1;
        this.state = 'idle';
        this.animFrame = 0;
        this.health = 30;
        this.maxHealth = 30;
        this.damage = 10;
        this.speed = 2;
        this.onGround = true;
        this.isAttacking = false;
        this.attackTimer = 0;
        this.attackCooldown = 0;
        this.attackRange = 50;
        this.detectionRange = 300;
        this.type = 'basic';
        this.color = '#e94560';
        this.scoreValue = 50;
        this.coinValue = 5;
    }
    
    update() {
        this.animFrame++;
        
        const player = this.game.player;
        const dx = player.x - this.x;
        const dist = Math.abs(dx);
        
        if (this.attackCooldown > 0) this.attackCooldown--;
        
        if (this.isAttacking) {
            this.attackTimer--;
            if (this.attackTimer <= 0) {
                this.isAttacking = false;
            }
            return;
        }
        
        if (dist < this.detectionRange && dist > this.attackRange) {
            this.facing = dx > 0 ? 1 : -1;
            this.vx = this.facing * this.speed;
            this.state = 'walk';
        } else if (dist <= this.attackRange) {
            this.facing = dx > 0 ? 1 : -1;
            this.vx = 0;
            this.attack();
        } else {
            this.vx = 0;
            this.state = 'idle';
        }
        
        this.vy += GRAVITY;
        this.x += this.vx;
        this.y += this.vy;
        
        if (this.y > GROUND_Y) {
            this.y = GROUND_Y;
            this.vy = 0;
            this.onGround = true;
        }
    }
    
    attack() {
        if (this.attackCooldown > 0) return;
        
        this.isAttacking = true;
        this.state = 'attack';
        this.attackTimer = 25;
        this.attackCooldown = 80;
        
        setTimeout(() => {
            if (this.game.state !== GameState.PLAYING) return;
            
            const player = this.game.player;
            const dx = player.x - this.x;
            const dist = Math.abs(dx);
            
            if (dist < this.attackRange + 30) {
                player.takeDamage(this.damage);
            }
        }, 200);
    }
    
    takeDamage(amount, isCrit = false) {
        this.health -= amount;
        this.state = 'hurt';
        
        this.game.damageNumbers.push(new DamageNumber(this.x, this.y - 80, amount, isCrit));
        this.game.particles.emitHitEffect(this.x, this.y - 40);
        this.game.shakeScreen(5);
        
        if (this.health <= 0) {
            this.die();
        }
    }
    
    die() {
        this.game.addScore(this.scoreValue * (1 + this.game.combo * 0.1));
        this.game.addCoins(this.coinValue);
        this.game.particles.emitDeathEffect(this.x, this.y - 40);
        this.game.enemies = this.game.enemies.filter(e => e !== this);
    }
    
    getHitbox() {
        return {
            x: this.x - this.width / 2,
            y: this.y - this.height,
            width: this.width,
            height: this.height
        };
    }
    
    draw(ctx, cameraX) {
        const attackProgress = this.isAttacking ? (1 - this.attackTimer / 25) : 0;
        
        StickFigure.draw(
            ctx,
            this.x - cameraX,
            this.y,
            this.facing,
            this.state,
            this.animFrame,
            this.color,
            0.9,
            this.vy,
            this.isAttacking,
            attackProgress
        );
        
        const barWidth = 40;
        const barHeight = 6;
        const barX = this.x - cameraX - barWidth / 2;
        const barY = this.y - this.height - 20;
        
        ctx.fillStyle = '#333';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = healthPercent > 0.3 ? '#4ecdc4' : '#e94560';
        ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
    }
}

// 快速敌人
class FastEnemy extends Enemy {
    constructor(x, y, game) {
        super(x, y, game);
        this.speed = 4;
        this.health = 20;
        this.maxHealth = 20;
        this.damage = 8;
        this.type = 'fast';
        this.color = '#ffd93d';
        this.attackRange = 40;
        this.detectionRange = 400;
        this.scoreValue = 75;
        this.coinValue = 8;
    }
}

// 重装敌人
class HeavyEnemy extends Enemy {
    constructor(x, y, game) {
        super(x, y, game);
        this.speed = 1;
        this.health = 80;
        this.maxHealth = 80;
        this.damage = 25;
        this.type = 'heavy';
        this.color = '#a855f7';
        this.attackRange = 60;
        this.detectionRange = 200;
        this.scoreValue = 150;
        this.coinValue = 15;
        this.width = 50;
        this.height = 85;
    }
}

// 远程敌人
class RangedEnemy extends Enemy {
    constructor(x, y, game) {
        super(x, y, game);
        this.speed = 1.5;
        this.health = 25;
        this.maxHealth = 25;
        this.damage = 15;
        this.type = 'ranged';
        this.color = '#f97316';
        this.attackRange = 250;
        this.detectionRange = 350;
        this.scoreValue = 100;
        this.coinValue = 12;
        this.projectiles = [];
    }
    
    update() {
        this.animFrame++;
        
        const player = this.game.player;
        const dx = player.x - this.x;
        const dist = Math.abs(dx);
        
        if (this.attackCooldown > 0) this.attackCooldown--;
        
        if (dist < this.detectionRange && dist > this.attackRange) {
            this.facing = dx > 0 ? 1 : -1;
            this.vx = this.facing * this.speed;
            this.state = 'walk';
        } else if (dist <= this.attackRange && dist > 100) {
            this.facing = dx > 0 ? 1 : -1;
            this.vx = 0;
            this.attack();
        } else if (dist <= 100) {
            this.facing = dx > 0 ? -1 : 1;
            this.vx = this.facing * this.speed;
            this.state = 'walk';
        } else {
            this.vx = 0;
            this.state = 'idle';
        }
        
        this.vy += GRAVITY;
        this.x += this.vx;
        this.y += this.vy;
        
        if (this.y > GROUND_Y) {
            this.y = GROUND_Y;
            this.vy = 0;
            this.onGround = true;
        }
        
        this.updateProjectiles();
    }
    
    attack() {
        if (this.attackCooldown > 0) return;
        
        this.isAttacking = true;
        this.state = 'attack';
        this.attackTimer = 25;
        this.attackCooldown = 100;
        
        setTimeout(() => {
            if (this.game.state !== GameState.PLAYING) return;
            
            this.projectiles.push({
                x: this.x,
                y: this.y - 40,
                vx: this.facing * 8,
                vy: 0,
                damage: this.damage,
                life: 80
            });
        }, 300);
    }
    
    updateProjectiles() {
        this.projectiles = this.projectiles.filter(proj => {
            proj.x += proj.vx;
            proj.y += proj.vy;
            proj.life--;
            
            const player = this.game.player;
            if (Math.abs(proj.x - player.x) < 30 && Math.abs(proj.y - (player.y - 40)) < 50) {
                player.takeDamage(proj.damage);
                return false;
            }
            
            return proj.life > 0;
        });
    }
    
    draw(ctx, cameraX) {
        super.draw(ctx, cameraX);
        
        this.projectiles.forEach(proj => {
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(proj.x - cameraX, proj.y, 8, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = 'rgba(249, 115, 22, 0.5)';
            ctx.beginPath();
            ctx.arc(proj.x - cameraX - proj.vx, proj.y, 6, 0, Math.PI * 2);
            ctx.fill();
        });
    }
}

// Boss类
class Boss extends Enemy {
    constructor(x, y, game) {
        super(x, y, game);
        this.speed = 2;
        this.health = 500;
        this.maxHealth = 500;
        this.damage = 30;
        this.type = 'boss';
        this.color = '#dc2626';
        this.attackRange = 100;
        this.detectionRange = 500;
        this.scoreValue = 1000;
        this.coinValue = 100;
        this.width = 70;
        this.height = 100;
        
        this.phase = 1;
        this.specialCooldown = 0;
        this.isCharging = false;
        this.chargeTimer = 0;
        this.projectiles = [];
        this.name = '暗影领主';
    }
    
    update() {
        this.animFrame++;
        
        if (this.health <= this.maxHealth * 0.5 && this.phase === 1) {
            this.phase = 2;
            this.speed = 3;
            this.damage = 40;
            this.game.showBossMessage('暗影领主进入狂暴状态！');
        }
        
        const player = this.game.player;
        const dx = player.x - this.x;
        const dist = Math.abs(dx);
        
        if (this.attackCooldown > 0) this.attackCooldown--;
        if (this.specialCooldown > 0) this.specialCooldown--;
        
        if (this.isCharging) {
            this.chargeTimer--;
            if (this.chargeTimer <= 0) {
                this.executeCharge();
            }
            return;
        }
        
        if (this.isAttacking) {
            this.attackTimer--;
            if (this.attackTimer <= 0) {
                this.isAttacking = false;
            }
            return;
        }
        
        if (this.specialCooldown <= 0 && Math.random() < 0.005) {
            this.startSpecialAttack();
            return;
        }
        
        if (dist < this.detectionRange && dist > this.attackRange) {
            this.facing = dx > 0 ? 1 : -1;
            this.vx = this.facing * this.speed;
            this.state = 'walk';
        } else if (dist <= this.attackRange) {
            this.facing = dx > 0 ? 1 : -1;
            this.vx = 0;
            this.attack();
        } else {
            this.vx = 0;
            this.state = 'idle';
        }
        
        this.vy += GRAVITY;
        this.x += this.vx;
        this.y += this.vy;
        
        if (this.y > GROUND_Y) {
            this.y = GROUND_Y;
            this.vy = 0;
            this.onGround = true;
        }
        
        this.updateProjectiles();
    }
    
    startSpecialAttack() {
        const attackType = Math.floor(Math.random() * 3);
        
        if (attackType === 0) {
            this.isCharging = true;
            this.chargeTimer = 40;
            this.state = 'skill';
            this.specialCooldown = 180;
        } else if (attackType === 1) {
            this.fireProjectiles();
            this.specialCooldown = 150;
        } else {
            this.groundPound();
            this.specialCooldown = 200;
        }
    }
    
    executeCharge() {
        this.isCharging = false;
        const player = this.game.player;
        const dx = player.x - this.x;
        this.facing = dx > 0 ? 1 : -1;
        
        const dashDistance = this.facing * 300;
        this.x += dashDistance;
        
        if (Math.abs(this.x - player.x) < 100) {
            player.takeDamage(this.damage * 1.5);
        }
        
        this.game.shakeScreen(15);
        this.game.particles.emitSkillEffect(this.x, this.y - 50, '#dc2626');
    }
    
    fireProjectiles() {
        this.state = 'skill';
        this.isAttacking = true;
        this.attackTimer = 30;
        
        const angles = this.phase === 2 ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.3, 0, 0.3];
        const player = this.game.player;
        this.facing = player.x > this.x ? 1 : -1;
        
        angles.forEach(angle => {
            this.projectiles.push({
                x: this.x,
                y: this.y - 50,
                vx: this.facing * 7 * Math.cos(angle),
                vy: 7 * Math.sin(angle),
                damage: this.damage * 0.8,
                life: 120
            });
        });
    }
    
    groundPound() {
        this.state = 'skill';
        this.isAttacking = true;
        this.attackTimer = 60;
        
        setTimeout(() => {
            if (this.game.state !== GameState.PLAYING) return;
            
            const player = this.game.player;
            const dist = Math.abs(player.x - this.x);
            
            if (dist < 200) {
                player.takeDamage(this.damage * 1.2);
                player.vy = -10;
            }
            
            this.game.shakeScreen(20);
            
            for (let i = 0; i < 20; i++) {
                const offsetX = (Math.random() - 0.5) * 300;
                this.game.particles.emit(
                    this.x + offsetX,
                    GROUND_Y,
                    '#dc2626',
                    3,
                    2
                );
            }
        }, 400);
    }
    
    updateProjectiles() {
        this.projectiles = this.projectiles.filter(proj => {
            proj.x += proj.vx;
            proj.y += proj.vy;
            proj.life--;
            
            const player = this.game.player;
            if (Math.abs(proj.x - player.x) < 35 && Math.abs(proj.y - (player.y - 50)) < 60) {
                player.takeDamage(proj.damage);
                return false;
            }
            
            return proj.life > 0;
        });
    }
    
    die() {
        this.game.addScore(this.scoreValue);
        this.game.addCoins(this.coinValue);
        this.game.particles.emitDeathEffect(this.x, this.y - 50);
        this.game.enemies = this.game.enemies.filter(e => e !== this);
        this.game.bossDefeated = true;
        this.game.showBossMessage('暗影领主被击败！');
        
        setTimeout(() => {
            this.game.gameOver(true);
        }, 2000);
    }
    
    draw(ctx, cameraX) {
        const attackProgress = this.isAttacking ? (1 - this.attackTimer / 30) : 0;
        
        StickFigure.draw(
            ctx,
            this.x - cameraX,
            this.y,
            this.facing,
            this.state,
            this.animFrame,
            this.color,
            1.3,
            this.vy,
            this.isAttacking,
            attackProgress
        );
        
        this.projectiles.forEach(proj => {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(proj.x - cameraX, proj.y, 12, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = 'rgba(220, 38, 38, 0.5)';
            ctx.beginPath();
            ctx.arc(proj.x - cameraX - proj.vx * 2, proj.y - proj.vy * 2, 10, 0, Math.PI * 2);
            ctx.fill();
        });
        
        const barWidth = 100;
        const barHeight = 10;
        const barX = this.x - cameraX - barWidth / 2;
        const barY = 80;
        
        ctx.fillStyle = '#333';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        const healthPercent = this.health / this.maxHealth;
        ctx.fillStyle = healthPercent > 0.3 ? '#dc2626' : '#ff0000';
        ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, this.x - cameraX, barY - 10);
    }
}

// 道具类
class Item {
    constructor(x, y, type, game) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.game = game;
        this.width = 30;
        this.height = 30;
        this.vy = -5;
        this.onGround = false;
        this.animFrame = 0;
        this.collected = false;
        
        switch (type) {
            case 'health':
                this.color = '#4ecdc4';
                this.value = 30;
                this.icon = '❤';
                break;
            case 'energy':
                this.color = '#667eea';
                this.value = 50;
                this.icon = '⚡';
                break;
            case 'coin':
                this.color = '#ffd93d';
                this.value = 10;
                this.icon = '💰';
                break;
            case 'power':
                this.color = '#e94560';
                this.value = 1;
                this.icon = '💪';
                break;
        }
    }
    
    update() {
        this.animFrame++;
        
        if (!this.onGround) {
            this.vy += GRAVITY;
            this.y += this.vy;
            
            if (this.y >= GROUND_Y) {
                this.y = GROUND_Y;
                this.vy = 0;
                this.onGround = true;
            }
        }
        
        const player = this.game.player;
        const dx = Math.abs(player.x - this.x);
        const dy = Math.abs((player.y - 40) - this.y);
        
        if (dx < 50 && dy < 50) {
            this.collect();
        }
    }
    
    collect() {
        if (this.collected) return;
        this.collected = true;
        
        switch (this.type) {
            case 'health':
                this.game.player.health = Math.min(this.game.player.maxHealth, this.game.player.health + this.value);
                break;
            case 'energy':
                this.game.player.energy = Math.min(this.game.player.maxEnergy, this.game.player.energy + this.value);
                break;
            case 'coin':
                this.game.addCoins(this.value);
                break;
            case 'power':
                this.game.tempPowerBoost = 300;
                break;
        }
        
        this.game.particles.emit(this.x, this.y, this.color, 10, 5);
        this.game.updateHUD();
    }
    
    draw(ctx, cameraX) {
        if (this.collected) return;
        
        const floatOffset = Math.sin(this.animFrame * 0.1) * 5;
        const drawY = this.y - 15 + floatOffset;
        
        ctx.globalAlpha = 0.3 + Math.sin(this.animFrame * 0.15) * 0.2;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x - cameraX, drawY, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.icon, this.x - cameraX, drawY);
    }
}

// 关卡系统
class Level {
    constructor(levelNum, game) {
        this.game = game;
        this.levelNum = levelNum;
        this.name = '';
        this.width = 3000;
        this.platforms = [];
        this.spawnPoints = [];
        this.obstacles = [];
        this.goalX = 2800;
        this.isBossLevel = false;
        this.bossSpawned = false;
        
        this.generateLevel();
    }
    
    generateLevel() {
        switch (this.levelNum) {
            case 1:
                this.name = '第一关：新手村';
                this.width = 3000;
                this.goalX = 2800;
                
                this.platforms = [
                    { x: 400, y: 450, width: 150, height: 20 },
                    { x: 700, y: 420, width: 120, height: 20 },
                    { x: 1000, y: 380, width: 200, height: 20 },
                    { x: 1350, y: 450, width: 150, height: 20 },
                    { x: 1600, y: 420, width: 180, height: 20 },
                    { x: 1900, y: 380, width: 150, height: 20 },
                    { x: 2200, y: 450, width: 200, height: 20 },
                    { x: 2500, y: 420, width: 150, height: 20 }
                ];
                
                this.spawnPoints = [
                    { x: 500, y: GROUND_Y, type: 'basic' },
                    { x: 800, y: GROUND_Y, type: 'basic' },
                    { x: 1100, y: GROUND_Y, type: 'fast' },
                    { x: 1400, y: GROUND_Y, type: 'basic' },
                    { x: 1700, y: GROUND_Y, type: 'fast' },
                    { x: 2000, y: GROUND_Y, type: 'basic' },
                    { x: 2300, y: GROUND_Y, type: 'fast' },
                    { x: 2600, y: GROUND_Y, type: 'basic' }
                ];
                
                this.itemSpawns = [
                    { x: 450, y: GROUND_Y - 50, type: 'health' },
                    { x: 1050, y: 350, type: 'coin' },
                    { x: 1650, y: 390, type: 'energy' },
                    { x: 2250, y: 420, type: 'coin' },
                    { x: 2550, y: 390, type: 'health' }
                ];
                break;
                
            case 2:
                this.name = '第二关：危险森林';
                this.width = 4000;
                this.goalX = 3800;
                
                this.platforms = [
                    { x: 300, y: 450, width: 120, height: 20 },
                    { x: 550, y: 400, width: 150, height: 20 },
                    { x: 850, y: 350, width: 100, height: 20 },
                    { x: 1050, y: 420, width: 180, height: 20 },
                    { x: 1350, y: 380, width: 140, height: 20 },
                    { x: 1650, y: 450, width: 160, height: 20 },
                    { x: 1950, y: 400, width: 120, height: 20 },
                    { x: 2250, y: 350, width: 150, height: 20 },
                    { x: 2550, y: 420, width: 180, height: 20 },
                    { x: 2850, y: 380, width: 140, height: 20 },
                    { x: 3150, y: 450, width: 200, height: 20 },
                    { x: 3450, y: 400, width: 150, height: 20 }
                ];
                
                this.spawnPoints = [
                    { x: 400, y: GROUND_Y, type: 'basic' },
                    { x: 700, y: GROUND_Y, type: 'fast' },
                    { x: 1000, y: GROUND_Y, type: 'ranged' },
                    { x: 1300, y: GROUND_Y, type: 'fast' },
                    { x: 1600, y: GROUND_Y, type: 'heavy' },
                    { x: 1900, y: GROUND_Y, type: 'ranged' },
                    { x: 2200, y: GROUND_Y, type: 'fast' },
                    { x: 2500, y: GROUND_Y, type: 'basic' },
                    { x: 2800, y: GROUND_Y, type: 'ranged' },
                    { x: 3100, y: GROUND_Y, type: 'heavy' },
                    { x: 3400, y: GROUND_Y, type: 'fast' }
                ];
                
                this.itemSpawns = [
                    { x: 600, y: 370, type: 'health' },
                    { x: 900, y: 320, type: 'coin' },
                    { x: 1400, y: 350, type: 'energy' },
                    { x: 1700, y: 420, type: 'coin' },
                    { x: 2000, y: 370, type: 'health' },
                    { x: 2300, y: 320, type: 'power' },
                    { x: 2600, y: 390, type: 'coin' },
                    { x: 2900, y: 350, type: 'energy' },
                    { x: 3200, y: 420, type: 'health' }
                ];
                break;
                
            case 3:
                this.name = '第三关：Boss战 - 暗影领主';
                this.width = 1500;
                this.goalX = 1200;
                this.isBossLevel = true;
                
                this.platforms = [
                    { x: 300, y: 450, width: 150, height: 20 },
                    { x: 600, y: 400, width: 200, height: 20 },
                    { x: 1000, y: 450, width: 150, height: 20 }
                ];
                
                this.spawnPoints = [];
                
                this.itemSpawns = [
                    { x: 200, y: GROUND_Y - 50, type: 'health' },
                    { x: 700, y: 370, type: 'energy' },
                    { x: 900, y: GROUND_Y - 50, type: 'health' }
                ];
                break;
        }
    }
    
    spawnEnemies(game) {
        if (this.isBossLevel) {
            if (!this.bossSpawned) {
                game.enemies.push(new Boss(900, GROUND_Y, game));
                this.bossSpawned = true;
                game.showBossMessage('暗影领主出现了！');
            }
            return;
        }
        
        this.spawnPoints.forEach(spawn => {
            const cameraX = game.cameraX;
            const spawnDist = spawn.x - cameraX;
            
            if (spawnDist > 0 && spawnDist < CANVAS_WIDTH + 100 && !game.spawnedEnemies.has(spawn)) {
                game.spawnedEnemies.add(spawn);
                
                let enemy;
                switch (spawn.type) {
                    case 'basic':
                        enemy = new Enemy(spawn.x, spawn.y, game);
                        break;
                    case 'fast':
                        enemy = new FastEnemy(spawn.x, spawn.y, game);
                        break;
                    case 'heavy':
                        enemy = new HeavyEnemy(spawn.x, spawn.y, game);
                        break;
                    case 'ranged':
                        enemy = new RangedEnemy(spawn.x, spawn.y, game);
                        break;
                }
                
                if (enemy) {
                    game.enemies.push(enemy);
                }
            }
        });
    }
    
    spawnItems(game) {
        if (!this.itemSpawns) return;
        
        this.itemSpawns.forEach(spawn => {
            const cameraX = game.cameraX;
            const spawnDist = spawn.x - cameraX;
            
            if (spawnDist > 0 && spawnDist < CANVAS_WIDTH + 100 && !game.spawnedItems.has(spawn)) {
                game.spawnedItems.add(spawn);
                game.items.push(new Item(spawn.x, spawn.y, spawn.type, game));
            }
        });
    }
    
    draw(ctx, cameraX) {
        this.platforms.forEach(platform => {
            const screenX = platform.x - cameraX;
            
            if (screenX > -platform.width && screenX < CANVAS_WIDTH) {
                ctx.fillStyle = '#4a4a8a';
                ctx.fillRect(screenX, platform.y, platform.width, platform.height);
                
                ctx.fillStyle = '#667eea';
                ctx.fillRect(screenX, platform.y, platform.width, 5);
                
                ctx.fillStyle = '#333366';
                ctx.fillRect(screenX, platform.y + platform.height - 5, platform.width, 5);
            }
        });
        
        if (!this.isBossLevel) {
            const goalScreenX = this.goalX - cameraX;
            if (goalScreenX > -50 && goalScreenX < CANVAS_WIDTH + 50) {
                ctx.fillStyle = '#ffd93d';
                ctx.fillRect(goalScreenX, GROUND_Y - 100, 10, 100);
                
                ctx.fillStyle = '#e94560';
                ctx.beginPath();
                ctx.moveTo(goalScreenX + 10, GROUND_Y - 100);
                ctx.lineTo(goalScreenX + 60, GROUND_Y - 80);
                ctx.lineTo(goalScreenX + 10, GROUND_Y - 60);
                ctx.fill();
                
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 14px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('终点', goalScreenX + 30, GROUND_Y - 120);
            }
        }
    }
    
    drawBackground(ctx, cameraX) {
        const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
        gradient.addColorStop(0, '#16213e');
        gradient.addColorStop(1, '#1a1a2e');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        
        ctx.fillStyle = '#0f0f23';
        for (let i = 0; i < 5; i++) {
            const x = (i * 800 - cameraX * 0.2) % (CANVAS_WIDTH + 800) - 400;
            ctx.beginPath();
            ctx.moveTo(x, GROUND_Y);
            ctx.lineTo(x + 200, GROUND_Y - 200 - Math.random() * 100);
            ctx.lineTo(x + 400, GROUND_Y);
            ctx.fill();
        }
        
        ctx.fillStyle = '#1a1a3e';
        for (let i = 0; i < 8; i++) {
            const x = (i * 400 - cameraX * 0.4) % (CANVAS_WIDTH + 400) - 200;
            ctx.beginPath();
            ctx.moveTo(x, GROUND_Y);
            ctx.lineTo(x + 100, GROUND_Y - 100 - Math.random() * 50);
            ctx.lineTo(x + 200, GROUND_Y);
            ctx.fill();
        }
        
        ctx.fillStyle = '#2d2d4d';
        ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
        
        ctx.fillStyle = '#3d3d5d';
        for (let i = 0; i < 30; i++) {
            const x = (i * 50 - cameraX) % CANVAS_WIDTH;
            ctx.fillRect(x, GROUND_Y + 5, 30, 3);
        }
    }
}

// 游戏主类
class Game {
    constructor() {
        this.canvas = canvas;
        this.ctx = ctx;
        this.state = GameState.MENU;
        this.input = new InputManager();
        this.particles = new ParticleSystem();
        this.damageNumbers = [];
        
        this.playerData = this.loadPlayerData();
        
        this.cameraX = 0;
        this.score = 0;
        this.sessionCoins = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.maxCombo = 0;
        this.tempPowerBoost = 0;
        this.screenShake = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        
        this.player = null;
        this.enemies = [];
        this.items = [];
        this.currentLevel = null;
        this.currentLevelNum = 1;
        this.spawnedEnemies = new Set();
        this.spawnedItems = new Set();
        this.bossDefeated = false;
        
        this.lastTime = 0;
        this.animationId = null;
        
        this.initEventListeners();
    }
    
    loadPlayerData() {
        const saved = localStorage.getItem('stickManGameData');
        if (saved) {
            return JSON.parse(saved);
        }
        return {
            coins: 0,
            maxLevel: 1,
            upgrades: {
                attack: 1,
                crit: 1,
                health: 1,
                speed: 1,
                skill1: 1,
                skill2: 1
            }
        };
    }
    
    savePlayerData() {
        localStorage.setItem('stickManGameData', JSON.stringify(this.playerData));
    }
    
    initEventListeners() {
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (this.state === GameState.PLAYING) {
                    this.pauseGame();
                } else if (this.state === GameState.PAUSED) {
                    this.resumeGame();
                }
            }
        });
    }
    
    startGame() {
        this.state = GameState.PLAYING;
        this.currentLevelNum = 1;
        this.score = 0;
        this.sessionCoins = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.bossDefeated = false;
        
        document.getElementById('mainMenu').style.display = 'none';
        document.getElementById('hud').style.display = 'block';
        document.getElementById('controlsHint').style.display = 'block';
        
        this.initLevel();
        this.startGameLoop();
    }
    
    initLevel() {
        this.currentLevel = new Level(this.currentLevelNum, this);
        this.player = new Player(this);
        this.enemies = [];
        this.items = [];
        this.spawnedEnemies = new Set();
        this.spawnedItems = new Set();
        this.cameraX = 0;
        
        document.getElementById('levelName').textContent = this.currentLevel.name;
        this.updateHUD();
        this.updateSkillUI();
    }
    
    pauseGame() {
        this.state = GameState.PAUSED;
        document.getElementById('pauseMenu').style.display = 'flex';
    }
    
    resumeGame() {
        this.state = GameState.PLAYING;
        document.getElementById('pauseMenu').style.display = 'none';
        document.getElementById('upgradeMenu').style.display = 'none';
    }
    
    returnToMenu() {
        this.state = GameState.MENU;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        
        document.getElementById('pauseMenu').style.display = 'none';
        document.getElementById('gameOverMenu').style.display = 'none';
        document.getElementById('upgradeMenu').style.display = 'none';
        document.getElementById('hud').style.display = 'none';
        document.getElementById('controlsHint').style.display = 'none';
        document.getElementById('mainMenu').style.display = 'flex';
    }
    
    showUpgradeMenu() {
        document.getElementById('upgradeMenu').style.display = 'flex';
        this.updateUpgradeUI();
    }
    
    closeUpgradeMenu() {
        if (this.state === GameState.PAUSED) {
            document.getElementById('upgradeMenu').style.display = 'none';
        } else {
            document.getElementById('upgradeMenu').style.display = 'none';
            document.getElementById('mainMenu').style.display = 'flex';
        }
    }
    
    gameOver(victory) {
        this.state = GameState.GAME_OVER;
        
        this.playerData.coins += this.sessionCoins;
        if (victory && this.currentLevelNum >= this.playerData.maxLevel) {
            this.playerData.maxLevel = Math.min(3, this.currentLevelNum + 1);
        }
        this.savePlayerData();
        
        const title = document.getElementById('gameOverTitle');
        if (victory) {
            title.textContent = '关卡完成！';
            title.style.color = '#4ecdc4';
        } else {
            title.textContent = '游戏结束';
            title.style.color = '#e94560';
        }
        
        document.getElementById('finalScore').textContent = Math.floor(this.score);
        document.getElementById('finalCoins').textContent = this.sessionCoins;
        document.getElementById('finalCombo').textContent = this.maxCombo;
        
        document.getElementById('hud').style.display = 'none';
        document.getElementById('gameOverMenu').style.display = 'flex';
    }
    
    restartLevel() {
        document.getElementById('gameOverMenu').style.display = 'none';
        document.getElementById('hud').style.display = 'block';
        
        this.score = 0;
        this.sessionCoins = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.bossDefeated = false;
        
        this.initLevel();
        this.state = GameState.PLAYING;
    }
    
    showControls() {
        alert('操作说明：\n\n' +
              '移动: WASD 或 方向键\n' +
              '跳跃: K 或 W/↑\n' +
              '攻击: J\n' +
              '技能: 1 (闪电斩), 2 (烈焰冲), 3 (疾风步)\n' +
              '暂停: ESC\n\n' +
              '提示：连续攻击可以积累连击，获得更高分数！');
    }
    
    upgrade(type) {
        const costs = {
            attack: 100,
            crit: 150,
            health: 100,
            speed: 120,
            skill1: 200,
            skill2: 200
        };
        
        const cost = costs[type] * this.playerData.upgrades[type];
        
        if (this.playerData.coins >= cost) {
            this.playerData.coins -= cost;
            this.playerData.upgrades[type]++;
            this.savePlayerData();
            this.updateUpgradeUI();
        }
    }
    
    updateUpgradeUI() {
        const data = this.playerData;
        
        document.getElementById('upgradeCoins').textContent = data.coins;
        document.getElementById('atkLevel').textContent = data.upgrades.attack;
        document.getElementById('critLevel').textContent = data.upgrades.crit;
        document.getElementById('hpLevel').textContent = data.upgrades.health;
        document.getElementById('speedLevel').textContent = data.upgrades.speed;
        document.getElementById('skill1Level').textContent = data.upgrades.skill1;
        document.getElementById('skill2Level').textContent = data.upgrades.skill2;
        
        const costs = {
            attack: 100 * data.upgrades.attack,
            crit: 150 * data.upgrades.crit,
            health: 100 * data.upgrades.health,
            speed: 120 * data.upgrades.speed,
            skill1: 200 * data.upgrades.skill1,
            skill2: 200 * data.upgrades.skill2
        };
        
        document.getElementById('upgradeAtk').innerHTML = `升级 (${costs.attack}💰)`;
        document.getElementById('upgradeCrit').innerHTML = `升级 (${costs.crit}💰)`;
        document.getElementById('upgradeHp').innerHTML = `升级 (${costs.health}💰)`;
        document.getElementById('upgradeSpeed').innerHTML = `升级 (${costs.speed}💰)`;
        document.getElementById('upgradeSkill1').innerHTML = `升级 (${costs.skill1}💰)`;
        document.getElementById('upgradeSkill2').innerHTML = `升级 (${costs.skill2}💰)`;
        
        document.getElementById('upgradeAtk').disabled = data.coins < costs.attack;
        document.getElementById('upgradeCrit').disabled = data.coins < costs.crit;
        document.getElementById('upgradeHp').disabled = data.coins < costs.health;
        document.getElementById('upgradeSpeed').disabled = data.coins < costs.speed;
        document.getElementById('upgradeSkill1').disabled = data.coins < costs.skill1;
        document.getElementById('upgradeSkill2').disabled = data.coins < costs.skill2;
    }
    
    updateHUD() {
        if (!this.player) return;
        
        const healthPercent = (this.player.health / this.player.maxHealth) * 100;
        const energyPercent = (this.player.energy / this.player.maxEnergy) * 100;
        
        document.getElementById('healthFill').style.width = healthPercent + '%';
        document.getElementById('energyFill').style.width = energyPercent + '%';
        document.getElementById('scoreValue').textContent = `得分: ${Math.floor(this.score)}`;
        document.getElementById('coinsValue').textContent = `金币: ${this.sessionCoins}`;
        document.getElementById('comboCount').textContent = this.combo;
    }
    
    updateSkillUI() {
        if (!this.player) return;
        
        for (let i = 1; i <= 3; i++) {
            const skill = this.player.skills[i];
            if (skill) {
                const cdPercent = (skill.cooldown / skill.maxCooldown) * 100;
                document.getElementById(`skill${i}CD`).style.height = cdPercent + '%';
            }
        }
    }
    
    addScore(amount) {
        this.score += amount * (1 + this.combo * 0.1);
        this.updateHUD();
    }
    
    addCoins(amount) {
        this.sessionCoins += amount;
        this.updateHUD();
    }
    
    shakeScreen(intensity) {
        this.screenShake = intensity;
    }
    
    showBossMessage(msg) {
        const container = document.getElementById('gameContainer');
        const msgEl = document.createElement('div');
        msgEl.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            color: #e94560;
            font-size: 36px;
            font-weight: bold;
            text-shadow: 0 0 20px rgba(233, 69, 96, 0.8);
            z-index: 200;
            animation: floatUp 2s ease-out forwards;
            text-align: center;
        `;
        msgEl.textContent = msg;
        container.appendChild(msgEl);
        
        setTimeout(() => {
            if (msgEl.parentNode) {
                msgEl.parentNode.removeChild(msgEl);
            }
        }, 2000);
    }
    
    checkAttackCollisions() {
        if (!this.player.isAttacking || !this.player.attackHitbox) return;
        
        const hitbox = this.player.attackHitbox;
        const isCrit = Math.random() < this.player.critChance;
        let baseDamage = this.player.baseAttack;
        
        if (this.tempPowerBoost > 0) {
            baseDamage *= 2;
        }
        
        const damage = baseDamage * (isCrit ? 2 : 1);
        
        this.enemies.forEach(enemy => {
            if (this.player.checkHitboxCollision(hitbox, enemy)) {
                enemy.takeDamage(damage, isCrit);
                this.particles.emitHitEffect(enemy.x, enemy.y - 40);
                this.addScore(50);
                this.shakeScreen(3);
            }
        });
    }
    
    updateCamera() {
        if (!this.player) return;
        
        const targetX = this.player.x - CANVAS_WIDTH / 3;
        const maxCameraX = this.currentLevel.width - CANVAS_WIDTH;
        
        this.cameraX += (targetX - this.cameraX) * 0.1;
        this.cameraX = Math.max(0, Math.min(maxCameraX, this.cameraX));
    }
    
    update() {
        if (this.state !== GameState.PLAYING) return;
        
        if (this.screenShake > 0) {
            this.shakeX = (Math.random() - 0.5) * this.screenShake;
            this.shakeY = (Math.random() - 0.5) * this.screenShake;
            this.screenShake *= 0.9;
            if (this.screenShake < 0.5) {
                this.screenShake = 0;
                this.shakeX = 0;
                this.shakeY = 0;
            }
        }
        
        if (this.comboTimer > 0) {
            this.comboTimer--;
            if (this.comboTimer <= 0) {
                this.combo = 0;
            }
        }
        if (this.combo > this.maxCombo) {
            this.maxCombo = this.combo;
        }
        
        if (this.tempPowerBoost > 0) {
            this.tempPowerBoost--;
        }
        
        this.player.update(this.input);
        
        this.enemies.forEach(enemy => enemy.update());
        
        this.items = this.items.filter(item => {
            item.update();
            return !item.collected;
        });
        
        this.particles.update();
        
        this.damageNumbers = this.damageNumbers.filter(dn => {
            dn.update();
            return !dn.isDead();
        });
        
        this.currentLevel.spawnEnemies(this);
        this.currentLevel.spawnItems(this);
        
        this.checkAttackCollisions();
        
        this.updateCamera();
        
        if (!this.currentLevel.isBossLevel && this.player.x >= this.currentLevel.goalX) {
            this.nextLevel();
        }
        
        this.updateHUD();
        this.updateSkillUI();
        
        this.input.update();
    }
    
    nextLevel() {
        if (this.currentLevelNum >= 3) {
            this.gameOver(true);
            return;
        }
        
        this.currentLevelNum++;
        this.initLevel();
    }
    
    draw() {
        this.ctx.save();
        this.ctx.translate(this.shakeX, this.shakeY);
        
        this.ctx.clearRect(-this.shakeX, -this.shakeY, CANVAS_WIDTH, CANVAS_HEIGHT);
        
        if (this.currentLevel) {
            this.currentLevel.drawBackground(this.ctx, this.cameraX);
        }
        
        this.items.forEach(item => item.draw(this.ctx, this.cameraX));
        
        this.enemies.forEach(enemy => enemy.draw(this.ctx, this.cameraX));
        
        if (this.player) {
            this.player.draw(this.ctx, this.cameraX);
        }
        
        if (this.currentLevel) {
            this.currentLevel.draw(this.ctx, this.cameraX);
        }
        
        this.particles.draw(this.ctx, this.cameraX);
        
        this.damageNumbers.forEach(dn => dn.draw(this.ctx, this.cameraX));
        
        this.ctx.restore();
    }
    
    gameLoop(timestamp) {
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;
        
        this.update();
        this.draw();
        
        this.animationId = requestAnimationFrame((t) => this.gameLoop(t));
    }
    
    startGameLoop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        this.lastTime = performance.now();
        this.animationId = requestAnimationFrame((t) => this.gameLoop(t));
    }
}

const game = new Game();
