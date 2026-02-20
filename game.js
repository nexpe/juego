const c = document.getElementById("game");
const ctx = c.getContext("2d");

// ===== CONSTANTES DE COLISIÓN - AHORA DINÁMICAS =====
let NAVE_WIDTH = window.innerWidth * 0.1575; // Era 0.105, ahora 0.1575 (50% más de 0.105)
let NAVE_HEIGHT = 135; // Era 90, ahora 135 (50% más)
const ENEMY_WIDTH = 60;
const ENEMY_HEIGHT = 60;
const BOSS_WIDTH = 144;
const BOSS_HEIGHT = 96;

function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    c.width = window.innerWidth * dpr;
    c.height = window.innerHeight * dpr;
    c.style.width = window.innerWidth + 'px';
    c.style.height = window.innerHeight + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    
    // Actualizar tamaño de la nave según el ancho de pantalla
    NAVE_WIDTH = Math.max(90, Math.min(window.innerWidth * 0.18, 180)); // 50% más
    NAVE_HEIGHT = NAVE_WIDTH * 0.75; // Mantener proporción
    
    // Reposicionar nave al centro si se redimensiona
    if (nave.x > window.innerWidth) {
        nave.x = window.innerWidth / 2;
    }
}
window.addEventListener("resize", () => {
    resizeCanvas();
});
window.addEventListener("orientationchange", () => {
    setTimeout(resizeCanvas, 100); // Dar tiempo al navegador a actualizar dimensiones
});


/* ===== STAGE ===== */
let stage = 1;

/* ===== MUSICA ===== */
const bgAudio = new Audio("./musica8bit.mp3"); // Ruta relativa explícita
bgAudio.loop = true;
bgAudio.volume = 0.2;
let musicaIniciada = false;

// Manejo de error si no existe el archivo
bgAudio.addEventListener('error', () => {
    console.log('Audio no disponible, continuando sin música');
});

function iniciarMusica() {
    // NO intentar reproducir si el juego está en pausa
    if (paused) {
        return; // Salir sin hacer nada
    }
    
    // Intentar reanudar AudioContext primero (necesario para Chrome/Brave)
    if (audio.state === 'suspended') {
        audio.resume();
    }
    
    // Intentar reproducir si no está iniciada o si está pausada (y el juego NO está en pausa)
    if (!musicaIniciada || bgAudio.paused) {
        bgAudio.play().then(() => {
            musicaIniciada = true;
            console.log('Música iniciada correctamente');
        }).catch(err => {
            console.log('Audio bloqueado, reintentar con siguiente interacción');
        });
    }
}

// Múltiples eventos para asegurar compatibilidad con todos los navegadores
document.addEventListener("click", iniciarMusica, { once: false });
document.addEventListener("touchstart", iniciarMusica, { once: false });
document.addEventListener("touchend", iniciarMusica, { once: false });

/* ===== SONIDOS ===== */
const audio = new AudioContext();

function laser() {
    const o = audio.createOscillator(),
        g = audio.createGain();
    o.type = "triangle";
    o.frequency.value = 450;
    g.gain.value = 0.03;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.frequency.exponentialRampToValueAtTime(120, audio.currentTime + 0.12);
    o.stop(audio.currentTime + 0.12);
}


function boom() {
    const o = audio.createOscillator(),
        g = audio.createGain();
    o.type = "sawtooth";
    o.frequency.value = 200;
    g.gain.value = 0.15;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.frequency.exponentialRampToValueAtTime(40, audio.currentTime + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.3);
    o.stop(audio.currentTime + 0.3);
}

function powerUpSound() {
    const o = audio.createOscillator(),
        g = audio.createGain();
    o.type = "sine";
    o.frequency.value = 800;
    g.gain.value = 0.1;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.frequency.exponentialRampToValueAtTime(1200, audio.currentTime + 0.2);
    o.stop(audio.currentTime + 0.2);
}

/* ===== VARIABLES ===== */
let mouseX = window.innerWidth / 2;
let balas = [], balasBoss = [], enemigos = [], explosiones = [], estrellas = [], powerUps = [];
let score = 0, vidas = 5;
let paused = false, gameOver = false, win = false;
let boss = null, bossInterval = null;
const nave = { x: window.innerWidth / 2, y: window.innerHeight - 80 };
let naveDañada = 0; // Para efecto de parpadeo
let startScreen = true; // Nueva variable para la pantalla de inicio

/* ===== COOLDOWN ===== */
const disparoCooldown = 200;
let ultimaBala = 0;

/* ===== POWER-UP ===== */
const intervaloPowerUp = 30000; // 30 segundos
let estiloDisparo = "normal";
let powerUpActivo = false;
let tiempoPowerUp = 15000; // Duración del power-up aumentada a 15 segundos
let inicioPowerUp = 0;
let powerUpSpawnInterval = null;

function spawnPowerUp() {
    if (!gameOver && !stageScreen && !paused && !startScreen) {
        powerUps.push({
            x: Math.random() * (window.innerWidth - 30) + 15,
            y: -30,
            vy: 2
        });
    }
}

function iniciarSpawnPowerUps() {
    if (powerUpSpawnInterval) return;
    powerUpSpawnInterval = setInterval(spawnPowerUp, intervaloPowerUp);
}

function detenerSpawnPowerUps() {
    if (powerUpSpawnInterval) {
        clearInterval(powerUpSpawnInterval);
        powerUpSpawnInterval = null;
    }
}

// Iniciar el spawn
// iniciarSpawnPowerUps(); // Se inicia ahora desde la pantalla de inicio

/* ===== TEMPORIZADOR - CORREGIDO ===== */
let tiempoTotal = 240; // 4 minutos para completar los 3 stages
let tiempoInicio = Date.now();
let tiempoPausado = 0; // Acumulador de tiempo en pausa
let tiempoInicoPausa = 0; // Cuando se pausó

/* ===== IMAGENES ===== */
const naveImg = new Image();
naveImg.src = "./img/nave.png"; // Ruta relativa explícita con ./
naveImg.onerror = () => {
    console.error('Error cargando nave.png');
};
naveImg.onload = () => console.log('nave.png cargada OK');

const jefeImg = new Image();
jefeImg.src = "./img/jefe.png";
jefeImg.onerror = () => console.error('Error cargando jefe.png');

const jefe2Img = new Image();
jefe2Img.src = "./img/jefe2.png";
jefe2Img.onerror = () => console.error('Error cargando jefe2.png');

const jefe3Img = new Image();
jefe3Img.src = "./img/jefe3.png";
jefe3Img.onerror = () => console.error('Error cargando jefe3.png');

const enemyImg = new Image();
enemyImg.src = "./img/enemy.png";
enemyImg.onerror = () => {
    console.error('Error cargando enemy.png');
};

const logoImg = new Image();
logoImg.src = "./img/logo.png";
logoImg.onerror = () => console.error('Error cargando logo.png');

// Variable para verificar si las imágenes críticas están cargadas
let imagenesListas = false;
let tiempoInicioVerificacion = Date.now();

// Verificar que las imágenes críticas estén cargadas - VERSIÓN SIMPLIFICADA
function verificarImagenes() {
    const tiempoTranscurrido = Date.now() - tiempoInicioVerificacion;
    
    // Después de 2 segundos, continuar de todos modos (más rápido)
    if (tiempoTranscurrido > 2000) {
        imagenesListas = true;
        console.warn('Continuando sin esperar imágenes - usando fallbacks');
        return;
    }
    
    // Verificación más agresiva: si cualquier imagen tiene datos, continuar
    if ((naveImg.complete && naveImg.width > 0) || 
        (enemyImg.complete && enemyImg.width > 0) ||
        tiempoTranscurrido > 1000) { // O después de 1 segundo
        imagenesListas = true;
        console.log('Continuando al juego');
    } else {
        setTimeout(verificarImagenes, 50); // Verificar más rápido (cada 50ms)
    }
}
verificarImagenes();

/* ===== CONTROLES ===== */
// Mouse para desktop
document.addEventListener("mousemove", e => {
    mouseX = e.clientX;
});

// Touch para móvil - seguir el dedo
let touchActive = false;
document.addEventListener("touchstart", e => {
    // Verificar si el touch es sobre el botón de pausa
    const touch = e.touches[0];
    const pauseBtn = document.getElementById("pauseBtn");
    const rect = pauseBtn.getBoundingClientRect();
    
    // Si el touch está sobre el botón de pausa, NO actualizar mouseX
    if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
        touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
        // Es el botón de pausa, no actualizar mouseX
        return;
    }
    
    touchActive = true;
    mouseX = touch.clientX;
});

document.addEventListener("touchmove", e => {
    e.preventDefault();
    if (touchActive && e.touches.length > 0) {
        mouseX = e.touches[0].clientX;
    }
}, { passive: false });

document.addEventListener("touchend", () => {
    touchActive = false;
});

document.addEventListener("touchcancel", () => {
    touchActive = false;
});

/* ===== ESTRELLAS ===== */
for (let i = 0; i < 100; i++) {
    estrellas.push({ 
        x: Math.random() * window.innerWidth, 
        y: Math.random() * window.innerHeight, 
        s: Math.random() * 2 + 1 
    });
}

function fondo() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    
    // Stage 1: Negro, Stage 2: Rojo oscuro, Stage 3: Rojo intenso
    if (stage === 1) {
        ctx.fillStyle = "black";
    } else if (stage === 2) {
        ctx.fillStyle = "#100000";
    } else {
        ctx.fillStyle = "#000020"; // Stage 3: más rojo
    }
    
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "white";
    
    estrellas.forEach(e => {
        if (!paused && !stageScreen) {
            e.y += e.s;
            if (e.y > h) {
                e.y = 0;
                e.x = Math.random() * w;
            }
        }
        ctx.fillRect(e.x, e.y, e.s, e.s);
    });
}

/* ===== NAVE ===== */
function drawNave() {
    if (!paused && !stageScreen) nave.x += (mouseX - nave.x) * 0.2;
    
    // Efecto de parpadeo al recibir daño
    if (Date.now() - naveDañada < 1000 && Math.floor(Date.now() / 100) % 2 === 0) {
        return;
    }
    
    ctx.save(); // Guardar estado del contexto
    ctx.shadowBlur = 15;
    ctx.shadowColor = "#0ff";
    
    if (naveImg.complete && naveImg.width > 0) {
        ctx.drawImage(naveImg, nave.x - NAVE_WIDTH/2, nave.y - NAVE_HEIGHT/2, NAVE_WIDTH, NAVE_HEIGHT);
    } else {
        // Fallback: dibujar nave espacial con formas geométricas detalladas
        const time = Date.now();
        
        // Cuerpo principal de la nave (triángulo)
        ctx.fillStyle = "#0ff";
        ctx.beginPath();
        ctx.moveTo(nave.x, nave.y - NAVE_HEIGHT/2); // Punta superior
        ctx.lineTo(nave.x - NAVE_WIDTH/3, nave.y + NAVE_HEIGHT/2); // Izquierda
        ctx.lineTo(nave.x + NAVE_WIDTH/3, nave.y + NAVE_HEIGHT/2); // Derecha
        ctx.closePath();
        ctx.fill();
        
        // Alas laterales
        ctx.fillStyle = "#088";
        ctx.beginPath();
        ctx.moveTo(nave.x - NAVE_WIDTH/3, nave.y + NAVE_HEIGHT/4);
        ctx.lineTo(nave.x - NAVE_WIDTH/2, nave.y + NAVE_HEIGHT/2);
        ctx.lineTo(nave.x - NAVE_WIDTH/3, nave.y + NAVE_HEIGHT/2);
        ctx.closePath();
        ctx.fill();
        
        ctx.beginPath();
        ctx.moveTo(nave.x + NAVE_WIDTH/3, nave.y + NAVE_HEIGHT/4);
        ctx.lineTo(nave.x + NAVE_WIDTH/2, nave.y + NAVE_HEIGHT/2);
        ctx.lineTo(nave.x + NAVE_WIDTH/3, nave.y + NAVE_HEIGHT/2);
        ctx.closePath();
        ctx.fill();
        
        // Cabina (cockpit)
        ctx.fillStyle = "#0ff";
        ctx.beginPath();
        ctx.arc(nave.x, nave.y - NAVE_HEIGHT/6, NAVE_WIDTH/6, 0, Math.PI * 2);
        ctx.fill();
        
        // Ventana de la cabina
        ctx.fillStyle = "#00ffff";
        ctx.beginPath();
        ctx.arc(nave.x, nave.y - NAVE_HEIGHT/6, NAVE_WIDTH/10, 0, Math.PI * 2);
        ctx.fill();
    }
    
    ctx.shadowBlur = 0;
    
    // Propulsor animado - cambia de tamaño y color
    const time = Date.now();
    const propulsorWidth = NAVE_WIDTH * 0.3;
    
    // Animación de altura (pulsación)
    const heightVariation = Math.sin(time / 50) * 3 + 5; // Oscila entre 2 y 8
    const propulsorHeight = NAVE_HEIGHT * 0.15 + heightVariation;
    
    // Animación de color (alterna entre cyan, cyan brillante y verde)
    const colorIndex = Math.floor(time / 100) % 3;
    const colores = ["#0ff", "#0ef", "#0f0"];
    ctx.fillStyle = colores[colorIndex];
    
    // Dibuja el propulsor con efecto de brillo
    ctx.shadowBlur = 10;
    ctx.shadowColor = colores[colorIndex];
    ctx.fillRect(nave.x - propulsorWidth/2, nave.y + NAVE_HEIGHT/2 - 5, propulsorWidth, propulsorHeight);
    
    // Propulsor secundario más pequeño (llama interna)
    if (Math.floor(time / 80) % 2 === 0) {
        ctx.fillStyle = "#fff";
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#fff";
        const smallHeight = propulsorHeight * 0.6;
        const smallWidth = propulsorWidth * 0.5;
        ctx.fillRect(nave.x - smallWidth/2, nave.y + NAVE_HEIGHT/2 - 3, smallWidth, smallHeight);
    }
    
    ctx.restore(); // Restaurar estado del contexto
}

/* ===== ENEMIGOS ===== */
let enemySpawnInterval = null;

function iniciarSpawnEnemigos() {
    if (enemySpawnInterval) return; // Ya está corriendo
    
    enemySpawnInterval = setInterval(() => {
        const puntosParaBoss = stage === 1 ? 150 : stage === 2 ? 200 : 250;
        if (score >= puntosParaBoss || gameOver || boss || stageScreen || paused || startScreen) return;
        
        // Stage 1: Velocidad moderada
        // Stage 2: Velocidad más rápida
        // Stage 3: Velocidad máxima
        let velocidad;
        if (stage === 1) {
            velocidad = 2.5 + Math.random() * 2;
        } else if (stage === 2) {
            velocidad = 5 + Math.random() * 3;
        } else {
            velocidad = 6 + Math.random() * 4; // Stage 3: más rápido
        }
        
        enemigos.push({ 
            x: Math.random() * window.innerWidth, 
            y: -30, 
            s: velocidad 
        });
    }, stage === 1 ? 600 : stage === 2 ? 500 : 400); // Stage 3: cada 400ms (más enemigos)
}

function detenerSpawnEnemigos() {
    if (enemySpawnInterval) {
        clearInterval(enemySpawnInterval);
        enemySpawnInterval = null;
    }
}

// Iniciar el spawn al comenzar
// iniciarSpawnEnemigos(); // Se inicia ahora desde la pantalla de inicio

/* ===== DISPARO AUTOMÁTICO ===== */
setInterval(() => {
    if (!paused && !gameOver && !stageScreen && !startScreen) {
        const ahora = Date.now();
        if (ahora - ultimaBala < disparoCooldown) return;
        
        laser();
        ultimaBala = ahora;
        
        if (estiloDisparo === "especial") {
            // Disparo especial con power-up
            if (stage === 1) {
                // Stage 1: 3 disparos (izquierda, centro, derecha)
                balas.push(
                    { x: nave.x - 20, y: nave.y - 30, color: "#ff0", width: 6, height: 16 },
                    { x: nave.x, y: nave.y - 30, color: "#0ff", width: 6, height: 16 },
                    { x: nave.x + 20, y: nave.y - 30, color: "#ff0", width: 6, height: 16 }
                );
            } else if (stage === 2) {
                // Stage 2: 5 disparos (patrón en abanico)
                balas.push(
                    { x: nave.x - 30, y: nave.y - 25, color: "#ff0", width: 6, height: 16 },
                    { x: nave.x - 15, y: nave.y - 30, color: "#f0f", width: 6, height: 16 },
                    { x: nave.x, y: nave.y - 30, color: "#0ff", width: 6, height: 16 },
                    { x: nave.x + 15, y: nave.y - 30, color: "#f0f", width: 6, height: 16 },
                    { x: nave.x + 30, y: nave.y - 25, color: "#ff0", width: 6, height: 16 }
                );
            } else {
                // Stage 3: 7 disparos (patrón completo)
                balas.push(
                    { x: nave.x - 40, y: nave.y - 20, color: "#f00", width: 6, height: 16 },
                    { x: nave.x - 26, y: nave.y - 28, color: "#ff0", width: 6, height: 16 },
                    { x: nave.x - 13, y: nave.y - 32, color: "#f0f", width: 6, height: 16 },
                    { x: nave.x, y: nave.y - 32, color: "#0ff", width: 7, height: 18 },
                    { x: nave.x + 13, y: nave.y - 32, color: "#f0f", width: 6, height: 16 },
                    { x: nave.x + 26, y: nave.y - 28, color: "#ff0", width: 6, height: 16 },
                    { x: nave.x + 40, y: nave.y - 20, color: "#f00", width: 6, height: 16 }
                );
            }
        } else {
            // Disparo normal (sin power-up)
            if (stage === 1) {
                // Stage 1: Disparo doble
                balas.push(
                    { x: nave.x - 10, y: nave.y - 30, color: "#0ff", width: 4, height: 12 },
                    { x: nave.x + 10, y: nave.y - 30, color: "#0ff", width: 4, height: 12 }
                );
            } else if (stage === 2) {
                // Stage 2: Disparo triple
                balas.push(
                    { x: nave.x - 12, y: nave.y - 30, color: "#0ff", width: 4, height: 12 },
                    { x: nave.x, y: nave.y - 30, color: "#0ff", width: 5, height: 14 },
                    { x: nave.x + 12, y: nave.y - 30, color: "#0ff", width: 4, height: 12 }
                );
            } else {
                // Stage 3: Disparo cuádruple
                balas.push(
                    { x: nave.x - 15, y: nave.y - 30, color: "#0ff", width: 4, height: 12 },
                    { x: nave.x - 5, y: nave.y - 32, color: "#0ff", width: 5, height: 14 },
                    { x: nave.x + 5, y: nave.y - 32, color: "#0ff", width: 5, height: 14 },
                    { x: nave.x + 15, y: nave.y - 30, color: "#0ff", width: 4, height: 12 }
                );
            }
        }
    }
}, 200);

/* ===== EXPLOSION ===== */
function explosion(x, y) {
    boom();
    for (let i = 0; i < 20; i++) {
        explosiones.push({
            x: x + Math.random() * 20 - 10,
            y: y + Math.random() * 20 - 10,
            dx: Math.random() * 4 - 2,
            dy: Math.random() * 4 - 2,
            life: 30,
            color: ["orange", "red", "yellow"][Math.floor(Math.random() * 3)]
        });
    }
}

/* ===== JEFE ===== */
let stageScreen = false;

function spawnBoss() {
    let vida, velocidadMovimiento, numBalas, velocidadBalas, frecuenciaDisparo, imagen;
    
    if (stage === 1) {
        vida = 200;
        velocidadMovimiento = 3;
        numBalas = 3;
        velocidadBalas = 5;
        frecuenciaDisparo = 1500;
        imagen = jefeImg;
    } else if (stage === 2) {
        vida = 300;
        velocidadMovimiento = 4;
        numBalas = 5;
        velocidadBalas = 7;
        frecuenciaDisparo = 1200;
        imagen = jefe2Img;
    } else {
        // Stage 3: Boss FINAL - Extremadamente difícil
        vida = 500;
        velocidadMovimiento = 6;
        numBalas = 7;
        velocidadBalas = 8;
        frecuenciaDisparo = 1000;
        imagen = jefe3Img;
    }
    
    boss = {
        x: window.innerWidth / 2,
        y: 100,
        vida: vida,
        vidaMaxima: vida,
        dir: velocidadMovimiento,
        img: imagen,
        numBalas: numBalas,
        velocidadBalas: velocidadBalas
    };

    if (bossInterval) clearInterval(bossInterval);
    bossInterval = setInterval(() => {
        if (boss && !paused && !gameOver && !stageScreen) {
            for (let i = 0; i < boss.numBalas; i++) {
                const spread = stage === 3 ? 100 : 80; // Stage 3: balas más dispersas
                balasBoss.push({
                    x: boss.x + (Math.random() * spread - spread/2),
                    y: boss.y + 40,
                    vy: boss.velocidadBalas
                });
            }
        }
    }, frecuenciaDisparo);
}

/* ===== PAUSA - CORREGIDO ===== */
function pausa() {
    paused = !paused;
    const btn = document.getElementById("pauseBtn");
    
    if (paused) {
        // Al pausar: guardar el momento y PAUSAR audio de verdad
        tiempoInicoPausa = Date.now();
        btn.textContent = "▶ Reanudar";
        
        // Sincronizar mouseX con posición de la nave
        mouseX = nave.x;
        
        // PAUSAR el audio (sin resetear)
        if (!bgAudio.paused) {
            bgAudio.pause();
            console.log('⏸ Música pausada');
        }
    } else {
        // Al despausar: acumular el tiempo que estuvo pausado
        tiempoPausado += Date.now() - tiempoInicoPausa;
        btn.textContent = "⏸ Pausa";
        
        // REANUDAR el audio desde donde se pausó (NO resetear)
        
        // Paso 1: Reanudar AudioContext (crítico para navegadores)
        if (audio.state === 'suspended') {
            audio.resume().then(() => {
                console.log('AudioContext reanudado');
                intentarReproducirAudio();
            }).catch(() => {
                intentarReproducirAudio();
            });
        } else {
            intentarReproducirAudio();
        }
        
        function intentarReproducirAudio() {
            // NO resetear currentTime - continuar desde donde se pausó
            // bgAudio.currentTime = 0; // ← REMOVIDO para que NO reinicie
            
            bgAudio.play().then(() => {
                musicaIniciada = true;
                console.log('▶ Música reanudada desde', Math.floor(bgAudio.currentTime), 'segundos');
            }).catch(err => {
                console.log('⚠️ Primer intento falló:', err.message);
                // Si falla, intentar UNA VEZ MÁS después de un momento
                setTimeout(() => {
                    bgAudio.play().then(() => {
                        musicaIniciada = true;
                        console.log('✅ Música iniciada en segundo intento');
                    }).catch(e => {
                        console.log('❌ Audio bloqueado. Intenta dar click en cualquier lugar.');
                    });
                }, 200);
            });
        }
    }
}

/* ===== LOOP PRINCIPAL ===== */
resizeCanvas();

function game() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    
    fondo();

    // ===== PANTALLA DE CARGA =====
    if (!imagenesListas) {
        ctx.fillStyle = "rgba(0,0,0,0.85)";
        ctx.fillRect(0, 0, w, h);
        
        ctx.fillStyle = "#0ff";
        ctx.font = "bold 32px monospace";
        ctx.textAlign = "center";
        ctx.fillText("CARGANDO...", w/2, h/2);
        
        // Animación de puntos
        const dots = ".".repeat((Math.floor(Date.now() / 500) % 4));
        ctx.fillStyle = "#0f0";
        ctx.font = "24px monospace";
        ctx.fillText(dots, w/2, h/2 + 40);
        
        requestAnimationFrame(game);
        return;
    }

    // ===== PANTALLA DE INICIO =====
    if (startScreen) {
        // Ocultar UI durante pantalla de inicio
        document.getElementById("ui").classList.add("hidden");
        
        // Dibujar estrellas animadas de fondo
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fillRect(0, 0, w, h);

        // Logo o imagen de título (opcional)
        if (logoImg.complete && logoImg.width > 0) {
            const logoWidth = Math.min(w * 0.6, 400);
            const logoHeight = logoWidth * (logoImg.height / logoImg.width);
            ctx.drawImage(logoImg, (w - logoWidth) / 2, h * 0.15, logoWidth, logoHeight);
        } else {
            // Si no hay logo, mostrar título en texto
            ctx.fillStyle = "#0ff";
            ctx.shadowBlur = 20;
            ctx.shadowColor = "#0ff";
            ctx.font = "bold 48px monospace";
            ctx.textAlign = "center";
            ctx.fillText("NAVES RETRO", w/2, h * 0.25);
            ctx.font = "bold 36px monospace";
            ctx.fillText("GAMER", w/2, h * 0.35);
            ctx.shadowBlur = 0;
        }

        // Mensaje de bienvenida
        ctx.fillStyle = "white";
        ctx.font = "15px monospace";
        ctx.textAlign = "center";
        ctx.fillText("¡Defiende la galaxia. La invasión comenzo!", w/2, h * 0.5);
        ctx.font = "16px monospace";
        ctx.fillStyle = "#0f0";
        ctx.fillText("Mueve tu nave y dispara automáticamente", w/2, h * 0.56);
        ctx.fillText("Recoge power-ups para mejorar tu arma", w/2, h * 0.61);

        // Botón START
        const btnWidth = Math.min(250, w * 0.6);
        const btnHeight = 60;
        const btnX = (w - btnWidth) / 2;
        const btnY = h * 0.7;

        // Efecto de pulso en el botón
        const pulse = Math.sin(Date.now() / 300) * 0.1 + 1;
        
        ctx.save();
        ctx.translate(w/2, btnY + btnHeight/2);
        ctx.scale(pulse, pulse);
        ctx.translate(-w/2, -(btnY + btnHeight/2));
        
        ctx.fillStyle = "#0f0";
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#0f0";
        ctx.fillRect(btnX, btnY, btnWidth, btnHeight);
        
        ctx.shadowBlur = 0;
        ctx.fillStyle = "black";
        ctx.font = "bold 32px monospace";
        ctx.textAlign = "center";
        ctx.fillText("INICIAR", w/2, btnY + 40);
        ctx.restore();

        // Créditos
        ctx.fillStyle = "#888";
        ctx.font = "14px monospace";
        ctx.fillText("Presiona INICIAR para comenzar", w/2, h * 0.88);
        // ===== TUS CRÉDITOS =====
        ctx.fillStyle = "#0ff";
        ctx.font = "16px monospace";
        ctx.fillText("Creado por: Cesar Ancho Dev", w/2, h * 0.95);
        ctx.font = "12px monospace";
        ctx.fillStyle = "#0ff";
        ctx.fillText("© 2026 - Naves Retro Gamer", w/2, h * 0.98);    
        // Manejo de clics/toques
        const handleStartClick = (e) => {
            // Intentar iniciar música con la primera interacción
            iniciarMusica();
            
            const rect = c.getBoundingClientRect();
            const clickX = (e.clientX || e.touches[0].clientX) - rect.left;
            const clickY = (e.clientY || e.touches[0].clientY) - rect.top;
            
            if (clickX >= btnX && clickX <= btnX + btnWidth &&
                clickY >= btnY && clickY <= btnY + btnHeight) {
                startScreen = false;
                tiempoInicio = Date.now();
                document.getElementById("ui").classList.remove("hidden"); // Mostrar UI
                iniciarSpawnEnemigos(); // Iniciar spawns al comenzar
                iniciarSpawnPowerUps();
                c.onclick = null;
                c.ontouchstart = null;
            }
        };

        c.onclick = handleStartClick;
        c.ontouchstart = handleStartClick;
        
        requestAnimationFrame(game);
        return;
    }

    // CÁLCULO DEL TIEMPO RESTANTE - CORREGIDO
    const tiempoTranscurrido = Math.floor((Date.now() - tiempoInicio - tiempoPausado) / 1000);
    let tiempoRestante = Math.max(0, tiempoTotal - tiempoTranscurrido);
    
    // Verificar tiempo agotado
    if (tiempoRestante <= 0 && !gameOver && !stageScreen) {
        gameOver = true;
        win = false;
    }

    // Verificar power-up time
    if (powerUpActivo && Date.now() - inicioPowerUp > tiempoPowerUp) {
        powerUpActivo = false;
        estiloDisparo = "normal";
    }

    // PANTALLA DE GAME OVER / WIN
    if (gameOver) {
        drawNave();
        
        enemigos.forEach((e, i) => {
            if (enemyImg.complete) {
                ctx.drawImage(enemyImg, e.x - ENEMY_WIDTH/2, e.y - ENEMY_HEIGHT/2, ENEMY_WIDTH, ENEMY_HEIGHT);
            }
        });
        
        balas.forEach((b, i) => {
            ctx.fillStyle = b.color || "#0ff";
            ctx.fillRect(b.x - (b.width || 4) / 2, b.y, b.width || 4, b.height || 12);
        });
        
        explosiones.forEach((e, i) => {
            ctx.fillStyle = e.color || "orange";
            ctx.globalAlpha = e.life / 30;
            ctx.fillRect(e.x, e.y, 4, 4);
            ctx.globalAlpha = 1;
        });

        ctx.fillStyle = "rgba(0,0,0,0.85)";
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = win ? "lime" : "red";
        ctx.font = "40px monospace";
        ctx.textAlign = "center";
        ctx.fillText(win ? "¡VICTORIA!" : "FIN DEL JUEGO", w/2, h/2 - 80);
        
        ctx.fillStyle = "white";
        ctx.font = "24px monospace";
        ctx.fillText(`Puntuación Final: ${score}`, w/2, h/2 - 30);

        const btnWidth = Math.min(200, w * 0.5), btnHeight = 50;
        const btnX = w/2 - btnWidth/2;
        const btnY = h/2 + 20;
        
        ctx.fillStyle = "lime";
        ctx.fillRect(btnX, btnY, btnWidth, btnHeight);

        ctx.fillStyle = "black";
        ctx.font = "28px monospace";
        ctx.fillText("Reiniciar", w/2, btnY + 35);

        // ===== TUS CRÉDITOS =====
        ctx.fillStyle = "#0ff";
        ctx.font = "16px monospace";
        ctx.fillText("Creado por: Cesar Ancho Dev", w/2, h * 0.95);
        ctx.font = "12px monospace";
        ctx.fillStyle = "#0ff";
        ctx.fillText("© 2026 - Naves Retro Gamer", w/2, h * 0.98);

        const handleClick = (e) => {
            const rect = c.getBoundingClientRect();
            const clickX = (e.clientX || e.touches[0].clientX) - rect.left;
            const clickY = (e.clientY || e.touches[0].clientY) - rect.top;
            
            if (clickX >= btnX && clickX <= btnX + btnWidth &&
                clickY >= btnY && clickY <= btnY + btnHeight) {
                // Reiniciar todo y volver a pantalla de inicio
                stage = 1;
                score = 0;
                vidas = 5;
                gameOver = false;
                win = false;
                paused = false;
                boss = null;
                stageScreen = false;
                startScreen = true; // Volver a pantalla de inicio
                estiloDisparo = "normal";
                powerUpActivo = false;
                balas = [];
                balasBoss = [];
                enemigos = [];
                explosiones = [];
                powerUps = [];
                tiempoInicio = Date.now();
                tiempoPausado = 0;
                tiempoInicoPausa = 0;
                nave.x = window.innerWidth / 2;
                nave.y = window.innerHeight - 80;
                c.onclick = null;
                c.ontouchstart = null;
                
                if (bossInterval) {
                    clearInterval(bossInterval);
                    bossInterval = null;
                }
                
                detenerSpawnEnemigos();
                detenerSpawnPowerUps();
                
                document.getElementById("pauseBtn").textContent = "⏸ Pausa";
            }
        };

        c.onclick = handleClick;
        c.ontouchstart = handleClick;
        
        requestAnimationFrame(game);
        return;
    }

    // PANTALLA PAUSA
    if (paused) {
        drawNave();
        
        enemigos.forEach((e, i) => {
            if (enemyImg.complete) {
                ctx.drawImage(enemyImg, e.x - ENEMY_WIDTH/2, e.y - ENEMY_HEIGHT/2, ENEMY_WIDTH, ENEMY_HEIGHT);
            }
        });
        
        if (boss) {
            if (boss.img.complete) {
                ctx.drawImage(boss.img, boss.x - BOSS_WIDTH/2, boss.y - BOSS_HEIGHT/2, BOSS_WIDTH, BOSS_HEIGHT);
            }
            ctx.fillStyle = "red";
            ctx.fillRect(boss.x - 60, boss.y - 50, 120, 10);
            ctx.fillStyle = "lime";
            ctx.fillRect(boss.x - 60, boss.y - 50, 120 * (boss.vida / boss.vidaMaxima), 10);
        }
        
        balas.forEach((b, i) => {
            ctx.fillStyle = b.color || "#0ff";
            ctx.fillRect(b.x - (b.width || 4) / 2, b.y, b.width || 4, b.height || 12);
        });
        
        balasBoss.forEach((b, i) => {
            ctx.fillStyle = "orange";
            ctx.fillRect(b.x - 3, b.y, 6, 12);
        });
        
        explosiones.forEach((e, i) => {
            ctx.fillStyle = e.color || "orange";
            ctx.globalAlpha = e.life / 30;
            ctx.fillRect(e.x, e.y, 4, 4);
            ctx.globalAlpha = 1;
        });
        
        ctx.fillStyle = "rgba(0,0,0,0.7)";
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = "white";
        ctx.font = "40px monospace";
        ctx.textAlign = "center";
        ctx.fillText("⏸ PAUSA", w/2, h/2);
        
        requestAnimationFrame(game);
        return;
    }

    // PANTALLA DE TRANSICIÓN ENTRE STAGES
    if (stageScreen) {
        drawNave();
        
        enemigos.forEach((e, i) => {
            if (enemyImg.complete) {
                ctx.drawImage(enemyImg, e.x - ENEMY_WIDTH/2, e.y - ENEMY_HEIGHT/2, ENEMY_WIDTH, ENEMY_HEIGHT);
            }
        });
        
        balas.forEach((b, i) => {
            ctx.fillStyle = b.color || "#0ff";
            ctx.fillRect(b.x - (b.width || 4) / 2, b.y, b.width || 4, b.height || 12);
        });
        
        explosiones.forEach((e, i) => {
            ctx.fillStyle = e.color || "orange";
            ctx.globalAlpha = e.life / 30;
            ctx.fillRect(e.x, e.y, 4, 4);
            ctx.globalAlpha = 1;
        });
        
        ctx.fillStyle = "rgba(0,0,0,0.85)";
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = "white";
        ctx.font = "28px monospace";
        ctx.textAlign = "center";
        ctx.fillText(`🏆 NIVEL ${stage} COMPLETADO`, w/2, h/2 - 80);
        ctx.font = "24px monospace";
        ctx.fillText(`Puntuación: ${score}`, w/2, h/2 - 40);

        const btnWidth = Math.min(200, w * 0.5), btnHeight = 50;
        const btnX = w/2 - btnWidth/2;
        const btnY = h/2;
        
        ctx.fillStyle = "lime";
        ctx.fillRect(btnX, btnY, btnWidth, btnHeight);

        ctx.fillStyle = "black";
        ctx.font = "28px monospace";
        ctx.fillText(`NIVEL ${stage + 1}`, w/2, btnY + 35);

        const handleStageClick = (e) => {
            const rect = c.getBoundingClientRect();
            const clickX = (e.clientX || e.touches[0].clientX) - rect.left;
            const clickY = (e.clientY || e.touches[0].clientY) - rect.top;
            
            if (clickX >= btnX && clickX <= btnX + btnWidth &&
                clickY >= btnY && clickY <= btnY + btnHeight) {
                stage++; // Incrementar al siguiente stage
                stageScreen = false;
                boss = null;
                score = 0;
                estiloDisparo = "especial";
                powerUpActivo = true;
                inicioPowerUp = Date.now();
                tiempoInicio = Date.now();
                tiempoPausado = 0;
                tiempoInicoPausa = 0;
                balas = [];
                enemigos = [];
                balasBoss = [];
                explosiones = [];
                nave.x = window.innerWidth / 2;
                nave.y = window.innerHeight - 80;
                c.onclick = null;
                c.ontouchstart = null;
                
                detenerSpawnEnemigos();
                detenerSpawnPowerUps();
                iniciarSpawnEnemigos();
                iniciarSpawnPowerUps();
            }
        };

        c.onclick = handleStageClick;
        c.ontouchstart = handleStageClick;
        
        requestAnimationFrame(game);
        return;
    }

    // JUEGO NORMAL
    drawNave();

    /* ===== POWER-UPS ===== */
    powerUps = powerUps.filter((p, i) => {
        p.y += p.vy;
        
        ctx.save();
        ctx.fillStyle = "#ff0";
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#ff0";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
        ctx.fillStyle = "black";
        ctx.font = "bold 16px monospace";
        ctx.textAlign = "center";
        ctx.fillText("P", p.x, p.y + 6);
        ctx.restore();
        
        if (Math.abs(p.x - nave.x) < 35 && Math.abs(p.y - nave.y) < 35) {
            estiloDisparo = "especial";
            powerUpActivo = true;
            inicioPowerUp = Date.now();
            powerUpSound();
            return false;
        }
        
        return p.y < h + 50;
    });

    /* ===== ENEMIGOS ===== */
    for (let i = enemigos.length - 1; i >= 0; i--) {
        const e = enemigos[i];
        e.y += e.s;
        
        ctx.save();
        if (enemyImg.complete && enemyImg.width > 0) {
            ctx.drawImage(enemyImg, e.x - ENEMY_WIDTH/2, e.y - ENEMY_HEIGHT/2, ENEMY_WIDTH, ENEMY_HEIGHT);
        } else {
            // Fallback: dibujar enemigo alien amenazante
            ctx.shadowBlur = 15;
            ctx.shadowColor = "red";
            
            // Cuerpo del alien (círculo rojo)
            ctx.fillStyle = "#f00";
            ctx.beginPath();
            ctx.arc(e.x, e.y, ENEMY_WIDTH/2.5, 0, Math.PI * 2);
            ctx.fill();
            
            // Antenas
            ctx.strokeStyle = "#800";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(e.x - 10, e.y - ENEMY_HEIGHT/3);
            ctx.lineTo(e.x - 15, e.y - ENEMY_HEIGHT/2);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(e.x + 10, e.y - ENEMY_HEIGHT/3);
            ctx.lineTo(e.x + 15, e.y - ENEMY_HEIGHT/2);
            ctx.stroke();
            
            // Puntas de antenas
            ctx.fillStyle = "#ff0";
            ctx.beginPath();
            ctx.arc(e.x - 15, e.y - ENEMY_HEIGHT/2, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(e.x + 15, e.y - ENEMY_HEIGHT/2, 3, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.shadowBlur = 0;
            
            // Ojos amenazantes
            ctx.fillStyle = "#ff0";
            ctx.beginPath();
            ctx.arc(e.x - 8, e.y - 3, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(e.x + 8, e.y - 3, 4, 0, Math.PI * 2);
            ctx.fill();
            
            // Pupilas
            ctx.fillStyle = "#000";
            ctx.beginPath();
            ctx.arc(e.x - 8, e.y - 3, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(e.x + 8, e.y - 3, 2, 0, Math.PI * 2);
            ctx.fill();
            
            // Boca amenazante
            ctx.strokeStyle = "#000";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(e.x, e.y + 5, 8, 0.2, Math.PI - 0.2);
            ctx.stroke();
        }
        ctx.restore();

        for (let j = balas.length - 1; j >= 0; j--) {
            const b = balas[j];
            if (Math.abs(b.x - e.x) < ENEMY_WIDTH/2 && Math.abs(b.y - e.y) < ENEMY_HEIGHT/2) {
                explosion(e.x, e.y);
                enemigos.splice(i, 1);
                balas.splice(j, 1);
                score += 5;
                // Stage 1: Boss a los 150 puntos
                // Stage 2: Boss a los 200 puntos
                // Stage 3: Boss a los 250 puntos
                if (stage === 1 && score >= 150 && !boss) spawnBoss();
                if (stage === 2 && score >= 200 && !boss) spawnBoss();
                if (stage === 3 && score >= 250 && !boss) spawnBoss();
                break;
            }
        }

        if (enemigos[i]) {
            if (Math.abs(e.x - nave.x) < (ENEMY_WIDTH + NAVE_WIDTH)/2 - 10 && 
                Math.abs(e.y - nave.y) < (ENEMY_HEIGHT + NAVE_HEIGHT)/2 - 10) {
                explosion(nave.x, nave.y);
                vidas--;
                naveDañada = Date.now();
                enemigos.splice(i, 1);
                if (vidas <= 0) gameOver = true;
            }
        }
    }

    enemigos = enemigos.filter(e => e.y < h + 50);

    /* ===== BALAS - CORREGIDO ===== */
    for (let i = balas.length - 1; i >= 0; i--) {
        const b = balas[i];
        b.y -= 8;
        
        ctx.save();
        ctx.fillStyle = b.color || "#0ff";
        ctx.shadowBlur = 10;
        ctx.shadowColor = b.color || "#0ff";
        ctx.fillRect(b.x - (b.width || 4) / 2, b.y, b.width || 4, b.height || 12);
        ctx.restore();
        
        if (b.y < -20) balas.splice(i, 1);
    }

    /* ===== BALAS JEFE ===== */
    for (let i = balasBoss.length - 1; i >= 0; i--) {
        const b = balasBoss[i];
        b.y += b.vy;
        
        ctx.save();
        ctx.fillStyle = "orange";
        ctx.shadowBlur = 10;
        ctx.shadowColor = "orange";
        ctx.fillRect(b.x - 3, b.y, 6, 12);
        ctx.restore();

        if (Math.abs(b.x - nave.x) < 40 && Math.abs(b.y - nave.y) < 20) {
            vidas--;
            naveDañada = Date.now();
            balasBoss.splice(i, 1);
            explosion(nave.x, nave.y);
            if (vidas <= 0) gameOver = true;
        } else if (b.y > h) {
            balasBoss.splice(i, 1);
        }
    }

    /* ===== JEFE ===== */
    if (boss) {
        boss.x += boss.dir;
        if (boss.x < BOSS_WIDTH/2 || boss.x > w - BOSS_WIDTH/2) boss.dir *= -1;
        
        ctx.save();
        
        // ===== AURA DIFUMINADA ALREDEDOR DEL JEFE =====
        const time = Date.now();
        const auraPulse = Math.sin(time / 200) * 10 + 30; // Pulsa entre 20 y 40
        
        // Color del aura según el stage
        let auraColor;
        if (stage === 1) {
            auraColor = "#f0f"; // Magenta para jefe 1
        } else if (stage === 2) {
            auraColor = "#f00"; // Rojo para jefe 2
        } else {
            auraColor = "#ff0"; // Amarillo/Dorado para jefe 3 (boss final)
        }
        
        // Aplicar el aura con shadowBlur
        ctx.shadowBlur = auraPulse;
        ctx.shadowColor = auraColor;
        
        if (boss.img.complete && boss.img.width > 0) {
            ctx.drawImage(boss.img, boss.x - BOSS_WIDTH/2, boss.y - BOSS_HEIGHT/2, BOSS_WIDTH, BOSS_HEIGHT);
        } else {
            // Fallback: dibujar boss épico con formas geométricas
            const pulseTime = Date.now();
            const pulse = Math.sin(pulseTime / 100) * 5;
            
            // Cuerpo central del boss
            ctx.fillStyle = auraColor;
            ctx.fillRect(boss.x - BOSS_WIDTH/2.5, boss.y - BOSS_HEIGHT/2.5, BOSS_WIDTH/1.2, BOSS_HEIGHT/1.2);
            
            // Alas/extensiones laterales
            ctx.fillStyle = auraColor;
            ctx.beginPath();
            ctx.moveTo(boss.x - BOSS_WIDTH/2.5, boss.y);
            ctx.lineTo(boss.x - BOSS_WIDTH/1.8, boss.y - BOSS_HEIGHT/3);
            ctx.lineTo(boss.x - BOSS_WIDTH/1.8, boss.y + BOSS_HEIGHT/3);
            ctx.closePath();
            ctx.fill();
            
            ctx.beginPath();
            ctx.moveTo(boss.x + BOSS_WIDTH/2.5, boss.y);
            ctx.lineTo(boss.x + BOSS_WIDTH/1.8, boss.y - BOSS_HEIGHT/3);
            ctx.lineTo(boss.x + BOSS_WIDTH/1.8, boss.y + BOSS_HEIGHT/3);
            ctx.closePath();
            ctx.fill();
            
            // Detalles brillantes (ventanas/luces)
            ctx.shadowBlur = 15;
            ctx.shadowColor = "white";
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.arc(boss.x - 15, boss.y - 10, 6 + pulse/2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(boss.x + 15, boss.y - 10, 6 + pulse/2, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.shadowBlur = auraPulse;
            
            // Núcleo central brillante
            ctx.fillStyle = stage === 3 ? "#ff0" : (stage === 2 ? "#f00" : "#f0f");
            ctx.beginPath();
            ctx.arc(boss.x, boss.y, 12 + pulse, 0, Math.PI * 2);
            ctx.fill();
            
            // Borde oscuro para definir mejor la forma
            ctx.strokeStyle = "#000";
            ctx.lineWidth = 2;
            ctx.strokeRect(boss.x - BOSS_WIDTH/2.5, boss.y - BOSS_HEIGHT/2.5, BOSS_WIDTH/1.2, BOSS_HEIGHT/1.2);
        }

        // Barra de vida (sin sombra)
        ctx.shadowBlur = 0;
        ctx.fillStyle = "red";
        ctx.fillRect(boss.x - 60, boss.y - 50, 120, 10);
        ctx.fillStyle = "lime";
        ctx.fillRect(boss.x - 60, boss.y - 50, 120 * (boss.vida / boss.vidaMaxima), 10);
        
        ctx.restore();

        for (let j = balas.length - 1; j >= 0; j--) {
            const b = balas[j];
            if (Math.abs(b.x - boss.x) < BOSS_WIDTH/2 && Math.abs(b.y - boss.y) < BOSS_HEIGHT/2) {
                boss.vida -= (estiloDisparo === "especial" ? 2 : 1);
                balas.splice(j, 1);

                if (boss.vida <= 0) {
                    explosion(boss.x, boss.y);
                    clearInterval(bossInterval);
                    bossInterval = null;

                    if (stage < 3) {
                        // Si no es el último stage, ir a pantalla de transición
                        stageScreen = true;
                        balasBoss = [];
                    } else {
                        // Stage 3 completado = VICTORIA TOTAL
                        win = true;
                        gameOver = true;
                    }
                    
                    boss = null;
                    break;
                }
            }
        }
    }

    /* ===== EXPLOSIONES ===== */
    for (let i = explosiones.length - 1; i >= 0; i--) {
        const e = explosiones[i];
        e.x += e.dx;
        e.y += e.dy;
        e.life--;
        
        ctx.save();
        ctx.fillStyle = e.color || "orange";
        ctx.globalAlpha = e.life / 30;
        ctx.fillRect(e.x, e.y, 4, 4);
        ctx.restore();
        
        if (e.life <= 0) {
            explosiones.splice(i, 1);
        }
    }

    // Actualizar info en pantalla
    const mins = Math.floor(tiempoRestante / 60);
    const secs = tiempoRestante % 60;
    const tiempoFormato = `${mins}:${secs.toString().padStart(2, '0')}`;
    
    document.getElementById("info").textContent = `⭐ ${score} ❤️ ${vidas} ⏱ ${tiempoFormato}${powerUpActivo ? ' 🔥 POWER-UP' : ''}`;

    requestAnimationFrame(game);
}

game();
