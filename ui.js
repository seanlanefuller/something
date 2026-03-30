export class NavigationUI {
    constructor(cosmos) {
        this.cosmos = cosmos;
        this.audioContext = null;
        this.ambientGain = null;
        this.voiceEnabled = true;
        this.ambientEnabled = true;
        this.visitedSystems = []; // Track {name, coords}
        this.init();
    }

    init() {
        this.btnScan = document.getElementById('btn-scan');
        this.btnNav = document.getElementById('id-nav-drive');
        this.btnWarp = document.getElementById('btn-warp');
        this.btnIntel = document.getElementById('btn-intel');
        this.logContainer = document.querySelector('.log-output');
        this.radarBlips = document.getElementById('radar-blips');
        this.driveStatus = 'none'; // none, warp, nav

        // Fuel System
        this.fuel = 100;
        this.fuelElement = document.getElementById('fuel-level');
        this.targetLockElement = document.getElementById('target-lock');

        // Artifact System
        this.artifacts = []; // Collected artifacts
        this.artifactDb = [
            { id: 'void_key', name: 'VOID_KEY', icon: '🗝️', rarity: 'common', desc: 'An ancient key interacting with dark matter.' },
            { id: 'quantum_shard', name: 'QUANTUM_SHARD', icon: '💎', rarity: 'rare', desc: 'A fragment of potential energy, vibrating constantly.' },
            { id: 'stellar_map', name: 'STELLAR_MAP', icon: '🗺️', rarity: 'rare', desc: 'Coordinates to a lost sector.' },
            { id: 'chronos_dust', name: 'CHRONOS_DUST', icon: '⏳', rarity: 'epic', desc: 'Dust that flows backwards in time.' },
            { id: 'neural_core', name: 'NEURAL_CORE', icon: '🧠', rarity: 'legendary', desc: 'A sentient AI core from a dead civilization.' }
        ];

        this.btnArchive = document.getElementById('btn-archive');
        this.btnCloseArchive = document.getElementById('btn-close-archive');
        this.archiveModal = document.getElementById('archive-modal');
        this.artifactGrid = document.getElementById('artifact-grid');

        // Commerce System
        this.credits = 0;
        this.creditElement = document.getElementById('credit-count');
        this.btnTrade = document.getElementById('btn-trade');
        this.tradeModal = document.getElementById('trade-modal');
        this.btnCloseTrade = document.getElementById('btn-close-trade');
        this.sellGrid = document.getElementById('sell-grid');
        this.upgradeGrid = document.getElementById('upgrade-grid');

        // Initialize Upgrades
        const upgradeCards = document.querySelectorAll('.upgrade-card');
        upgradeCards.forEach(card => {
            card.addEventListener('click', (e) => {
                e.stopPropagation();
                const type = card.dataset.id;
                const cost = parseInt(card.querySelector('.cost').innerText.replace(' CR', ''));
                this.buyUpgrade(type, cost);
            });
        });

        // Mission Start System
        this.btnStart = document.getElementById('btn-start');
        this.introScreen = document.getElementById('intro-screen');

        if (this.btnStart) {
            this.btnStart.addEventListener('click', (e) => {
                e.stopPropagation();
                this.startMission();
            });
        }

        // Discovery Logic
        if (this.btnScan) {
            this.btnScan.addEventListener('click', () => this.handleScan());
        }

        // Nav Toggle
        if (this.btnNav) {
            this.btnNav.addEventListener('click', () => this.toggleDrive('nav'));
        }

        // Warp Trigger
        if (this.btnWarp) {
            this.btnWarp.addEventListener('click', () => {
                if (this.driveStatus === 'warp') {
                    // Search for closest jump target in stars field
                    const jumpTarget = this.cosmos.findWarpTarget();
                    if (jumpTarget) {
                        this.handleWarp(jumpTarget.position);
                    } else {
                        this.addLog("ERROR: NO_JUMP_TARGET_IN_VECTOR");
                        this.speak("Target vector clear. No jump target found.");
                    }
                } else {
                    this.toggleDrive('warp');
                }
            });
        }

        // Intel/Log/Settings
        this.btnLog = document.getElementById('btn-log');
        this.btnSettings = document.getElementById('btn-settings');
        this.starLogPanel = document.getElementById('star-log-panel');
        this.settingsPanel = document.getElementById('settings-panel');
        this.starLogList = document.getElementById('star-log-list');

        if (this.btnLog) this.btnLog.addEventListener('click', () => this.togglePanel('log'));
        if (this.btnSettings) this.btnSettings.addEventListener('click', () => this.togglePanel('settings'));

        // Close buttons for panels
        document.querySelectorAll('.side-panel .close-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                btn.closest('.side-panel').classList.add('hidden');
            });
        });

        // Audio initialization (Legacy - now handled by startMission)
        // document.addEventListener('click', () => this.initAudio(), { once: true });

        // Artifact Archive Toggle
        if (this.btnArchive) {
            this.btnArchive.addEventListener('click', () => this.toggleArchive(true));
        }
        if (this.btnCloseArchive) {
            this.btnCloseArchive.addEventListener('click', () => this.toggleArchive(false));
        }

        // Original event listeners that were not replaced by the new block
        this.btnIntel.addEventListener('click', (e) => { e.stopPropagation(); this.handleIntel(); });
        this.btnTrade.addEventListener('click', (e) => { e.stopPropagation(); this.toggleTrade(true); });
        this.btnCloseTrade.addEventListener('click', (e) => { e.stopPropagation(); this.toggleTrade(false); });

        this.updateCoordinates();
        this.initRadar();
        this.startFuelRegen();

        // Register Initial System
        setTimeout(() => {
            this.registerSystemVisit("ORION_NEXUS_PRIME", { x: 0, y: 0, z: 0 });
        }, 1000);

        // Audio Toggles
        const voiceChk = document.getElementById('toggle-voice');
        const ambientChk = document.getElementById('toggle-ambient');
        if (voiceChk) voiceChk.addEventListener('change', (e) => this.voiceEnabled = e.target.checked);
        if (ambientChk) ambientChk.addEventListener('change', (e) => {
            this.ambientEnabled = e.target.checked;
            this.updateAmbientVolume();
        });

        if (this.creditElement) this.creditElement.parentElement.classList.remove('hidden');
    }

    startFuelRegen() {
        setInterval(() => {
            if (this.fuel < 100) {
                this.fuel += 1;
                this.updateFuelDisplay();
            }
        }, 1000);
    }

    updateFuelDisplay() {
        if (this.fuelElement) {
            this.fuelElement.style.width = `${this.fuel}%`;
            this.fuelElement.style.background = this.fuel < 20 ? 'var(--accent-red)' : 'var(--accent-cyan)';
        }
    }

    showTargetLock(isVisible, text = "JUMP TARGET LOCKED") {
        if (this.targetLockElement) {
            this.targetLockElement.style.opacity = isVisible ? '1' : '0';
            this.targetLockElement.textContent = text;
        }
    }

    updateAmbientVolume() {
        if (this.ambientGain) {
            this.ambientGain.gain.setTargetAtTime(this.ambientEnabled ? 0.03 : 0, this.audioContext.currentTime, 0.1);
        }
    }

    togglePanel(type) {
        if (type === 'log') {
            this.starLogPanel.classList.toggle('hidden');
            this.settingsPanel.classList.add('hidden');
            this.updateStarLogUI();
        } else if (type === 'settings') {
            this.settingsPanel.classList.toggle('hidden');
            this.starLogPanel.classList.add('hidden');
        }
    }

    registerSystemVisit(name, coords) {
        const coordKey = `${coords.x},${coords.y},${coords.z}`;
        if (!this.visitedSystems.find(s => `${s.coords.x},${s.coords.y},${s.coords.z}` === coordKey)) {
            this.visitedSystems.push({ name, coords });
            this.addLog(`SYSTEM_LOGGED: ${name}`);
            this.updateStarLogUI();
        }
    }

    updateStarLogUI() {
        if (!this.starLogList) return;
        this.starLogList.innerHTML = '';
        this.visitedSystems.forEach(system => {
            const entry = document.createElement('div');
            entry.className = 'log-entry';
            const c = system.coords;
            entry.innerHTML = `
                <div class="log-info">
                    <div class="log-name">${system.name}</div>
                    <div class="log-coords">X:${c.x.toFixed(0)} Y:${c.y.toFixed(0)} Z:${c.z.toFixed(0)}</div>
                </div>
                <button class="glass-btn jump-btn" style="padding: 5px 10px; font-size: 0.6rem;">JUMP</button>
            `;

            entry.querySelector('.jump-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.handleLogJump(system);
            });

            this.starLogList.appendChild(entry);
        });
    }

    handleLogJump(system) {
        if (this.fuel < 20) {
            this.speak("Insufficient fuel for jump.");
            return;
        }
        this.starLogPanel.classList.add('hidden');
        this.addLog(`INITIATING_RECALL_JUMP: ${system.name}`);
        this.speak(`Recalling coordinates for ${system.name.replace(/_/g, ' ')}. Aligning warp core.`);

        // Convert coords to world position for warp
        // In this game, coords are 1:1 with jump steps (5000 units)
        // But the target star position is what cosmos.warp needs.
        // We can synthesize a "fake" target position that represents the direction of the old system.
        // Or better yet, we can jump to the coords exactly.

        // For now, let's use the currentCoords logic in cosmos.js
        this.handleWarp(null, system.coords);
    }

    speak(text) {
        if (!this.voiceEnabled) return;
        if (!window.speechSynthesis) return;
        window.speechSynthesis.cancel(); // Interrupt current speech
        const msg = new SpeechSynthesisUtterance(text);
        msg.rate = 1.0;
        msg.pitch = 0.8; // Deep computer voice
        window.speechSynthesis.speak(msg);
    }

    initRadar() {
        setInterval(() => {
            this.radarBlips.innerHTML = '';
            const blipCount = Math.floor(Math.random() * 4);
            for (let i = 0; i < blipCount; i++) {
                const blip = document.createElement('div');
                blip.className = 'radar-blip';
                blip.style.left = `${Math.random() * 80 + 10}%`;
                blip.style.top = `${Math.random() * 80 + 10}%`;
                blip.style.animationDelay = `${Math.random() * 4}s`;
                this.radarBlips.appendChild(blip);
            }
        }, 4000);
    }

    initAudio() {
        if (this.audioContext) return;
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // High-Quality Ambient Engine Hum (Brownian Noise based)
        const bufferSize = 2 * this.audioContext.sampleRate;
        const noiseBuffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const output = noiseBuffer.getChannelData(0);

        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            output[i] = (lastOut + (0.02 * white)) / 1.02;
            lastOut = output[i];
            output[i] *= 3.5; // Final volume compensation
        }

        const noiseSource = this.audioContext.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        this.ambientGain = this.audioContext.createGain();
        this.ambientGain.gain.value = 0.03;

        const lpFilter = this.audioContext.createBiquadFilter();
        lpFilter.type = 'lowpass';
        lpFilter.frequency.value = 120;
        lpFilter.Q.value = 1;

        noiseSource.connect(lpFilter);
        lpFilter.connect(this.ambientGain);
        this.ambientGain.connect(this.audioContext.destination);
        noiseSource.start();

        // Subtle sub-harmonic hum
        const subOsc = this.audioContext.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.value = 43.65; // F1
        const subGain = this.audioContext.createGain();
        subGain.gain.value = 0.02;
        subOsc.connect(subGain);
        subGain.connect(this.ambientGain);
        subOsc.start();
    }


    playBlip(freq = 880, duration = 0.1) {
        if (!this.audioContext) return;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, this.audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freq / 2, this.audioContext.currentTime + duration);

        gain.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.audioContext.destination);

        osc.start();
        osc.stop(this.audioContext.currentTime + duration);
    }

    addLog(message) {
        const p = document.createElement('p');
        p.textContent = `> ${message}`;
        this.logContainer.innerHTML = ''; // Clear for typing effect
        this.logContainer.appendChild(p);
    }

    handleScan() {
        this.playBlip(600);
        const discoveries = [
            "CRYSTALLINE_CORE_DETECTED",
            "ABANDONED_RELIC_IDENTIFIED",
            "METHANE_ATMOSPHERE_STABLE",
            "UNSTABLE_VOID_POCKET_NEARBY"
        ];
        const result = discoveries[Math.floor(Math.random() * discoveries.length)];
        this.addLog(`SCANNING... ${result}`);

        // 30% chance to find an artifact
        if (Math.random() < 0.3) {
            this.discoverArtifact();
        } else {
            this.speak(`Scan complete. ${result.toLowerCase().replace(/_/g, ' ')} found.`);
        }

        this.animateButton(this.btnScan);
    }

    discoverArtifact() {
        const artifact = this.artifactDb[Math.floor(Math.random() * this.artifactDb.length)];
        // Check if already owned
        if (!this.artifacts.find(a => a.id === artifact.id)) {
            this.artifacts.push(artifact);
            this.speak(`Alert. ${artifact.name} recovered.`);
            this.addLog(`ARTIFACT_RECOVERED: ${artifact.name}`);
            this.updateArchiveUI();

            // Trigger 3D Visual Effect
            if (this.cosmos) this.cosmos.triggerDiscoveryAnim();

            // Visual feedback (Flash Modal briefly)
            const flash = document.createElement('div');
            flash.style.position = 'fixed';
            flash.style.top = '20%';
            flash.style.left = '50%';
            flash.style.transform = 'translate(-50%, -50%)';
            flash.style.fontSize = '2rem';
            flash.style.color = 'var(--accent-gold)';
            flash.style.textShadow = '0 0 20px var(--accent-gold)';
            flash.style.fontFamily = 'Orbitron';
            flash.style.zIndex = '3000';
            flash.innerHTML = `${artifact.icon} ${artifact.name}`;
            document.body.appendChild(flash);

            // Animate out
            setTimeout(() => {
                flash.style.transition = 'opacity 1s, transform 1s';
                flash.style.opacity = '0';
                flash.style.transform = 'translate(-50%, -100%)';
                setTimeout(() => document.body.removeChild(flash), 1000);
            }, 2000);
        } else {
            this.speak(`Scan complete. Nothing new discovered.`);
        }
    }

    toggleArchive(show) {
        this.playBlip(400);
        if (show) {
            this.archiveModal.classList.remove('hidden');
            this.updateArchiveUI();
        } else {
            this.archiveModal.classList.add('hidden');
        }
    }

    updateArchiveUI() {
        this.artifactGrid.innerHTML = '';
        if (this.artifacts.length === 0) {
            this.artifactGrid.innerHTML = '<div class="artifact-placeholder">NO_ARTIFACTS_LOGGED</div>';
            return;
        }

        this.artifacts.forEach(art => {
            const card = document.createElement('div');
            card.className = `artifact-card rarity-${art.rarity}`;
            card.innerHTML = `
                <div class="artifact-icon">${art.icon}</div>
                <div class="artifact-name">${art.name}</div>
                <div style="font-size: 0.6rem; color: #aaa; text-align: center;">${art.desc}</div>
            `;
            this.artifactGrid.appendChild(card);
        });
    }

    toggleDrive(type) {
        if (this.driveStatus === type) {
            this.driveStatus = 'none';
            this.addLog("DRIVE_DISARMED");
            this.speak("Drive systems disarmed.");
        } else {
            this.driveStatus = type;
            const driveName = type === 'warp' ? "WARP_DRIVE" : "INTERPLANETARY_DRIVE";
            this.addLog(`${driveName}_ARMED: SELECT_TARGET`);
            this.speak(`${driveName.replace(/_/g, ' ')} armed. Select destination.`);
            this.playBlip(600, 0.2);
        }
        this.updateDriveUI();
    }

    updateDriveUI() {
        this.btnWarp.classList.toggle('armed', this.driveStatus === 'warp');
        this.btnNav.classList.toggle('armed', this.driveStatus === 'nav');
    }

    handleWarp(targetStarPos, explicitCoords = null) {
        if (this.fuel < 20) {
            this.addLog("WARNING: INSUFFICIENT_FUEL_FOR_JUMP");
            this.speak("Warning. Fuel levels critical. Jump aborted.");
            this.playBlip(150, 0.5);
            return;
        }

        this.fuel -= 20;
        this.updateFuelDisplay();
        this.driveStatus = 'none';
        this.updateDriveUI();

        this.playBlip(200, 1);

        // Pass coordinates to cosmos.warp if explicit
        this.cosmos.warp(targetStarPos, explicitCoords);
        this.addWarpDistance();

        // Record visit (use system name generation logic similar to cosmos)
        if (!explicitCoords) {
            setTimeout(() => {
                const name = `SECTOR_${Math.floor(Math.random() * 9000 + 1000)}`;
                this.registerSystemVisit(name, this.cosmos.currentCoords);
            }, 3500); // Wait for warp to complete
        }
    }

    handleNav(planet) {
        this.driveStatus = 'none';
        this.updateDriveUI();
        this.cosmos.navigateToPlanet(planet);
    }

    startMission() {
        this.initAudio();
        this.speak("System online. Celestial Navigator active.");
        if (this.introScreen) {
            this.introScreen.classList.add('hidden');
        }
        this.playBlip(400, 0.5);
    }

    handleIntel() {
        this.playBlip(1200, 0.05); // Rapid blip
        const intel = ["NEBULA_CLOUD_APPROACHING", "RELIANT_STATION_OFFLINE", "VOID_SIGNAL_ENCRYPTED"];
        const randomIntel = intel[Math.floor(Math.random() * intel.length)];
        this.addLog(`INTEL_RECEIVED: ${randomIntel}`);
        this.speak(`Intel received. ${randomIntel.toLowerCase().replace(/_/g, ' ')}.`);
        this.animateButton(this.btnIntel);
    }

    animateButton(btn) {
        btn.style.transform = 'scale(0.95)';
        setTimeout(() => btn.style.transform = '', 100);
    }

    updateCoordinates() {
        // Initialize position
        this.position = { x: 500, y: 0, z: 0 };

        setInterval(() => {
            // Simulate drift or local movement
            const cx = document.getElementById('coord-x');
            const cy = document.getElementById('coord-y');
            const cz = document.getElementById('coord-z');

            if (cx) cx.textContent = `X: ${this.position.x.toFixed(2)}`;
            if (cy) cy.textContent = `Y: ${this.position.y.toFixed(2)}`;
            if (cz) cz.textContent = `Z: ${this.position.z.toFixed(2)} LY`; // Light years
        }, 500);
    }

    addWarpDistance() {
        // Add random distance on warp (20-100 LY)
        this.position.z += 20 + Math.random() * 80;
        this.position.x += (Math.random() - 0.5) * 10;
        this.position.y += (Math.random() - 0.5) * 10;
    }

    // --- Commerce System ---

    toggleTrade(show) {
        this.playBlip(400);
        if (show) {
            this.tradeModal.classList.remove('hidden');
            this.updateTradeUI();
        } else {
            this.tradeModal.classList.add('hidden');
        }
    }

    updateCreditDisplay() {
        if (this.creditElement) this.creditElement.textContent = this.credits;
    }

    updateTradeUI() {
        // Sell Grid
        this.sellGrid.innerHTML = '';
        if (this.artifacts.length === 0) {
            this.sellGrid.innerHTML = '<div class="artifact-placeholder">NO_ARTIFACTS</div>';
        } else {
            this.artifacts.forEach(art => {
                const card = document.createElement('div');
                card.className = 'sell-card';
                // Calculate value based on rarity
                let value = 100;
                if (art.rarity === 'rare') value = 300;
                if (art.rarity === 'epic') value = 1000;
                if (art.rarity === 'legendary') value = 5000;

                card.innerHTML = `
                    <div style="font-size:1.5rem">${art.icon}</div>
                    <div style="font-size:0.7rem">${art.name}</div>
                    <div class="price">+${value} CR</div>
                `;
                card.onclick = (e) => {
                    e.stopPropagation();
                    this.sellArtifact(art, value);
                };
                this.sellGrid.appendChild(card);
            });
        }
    }

    sellArtifact(artifact, value) {
        this.credits += value;
        this.artifacts = this.artifacts.filter(a => a !== artifact);
        this.updateCreditDisplay();
        this.updateTradeUI();
        this.updateArchiveUI(); // Sync archive
        this.playBlip(1200, 0.1); // Cha-ching (high pitch)
        this.addLog(`SOLD: ${artifact.name} (+${value} CR)`);
    }

    buyUpgrade(type, cost) {
        if (this.credits >= cost) {
            this.credits -= cost;
            this.updateCreditDisplay();
            this.playBlip(1000, 0.2); // Success

            if (type === 'fuel_efficiency') {
                this.maxFuel = 150; // Simple upgrade
                this.speak("Fuel systems upgraded.");
                this.addLog("UPGRADE_INSTALLED: FUEL_INJECTOR_V2");
            } else if (type === 'scanner_range') {
                this.scannerUpgrade = true;
                this.speak("Scanner array upgraded.");
                this.addLog("UPGRADE_INSTALLED: SCANNER_ARRAY_MK2");
            }
        } else {
            this.playBlip(200, 0.5); // Fail
            this.speak("Insufficient credits.");
            this.addLog("TRANSACTION_FAILED: INSUFFICIENT_FUNDS");
        }
    }
}
