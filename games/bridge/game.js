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
    radius: 12,
    speed: 5,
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
const FOG_RISE_SPEED = 1.5;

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
    for (let i = 0; i < 28; i++) {
        victoryParticles.push({
            x: player.x,
            y: player.y,
            vx: (Math.random() - 0.5) * 6,
            vy: -Math.random() * 8 - 4, // Взлетают вверх
            size: 2 + Math.random() * 4,
            life: 1,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.3,
            color: `hsl(${40 + Math.random() * 20}, 95%, 65%)`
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
        
        // Параллакс: дальние сегменты меньше и бледнее
        const distanceFromPlayer = Math.abs(screenY - (player.y - camera.y));
        const maxDistance = canvas.height;
        const depthFactor = 1 - Math.min(distanceFromPlayer / maxDistance, 0.7); // 1.0 близко, 0.3 далеко
        const scale = 0.6 + depthFactor * 0.4; // масштаб 0.6-1.0
        const opacity = 0.3 + depthFactor * 0.7; // прозрачность 0.3-1.0
        
        // Draw bridge planks with wood texture (с масштабом и прозрачностью)
        const scaledWidth = segment.width * scale;
        const plankCount = Math.floor(scaledWidth / 20);
        ctx.globalAlpha = opacity;
        
        for (let j = 0; j < plankCount; j++) {
            const px = screenX - scaledWidth / 2 + j * 20;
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
        
        // Сброс прозрачности
        ctx.globalAlpha = 1;
        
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
    const fogTop = fogLevel - camera.y;
    
    // Трёхслойный туман по палитре Мики
    // Дальний слой: #E0E0E0, прозрачность 0.35
    const gradient1 = ctx.createLinearGradient(0, fogTop - 200, 0, canvas.height);
    gradient1.addColorStop(0, 'rgba(224, 224, 224, 0)');
    gradient1.addColorStop(0.4, 'rgba(224, 224, 224, 0.35)');
    gradient1.addColorStop(1, 'rgba(224, 224, 224, 0.5)');
    ctx.fillStyle = gradient1;
    ctx.fillRect(0, fogTop - 200, canvas.width, canvas.height - fogTop + 200);
    
    // Средний слой: #BDBDBD, прозрачность 0.55
    const gradient2 = ctx.createLinearGradient(0, fogTop - 100, 0, canvas.height);
    gradient2.addColorStop(0, 'rgba(189, 189, 189, 0)');
    gradient2.addColorStop(0.5, 'rgba(189, 189, 189, 0.55)');
    gradient2.addColorStop(1, 'rgba(189, 189, 189, 0.7)');
    ctx.fillStyle = gradient2;
    ctx.fillRect(0, fogTop - 100, canvas.width, canvas.height - fogTop + 100);
    
    // Ближний слой: #9E9E9E, прозрачность 0.75, поднимается
    const gradient3 = ctx.createLinearGradient(0, fogTop, 0, canvas.height);
    gradient3.addColorStop(0, 'rgba(158, 158, 158, 0.3)');
    gradient3.addColorStop(0.6, 'rgba(158, 158, 158, 0.75)');
    gradient3.addColorStop(1, 'rgba(158, 158, 158, 0.9)');
    ctx.fillStyle = gradient3;
    ctx.fillRect(0, fogTop, canvas.width, canvas.height - fogTop);
    
    // Частицы тумана (мягкие круги)
    fogParticles.forEach(p => {
        const screenY = p.y - camera.y;
        if (screenY < -100 || screenY > canvas.height + 100) return;
        
        const gradient = ctx.createRadialGradient(p.x, screenY, 0, p.x, screenY, p.size);
        gradient.addColorStop(0, `rgba(200, 200, 200, ${p.opacity * 1.5})`);
        gradient.addColorStop(0.5, `rgba(180, 180, 180, ${p.opacity})`);
        gradient.addColorStop(1, `rgba(160, 160, 160, 0)`);
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, screenY, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawPlayer() {
    const screenY = player.y - camera.y;
    
    // Тень под игроком
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, screenY + player.radius + 5, player.radius * 0.8, player.radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Свечение игрока (усиленное)
    const gradient = ctx.createRadialGradient(player.x, screenY, 0, player.x, screenY, player.radius * 2.5);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, 'rgba(150, 180, 255, 0.9)');
    gradient.addColorStop(0.6, 'rgba(96, 144, 255, 0.6)');
    gradient.addColorStop(1, 'rgba(96, 144, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(player.x, screenY, player.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();
    
    // Ядро игрока
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(player.x, screenY, player.radius, 0, Math.PI * 2);
    ctx.fill();
}

function drawVictoryParticles() {
    victoryParticles.forEach(p => {
        const screenY = p.y - camera.y;
        ctx.save();
        ctx.translate(p.x, screenY);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        
        // Искры - ромбовидные частицы
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.6, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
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
    
    // Update victory particles (искры)
    victoryParticles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15; // Лёгкая гравитация, но искры всё равно взлетают
        p.rotation += p.rotSpeed;
        p.life -= 0.012;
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
