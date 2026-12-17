// Bridge Game - Fixed: proper starting positions
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Game state
let gameState = 'start';
let animationId = null;
let frameCount = 0;

// Player
const player = {
    x: 0,
    y: 0,
    radius: 8,
    speed: 2,
    atFork: false,
    trail: []
};

// Path system
let segments = [];
let currentSegment = 0;
let progress = 0;

// Fog system
let fogParticles = [];
let fogLevel = 0;
const FOG_RISE_SPEED = 0.3;

// Victory particles
let victoryParticles = [];
let camera = { y: 0 };

// Input
const keys = {};
let touchStartX = 0;

// Initialize
function init() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    fogLevel = canvas.height - 50;
    
    generatePath();
    
    player.x = canvas.width / 2;
    player.y = segments[0].y;
    
    // Камера: игрок в нижней трети экрана
    camera.y = player.y - canvas.height * 0.66;
    
    initFogParticles();
    
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    canvas.addEventListener('touchstart', handleTouchStart);
    canvas.addEventListener('touchmove', handleTouchMove);
    
    animationId = requestAnimationFrame(gameLoop);
}

function generatePath() {
    segments = [];
    let x = canvas.width / 2;
    let y = canvas.height - 100; // Start slightly above player
    
    // Generate path going upward
    for (let i = 0; i < 18; i++) {
        const segmentWidth = 200 - i * 5;
        const segment = {
            x: x,
            y: y,
            width: segmentWidth,
            hasFork: i > 3 && i % 4 === 0,
            forkOptions: [],
            texture: Math.random()
        };
        
        if (segment.hasFork) {
            const forkSpread = 100 + Math.random() * 50;
            segment.forkOptions = [
                { x: x - forkSpread, y: y - 150, width: segmentWidth * 0.8 },
                { x: x + forkSpread, y: y - 150, width: segmentWidth * 0.8 }
            ];
        }
        
        segments.push(segment);
        y -= 180; // Move up
        
        if (!segment.hasFork) {
            x += (Math.random() - 0.5) * 60;
        }
    }
}

function initFogParticles() {
    fogParticles = [];
    for (let i = 0; i < 50; i++) {
        fogParticles.push({
            x: Math.random() * canvas.width,
            y: canvas.height + Math.random() * 100,
            size: 20 + Math.random() * 40,
            speed: 0.3 + Math.random() * 0.5,
            opacity: 0.1 + Math.random() * 0.3,
            drift: (Math.random() - 0.5) * 0.5
        });
    }
}

function createVictoryParticles() {
    for (let i = 0; i < 30; i++) {
        victoryParticles.push({
            x: player.x,
            y: player.y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8 - 3,
            size: 3 + Math.random() * 5,
            life: 1,
            color: `hsl(${40 + Math.random() * 20}, 90%, 60%)`
        });
    }
}

// Input handlers
function handleKeyDown(e) {
    keys[e.key] = true;
    if (gameState === 'fork' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'd')) {
        choosePath(e.key === 'ArrowLeft' || e.key === 'a' ? 0 : 1);
    }
}

function handleKeyUp(e) {
    keys[e.key] = false;
}

function handleTouchStart(e) {
    touchStartX = e.touches[0].clientX;
}

function handleTouchMove(e) {
    if (gameState === 'fork') {
        const touchX = e.touches[0].clientX;
        const diff = touchX - touchStartX;
        if (Math.abs(diff) > 30) {
            choosePath(diff > 0 ? 1 : 0);
        }
    }
}

function choosePath(option) {
    const segment = segments[currentSegment];
    if (segment.hasFork) {
        const target = segment.forkOptions[option];
        player.x = target.x;
        currentSegment++;
        gameState = 'playing';
    }
}

// Drawing functions
function drawBridge() {
    // Draw all segments on screen
    for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        if (!segment) continue;
        
        // Трансформация мировых координат в экранные
        const screenX = segment.x;
        const screenY = segment.y - camera.y;
        
        // Only draw if on screen
        if (screenY < -100 || screenY > canvas.height + 100) continue;
        
        // Draw bridge planks with wood texture
        const plankCount = Math.floor(segment.width / 20);
        for (let j = 0; j < plankCount; j++) {
            const px = screenX - segment.width / 2 + j * 20;
            const py = screenY;
            
            // База дерева
            const baseR = 141, baseG = 110, baseB = 99;
            const grainOffset = Math.sin(px * 0.15 + segment.texture * 10) * 8;
            
            ctx.fillStyle = `rgb(${baseR + grainOffset}, ${baseG + grainOffset}, ${baseB + grainOffset})`;
            ctx.fillRect(px, py - 8, 18, 16);
            
            // Зерно дерева
            ctx.strokeStyle = `rgba(93, 64, 55, 0.4)`;
            ctx.lineWidth = 1;
            for (let k = 0; k < 3; k++) {
                const lineY = py - 6 + k * 5;
                ctx.beginPath();
                ctx.moveTo(px + 2, lineY);
                ctx.bezierCurveTo(
                    px + 6, lineY + Math.sin(px * 0.2) * 2,
                    px + 12, lineY - Math.sin(px * 0.15) * 2,
                    px + 16, lineY
                );
                ctx.stroke();
            }
            
            // Сучок (детерминированный)
            const knotSeed = (px * 31 + py * 17) % 100;
            if (knotSeed > 70) {
                ctx.fillStyle = 'rgba(62, 39, 35, 0.6)';
                ctx.beginPath();
                ctx.arc(px + 9, py, 2, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // Блики
            ctx.fillStyle = 'rgba(161, 136, 127, 0.3)';
            ctx.fillRect(px + 2, py - 7, 14, 2);
        }
        
        // Draw fork options
        if (segment.hasFork && gameState !== 'fork') {
            segment.forkOptions.forEach((option, idx) => {
                const optionScreenY = option.y - camera.y;
                ctx.strokeStyle = 'rgba(96, 144, 255, 0.5)';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.moveTo(screenX, screenY);
                ctx.lineTo(option.x, optionScreenY);
                ctx.stroke();
                ctx.setLineDash([]);
                
                ctx.fillStyle = `rgba(139, 90, 43, 0.7)`;
                ctx.fillRect(option.x - option.width / 2, optionScreenY - 5, option.width, 10);
            });
        }
    }
}

function drawFog() {
    // Дальний слой тумана
    const farFogY = fogLevel - camera.y - 200;
    const farGradient = ctx.createLinearGradient(0, farFogY, 0, canvas.height);
    farGradient.addColorStop(0, 'rgba(224, 224, 224, 0)');
    farGradient.addColorStop(0.5, 'rgba(224, 224, 224, 0.35)');
    farGradient.addColorStop(1, 'rgba(224, 224, 224, 0.5)');
    ctx.fillStyle = farGradient;
    ctx.fillRect(0, farFogY, canvas.width, canvas.height - farFogY);
    
    // Средний слой тумана
    const midFogY = fogLevel - camera.y - 100;
    const midGradient = ctx.createLinearGradient(0, midFogY, 0, canvas.height);
    midGradient.addColorStop(0, 'rgba(189, 189, 189, 0)');
    midGradient.addColorStop(0.4, 'rgba(189, 189, 189, 0.55)');
    midGradient.addColorStop(1, 'rgba(189, 189, 189, 0.7)');
    ctx.fillStyle = midGradient;
    ctx.fillRect(0, midFogY, canvas.width, canvas.height - midFogY);
    
    // Ближний слой тумана (поднимается)
    const nearFogY = fogLevel - camera.y;
    const nearGradient = ctx.createLinearGradient(0, nearFogY, 0, canvas.height);
    nearGradient.addColorStop(0, 'rgba(158, 158, 158, 0)');
    nearGradient.addColorStop(0.3, 'rgba(158, 158, 158, 0.75)');
    nearGradient.addColorStop(1, 'rgba(158, 158, 158, 0.9)');
    ctx.fillStyle = nearGradient;
    ctx.fillRect(0, nearFogY, canvas.width, canvas.height - nearFogY);
    
    // Частицы тумана
    fogParticles.forEach(p => {
        const screenY = p.y - camera.y;
        const gradient = ctx.createRadialGradient(p.x, screenY, 0, p.x, screenY, p.size);
        gradient.addColorStop(0, `rgba(200, 220, 255, ${p.opacity * 1.5})`);
        gradient.addColorStop(1, `rgba(200, 220, 255, 0)`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, screenY, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawPlayer() {
    const screenY = player.y - camera.y;
    const gradient = ctx.createRadialGradient(player.x, screenY, 0, player.x, screenY, player.radius * 2);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.5, 'rgba(96, 144, 255, 0.8)');
    gradient.addColorStop(1, 'rgba(96, 144, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(player.x, screenY, player.radius * 2, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(player.x, screenY, player.radius, 0, Math.PI * 2);
    ctx.fill();
}

function drawVictoryParticles() {
    victoryParticles.forEach(p => {
        const screenY = p.y - camera.y;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, screenY, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}

function drawUI() {
    ctx.fillStyle = '#fff';
    ctx.font = '20px Courier New';
    ctx.fillText(`Distance: ${currentSegment * 150}`, 20, 40);
    
    if (gameState === 'fork') {
        ctx.fillStyle = '#6090ff';
        ctx.font = 'bold 24px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('Choose your path!', canvas.width / 2, 50);
        ctx.font = '16px Courier New';
        ctx.fillText('Left/Right arrows or swipe', canvas.width / 2, 80);
        ctx.textAlign = 'left';
    }
}

// Update functions
function update() {
    frameCount++;
    
    if (gameState === 'playing') {
        // Move player forward (upward)
        player.y -= player.speed;
        
        // Move with keys
        if (keys['ArrowLeft'] || keys['a']) player.x -= 3;
        if (keys['ArrowRight'] || keys['d']) player.x += 3;
        
        // Check if reached next segment
        const nextSegment = segments[currentSegment + 1];
        if (nextSegment && player.y < nextSegment.y + 50) {
            currentSegment++;
            
            if (segments[currentSegment].hasFork) {
                gameState = 'fork';
            }
        }
        
        // Check if reached end
        if (currentSegment >= segments.length - 1) {
            gameState = 'victory';
            createVictoryParticles();
        }
        
        // Camera follows player - плавное следование
    const targetCameraY = player.y - canvas.height * 0.66;
    camera.y += (targetCameraY - camera.y) * 0.08;
    
    // Check if caught by fog
        if (player.y + player.radius > fogLevel) {
            gameState = 'gameover';
        }
    }
    
    // Update fog
    fogLevel -= FOG_RISE_SPEED;
    fogParticles.forEach(p => {
        const screenY = p.y - camera.y;
        p.y -= p.speed;
        p.x += p.drift;
        
        if (p.y < fogLevel - 100) {
            p.y = canvas.height + 50;
            p.x = Math.random() * canvas.width;
        }
    });
    
    // Update victory particles
    victoryParticles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2;
        p.life -= 0.01;
    });
    victoryParticles = victoryParticles.filter(p => p.life > 0);
}

// Game loop
function gameLoop() {
    ctx.fillStyle = '#0a0f1f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    if (gameState === 'start') {
        // Just show start screen
    } else if (gameState === 'playing' || gameState === 'fork') {
        update();
        drawBridge();
        drawFog();
        drawPlayer();
        drawUI();
    } else if (gameState === 'victory') {
        drawBridge();
        drawFog();
        drawPlayer();
        drawVictoryParticles();
        
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 48px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('Victory!', canvas.width / 2, canvas.height / 2 - 50);
        ctx.font = '24px Courier New';
        ctx.fillText(`Distance: ${currentSegment * 150}`, canvas.width / 2, canvas.height / 2);
        ctx.textAlign = 'left';
    } else if (gameState === 'gameover') {
        drawFog();
        
        ctx.fillStyle = '#ff6060';
        ctx.font = 'bold 48px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('Game Over', canvas.width / 2, canvas.height / 2 - 50);
        ctx.font = '24px Courier New';
        ctx.fillText(`Distance: ${currentSegment * 150}`, canvas.width / 2, canvas.height / 2);
        ctx.textAlign = 'left';
    }
    
    animationId = requestAnimationFrame(gameLoop);
}

// Start button
document.getElementById('start-btn').addEventListener('click', () => {
    document.getElementById('start-screen').classList.add('hidden');
    gameState = 'playing';
    init();
});

// Restart button
document.getElementById('restart-btn').addEventListener('click', () => {
    document.getElementById('gameover-screen').classList.remove('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    gameState = 'start';
    frameCount = 0;
    fogLevel = canvas.height - 50;
    currentSegment = 0;
    victoryParticles = [];
});

// Handle window resize
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});
