// Bridge Game - Fixed coordinate system and game logic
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
    radius: 15,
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
let fogLevel = canvas.height; // Start at bottom
const FOG_RISE_SPEED = 0.3;

// Victory particles
let victoryParticles = [];

// Input
const keys = {};
let touchStartX = 0;

// Initialize
function init() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    fogLevel = canvas.height;
    
    player.x = canvas.width / 2;
    player.y = canvas.height - 100; // Start near bottom
    
    generatePath();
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
    let y = canvas.height - 50; // Start at bottom
    
    // Generate path going upward
    for (let i = 0; i < 18; i++) {
        const segmentWidth = 80 - i * 2;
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
        y -= 150; // Move up
        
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
            color: `hsl(${200 + Math.random() * 60}, 70%, 60%)`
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
    const segment = segments[currentSegment];
    if (!segment) return;
    
    // Draw bridge planks
    const plankCount = Math.floor(segment.width / 15);
    for (let i = 0; i < plankCount; i++) {
        const px = segment.x - segment.width / 2 + i * 15;
        const py = segment.y;
        
        const grainOffset = Math.sin(px * 0.1 + segment.texture * 10) * 2;
        
        ctx.fillStyle = `rgb(${139 + grainOffset}, ${90 + grainOffset}, ${43 + grainOffset})`;
        ctx.fillRect(px, py - 5, 12, 10);
        
        ctx.strokeStyle = `rgba(101, 67, 33, 0.3)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 2, py - 3);
        ctx.lineTo(px + 10, py - 3 + Math.sin(px * 0.2) * 2);
        ctx.stroke();
    }
    
    // Draw fork options
    if (segment.hasFork && gameState !== 'fork') {
        segment.forkOptions.forEach((option, idx) => {
            ctx.strokeStyle = 'rgba(96, 144, 255, 0.5)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(segment.x, segment.y);
            ctx.lineTo(option.x, option.y);
            ctx.stroke();
            ctx.setLineDash([]);
            
            ctx.fillStyle = `rgba(139, 90, 43, 0.7)`;
            ctx.fillRect(option.x - option.width / 2, option.y - 5, option.width, 10);
        });
    }
}

function drawFog() {
    // Draw fog particles
    fogParticles.forEach(p => {
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        gradient.addColorStop(0, `rgba(200, 220, 255, ${p.opacity})`);
        gradient.addColorStop(1, `rgba(200, 220, 255, 0)`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Draw main fog layer
    const fogGradient = ctx.createLinearGradient(0, fogLevel, 0, canvas.height);
    fogGradient.addColorStop(0, 'rgba(180, 200, 230, 0)');
    fogGradient.addColorStop(0.3, 'rgba(180, 200, 230, 0.3)');
    fogGradient.addColorStop(1, 'rgba(180, 200, 230, 0.8)');
    
    ctx.fillStyle = fogGradient;
    ctx.fillRect(0, fogLevel, canvas.width, canvas.height - fogLevel);
}

function drawPlayer() {
    const gradient = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, player.radius * 2);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.5, 'rgba(96, 144, 255, 0.8)');
    gradient.addColorStop(1, 'rgba(96, 144, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius * 2, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();
}

function drawVictoryParticles() {
    victoryParticles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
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
        
        // Check if caught by fog (player below fog line)
        if (player.y + player.radius > fogLevel) {
            gameState = 'gameover';
        }
    }
    
    // Update fog - rises from bottom
    fogLevel -= FOG_RISE_SPEED;
    fogParticles.forEach(p => {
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
    fogLevel = canvas.height;
    currentSegment = 0;
    victoryParticles = [];
});

// Handle window resize
window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});
