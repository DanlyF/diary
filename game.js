// Bridge Game - Player moves forward, chooses paths at forks, fog closes behind
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Game state
let gameState = 'start';
let animationId = null;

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

// Fog system - улучшенный
let fogY = 800;
const fogSpeed = 0.35;
let fogParticles = [];

// Particles for victory
let particles = [];

// Input
const keys = {};
let touchStartX = 0;

// Initialize fog particles
function initFogParticles() {
    fogParticles = [];
    for (let i = 0; i < 30; i++) {
        fogParticles.push({
            x: Math.random() * canvas.width,
            y: fogY + Math.random() * 100,
            size: 20 + Math.random() * 40,
            speed: 0.5 + Math.random() * 1,
            opacity: 0.3 + Math.random() * 0.4
        });
    }
}

// Create victory particles
function createParticles(x, y) {
    for (let i = 0; i < 20; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8 - 3,
            life: 1,
            size: 3 + Math.random() * 5,
            color: `hsl(${200 + Math.random() * 60}, 70%, 60%)`
        });
    }
}

// Generate path segments
function generatePath() {
    segments = [];
    let x = canvas.width / 2;
    let y = canvas.height - 100;
    
    // Start segment
    segments.push({
        x1: x - 30,
        y1: y,
        x2: x + 30,
        y2: y,
        hasFork: false
    });
    
    // Generate 8-12 segments with forks
    const numSegments = 8 + Math.floor(Math.random() * 5);
    
    for (let i = 0; i < numSegments; i++) {
        y -= 80;
        const forkChance = i > 2 ? 0.6 : 0;
        
        if (Math.random() < forkChance) {
            const spread = 60 + Math.random() * 40;
            const leftX = x - spread;
            const rightX = x + spread;
            
            segments.push({
                x1: x - 20,
                y1: y + 80,
                x2: leftX,
                y2: y,
                hasFork: true,
                forkDirection: 'left'
            });
            
            segments.push({
                x1: x + 20,
                y1: y + 80,
                x2: rightX,
                y2: y,
                hasFork: true,
                forkDirection: 'right'
            });
            
            x = Math.random() < 0.5 ? leftX : rightX;
        } else {
            segments.push({
                x1: x - 25,
                y1: y + 80,
                x2: x + 25,
                y2: y,
                hasFork: false
            });
        }
    }
}

// Draw bridge with texture
function drawBridge() {
    segments.forEach((seg, idx) => {
        const screenY = seg.y1 + (player.y - seg.y1) * 0.1;
        
        const gradient = ctx.createLinearGradient(seg.x1, screenY, seg.x2, screenY);
        gradient.addColorStop(0, '#3d2817');
        gradient.addColorStop(0.3, '#5c3a21');
        gradient.addColorStop(0.7, '#5c3a21');
        gradient.addColorStop(1, '#3d2817');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(seg.x1, screenY, seg.x2 - seg.x1, 15);
        
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const lineY = screenY + 3 + i * 4;
            ctx.beginPath();
            ctx.moveTo(seg.x1 + 5, lineY);
            ctx.lineTo(seg.x2 - 5, lineY);
            ctx.stroke();
        }
        
        ctx.fillStyle = '#2a1a0f';
        ctx.fillRect(seg.x1 - 5, screenY, 5, 15);
        ctx.fillRect(seg.x2, screenY, 5, 15);
    });
}

// Draw fog with particles
function drawFog() {
    const fogGradient = ctx.createLinearGradient(0, fogY - 100, 0, fogY + 200);
    fogGradient.addColorStop(0, 'rgba(20, 30, 50, 0)');
    fogGradient.addColorStop(0.3, 'rgba(20, 30, 50, 0.6)');
    fogGradient.addColorStop(0.6, 'rgba(15, 25, 45, 0.85)');
    fogGradient.addColorStop(1, 'rgba(10, 20, 40, 0.95)');
    
    ctx.fillStyle = fogGradient;
    ctx.fillRect(0, fogY - 100, canvas.width, canvas.height - fogY + 100);
    
    fogParticles.forEach(p => {
        p.y -= p.speed;
        if (p.y < fogY - 150) {
            p.y = fogY + 50;
            p.x = Math.random() * canvas.width;
        }
        
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        gradient.addColorStop(0, `rgba(100, 120, 150, ${p.opacity})`);
        gradient.addColorStop(1, 'rgba(100, 120, 150, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Draw player with trail
function drawPlayer() {
    player.trail.push({x: player.x, y: player.y, life: 1});
    if (player.trail.length > 10) player.trail.shift();
    
    player.trail.forEach((t, i) => {
        t.life -= 0.1;
        if (t.life > 0) {
            ctx.fillStyle = `rgba(100, 150, 255, ${t.life * 0.3})`;
            ctx.beginPath();
            ctx.arc(t.x, t.y, player.radius * t.life, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    
    const glowGradient = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, player.radius * 2);
    glowGradient.addColorStop(0, 'rgba(100, 150, 255, 0.4)');
    glowGradient.addColorStop(1, 'rgba(100, 150, 255, 0)');
    ctx.fillStyle = glowGradient;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius * 2, 0, Math.PI * 2);
    ctx.fill();
    
    const playerGradient = ctx.createRadialGradient(player.x - 5, player.y - 5, 0, player.x, player.y, player.radius);
    playerGradient.addColorStop(0, '#a0c0ff');
    playerGradient.addColorStop(0.7, '#6090ff');
    playerGradient.addColorStop(1, '#4070dd');
    
    ctx.fillStyle = playerGradient;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(player.x - 5, player.y - 5, player.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
}

// Draw particles
function drawParticles() {
    particles = particles.filter(p => p.life > 0);
    
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.3;
        p.life -= 0.02;
        
        ctx.fillStyle = p.color.replace(')', `, ${p.life})`).replace('hsl', 'hsla');
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Update game
function update() {
    if (gameState !== 'playing') return;
    
    player.y -= player.speed;
    
    const currentSeg = segments[currentSegment];
    if (currentSeg && currentSeg.hasFork && !player.atFork) {
        player.atFork = true;
    }
    
    if (player.atFork) {
        if (keys['ArrowLeft'] || keys['a']) {
            player.x -= 3;
            if (player.x < currentSeg.x2) {
                currentSegment++;
                player.atFork = false;
            }
        } else if (keys['ArrowRight'] || keys['d']) {
            player.x += 3;
            if (player.x > currentSeg.x2) {
                currentSegment++;
                player.atFork = false;
            }
        }
    } else {
        if (currentSeg) {
            const targetX = (currentSeg.x1 + currentSeg.x2) / 2;
            player.x += (targetX - player.x) * 0.1;
        }
    }
    
    if (currentSeg && player.y < currentSeg.y2) {
        currentSegment++;
        player.atFork = false;
    }
    
    fogY -= fogSpeed;
    progress = Math.abs(player.y - (canvas.height - 100));
    
    if (player.y < fogY) {
        gameState = 'gameover';
        showGameOver();
    }
    
    if (currentSegment >= segments.length) {
        gameState = 'victory';
        createParticles(player.x, player.y);
        showVictory();
    }
}

// Draw everything
function draw() {
    const bgGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGradient.addColorStop(0, '#0a0f1f');
    bgGradient.addColorStop(0.5, '#151b2e');
    bgGradient.addColorStop(1, '#1a2332');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    drawBridge();
    drawFog();
    drawPlayer();
    drawParticles();
    
    ctx.fillStyle = '#fff';
    ctx.font = '20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Distance: ${Math.floor(progress)}`, 20, 40);
    
    if (player.atFork) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd700';
        ctx.fillText('← or → to choose', canvas.width / 2, 40);
    }
}

// Game loop
function gameLoop() {
    update();
    draw();
    animationId = requestAnimationFrame(gameLoop);
}

// Start game
function startGame() {
    gameState = 'playing';
    player.x = canvas.width / 2;
    player.y = canvas.height - 100;
    player.trail = [];
    currentSegment = 0;
    progress = 0;
    fogY = canvas.height + 100;
    particles = [];
    
    generatePath();
    initFogParticles();
    
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('gameover-screen').classList.add('hidden');
    
    gameLoop();
}

// Show victory
function showVictory() {
    cancelAnimationFrame(animationId);
    document.getElementById('gameover-screen').classList.remove('hidden');
    document.querySelector('#gameover-screen h1').textContent = 'You made it!';
    document.getElementById('score-display').textContent = `Distance: ${Math.floor(progress)}`;
}

// Show game over
function showGameOver() {
    cancelAnimationFrame(animationId);
    document.getElementById('gameover-screen').classList.remove('hidden');
    document.querySelector('#gameover-screen h1').textContent = 'The fog caught you';
    document.getElementById('score-display').textContent = `Distance: ${Math.floor(progress)}`;
}

// Event listeners
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (e.key === ' ' && gameState === 'start') startGame();
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Touch controls
canvas.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    if (gameState === 'start') startGame();
});

canvas.addEventListener('touchend', (e) => {
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchEndX - touchStartX;
    
    if (Math.abs(diff) > 30) {
        if (diff > 0) keys['ArrowRight'] = true;
        else keys['ArrowLeft'] = true;
        
        setTimeout(() => {
            keys['ArrowRight'] = false;
            keys['ArrowLeft'] = false;
        }, 200);
    }
});

// Resize
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
