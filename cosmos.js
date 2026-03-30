import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { TextureGenerator } from './utils/textureGenerator.js';

export class Cosmos {
    constructor(canvasId) {
        this.textureGen = new TextureGenerator();
        this.canvas = document.getElementById(canvasId);
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true
        });

        this.activeSystems = new Map(); // coordKey -> { group, star, pointLight }
        this.currentCoords = { x: 0, y: 0, z: 0 };
        this.seed = 0;

        this.init();
        this.setupPostProcessing();
        this.addStars();
        this.renderSystem({ x: 0, y: 0, z: 0 }); // Initial system at 0,0,0
        this.addLights();

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        // Increased threshold significantly to make clicking easier
        this.raycaster.params.Points.threshold = 5.0;

        window.addEventListener('resize', () => this.onWindowResize());
        window.addEventListener('click', (e) => this.onMouseClick(e));
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));

        this.animate();
    }

    init() {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.camera.position.z = 5;
    }

    onMouseMove(event) {
        this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);

        // Intersect planets and stars
        const intersectsStars = this.raycaster.intersectObject(this.stars);
        const intersectsPlanets = this.raycaster.intersectObjects(this.systemGroup.children, true)
            .filter(intersect => intersect.object.userData.type === 'planet');

        document.body.style.cursor = (intersectsStars.length > 0 || intersectsPlanets.length > 0) ? 'crosshair' : 'default';

        const ui = window.navigationUI;
        if (ui) {
            if (intersectsPlanets.length > 0) {
                const planet = intersectsPlanets[0].object;
                ui.showTargetLock(true, `LOCK: ${planet.userData.name}`);
            } else if (intersectsStars.length > 0) {
                ui.showTargetLock(true, "LOCK: JUMP TARGET");
            } else {
                ui.showTargetLock(false);
            }
        }
    }

    onMouseClick(event) {
        if (this.isWarping || this.isNavigating) return;

        const ui = window.navigationUI;
        if (!ui || ui.driveStatus === 'none') {
            // Optional: visual feedback if clicked without arming?
            return;
        }

        this.raycaster.setFromCamera(this.mouse, this.camera);

        // INTERPLANETARY NAVIGATION
        if (ui.driveStatus === 'nav') {
            const intersectsPlanets = this.raycaster.intersectObjects(this.systemGroup.children, true)
                .filter(intersect => intersect.object.userData.type === 'planet');

            if (intersectsPlanets.length > 0) {
                const planet = intersectsPlanets[0].object;
                ui.handleNav(planet);
            }
            return;
        }

        // WARP JUMP
        if (ui.driveStatus === 'warp') {
            const intersectsStars = this.raycaster.intersectObject(this.stars);
            if (intersectsStars.length > 0) {
                // Get the direct world position of the clicked point (the star)
                const targetPos = intersectsStars[0].point.clone();
                ui.handleWarp(targetPos);
            }
        }
    }

    findWarpTarget() {
        // Raycast from center of screen for vecot-based warping
        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        const intersects = this.raycaster.intersectObject(this.stars);
        if (intersects.length > 0) {
            return { position: intersects[0].point.clone() };
        }
        return null;
    }



    setupPostProcessing() {
        const renderScene = new RenderPass(this.scene, this.camera);

        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            1.5, // strength
            0.4, // radius
            0.85 // threshold
        );

        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(renderScene);
        this.composer.addPass(this.bloomPass);
    }

    triggerDiscoveryAnim() {
        if (!this.bloomPass) return;

        const originalStrength = this.bloomPass.strength;
        const duration = 1500;
        const startTime = Date.now();

        const pulse = () => {
            const now = Date.now();
            const elapsed = now - startTime;
            const t = elapsed / duration;

            if (t < 1) {
                const ease = Math.sin(t * Math.PI);
                this.bloomPass.strength = originalStrength + ease * 3.0;
                requestAnimationFrame(pulse);
            } else {
                this.bloomPass.strength = originalStrength;
            }
        };

        pulse();
    }

    addStars() {
        // Larger, more persistent starfield
        const starCount = 30000;
        const starPositions = new Float32Array(starCount * 3);
        const starColors = new Float32Array(starCount * 3);

        const colorOptions = [
            new THREE.Color(0xffffff),
            new THREE.Color(0x00f3ff),
            new THREE.Color(0x9d00ff),
            new THREE.Color(0xfff300)
        ];

        for (let i = 0; i < starCount; i++) {
            const i3 = i * 3;
            // Generate stars in a large radius around the origin
            const r = 500 + Math.random() * 4500;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            starPositions[i3] = r * Math.sin(phi) * Math.cos(theta);
            starPositions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            starPositions[i3 + 2] = r * Math.cos(phi);

            const color = colorOptions[Math.floor(Math.random() * colorOptions.length)];
            starColors[i3] = color.r;
            starColors[i3 + 1] = color.g;
            starColors[i3 + 2] = color.b;
        }

        const starGeometry = new THREE.BufferGeometry();
        starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
        starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

        const starMaterial = new THREE.ShaderMaterial({
            uniforms: {
                pixelRatio: { value: this.renderer.getPixelRatio() }
            },
            vertexShader: `
                uniform float pixelRatio;
                attribute vec3 color;
                varying vec3 vColor;
                
                void main() {
                    vColor = color;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    // No twinkling - stars are static in space
                    gl_PointSize = (4.0 * pixelRatio) * (150.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                void main() {
                    vec2 coord = gl_PointCoord - vec2(0.5);
                    if(length(coord) > 0.5) discard;
                    gl_FragColor = vec4(vColor, 1.0);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.stars = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(this.stars);
    }



    // Seeded Random
    random() {
        let t = this.seed += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }

    setSeedFromCoords(coords) {
        const str = `${coords.x},${coords.y},${coords.z}`;
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = ((hash << 5) - hash) + str.charCodeAt(i);
            hash |= 0;
        }
        this.seed = hash;
    }

    renderSystem(coords) {
        const coordKey = `${coords.x.toFixed(0)},${coords.y.toFixed(0)},${coords.z.toFixed(0)}`;

        if (this.activeSystems.has(coordKey)) {
            const sys = this.activeSystems.get(coordKey);
            this.systemGroup = sys.group;
            this.currentStar = sys.star;
            return;
        }

        // Generate or fetch from cache
        this.generateSystem(coords);
    }

    cleanupSystems() {
        const threshold = 3000;
        for (const [key, sys] of this.activeSystems.entries()) {
            const distance = sys.group.position.distanceTo(this.camera.position);
            if (distance > threshold) {
                this.scene.remove(sys.group);
                if (sys.pointLight) this.scene.remove(sys.pointLight);
                this.activeSystems.delete(key);
            }
        }
    }

    generateSystem(coords) {
        const coordKey = `${coords.x.toFixed(0)},${coords.y.toFixed(0)},${coords.z.toFixed(0)}`;
        this.setSeedFromCoords(coords);
        this.textureGen.setSeed(this.seed);

        this.systemGroup = new THREE.Group();
        this.scene.add(this.systemGroup);

        // 1. Central Star (The Sun)
        const starGeo = new THREE.SphereGeometry(2, 64, 64);
        // Use a unique, seeded texture for the star
        const starTexture = this.textureGen.createNoiseTexture(512, 512, 'star', '#ffddaa');
        const starMat = new THREE.MeshBasicMaterial({
            map: starTexture,
            color: 0xffffff,
        });
        const star = new THREE.Mesh(starGeo, starMat);
        star.userData = { type: 'star' };
        this.systemGroup.add(star);
        this.currentStar = star;

        // Add point light (managed by Cosmos, not in group to avoid double transforms if any)
        if (this.sunLight) this.scene.remove(this.sunLight);
        this.sunLight = new THREE.PointLight(0xffffff, 2, 100);
        this.sunLight.position.copy(this.systemGroup.position);
        this.scene.add(this.sunLight);

        // 2. Planets
        const planetCount = Math.floor(this.random() * 4) + 3; // 3-6 planets
        this.planets = [];

        for (let i = 0; i < planetCount; i++) {
            const distance = 8 + (i * 5) + (this.random() * 3);
            const size = 0.4 + this.random() * 1.0;

            const isGasGiant = size > 0.8;
            const type = isGasGiant ? 'gas' : 'rocky';

            // Seeded color as hex
            const r = Math.floor(this.random() * 255).toString(16).padStart(2, '0');
            const g = Math.floor(this.random() * 255).toString(16).padStart(2, '0');
            const b = Math.floor(this.random() * 255).toString(16).padStart(2, '0');
            const baseColor = `#${r}${g}${b}`;

            const planetGeo = new THREE.SphereGeometry(size, 32, 32);
            const planetTexture = this.textureGen.createNoiseTexture(256, 256, type, baseColor);

            const planetMat = new THREE.MeshStandardMaterial({
                map: planetTexture,
                roughness: isGasGiant ? 0.4 : 0.8,
                metalness: 0.1
            });
            const planet = new THREE.Mesh(planetGeo, planetMat);
            planet.userData = {
                type: 'planet',
                name: `Planet ${String.fromCharCode(65 + i)}`,
                distance: distance
            };

            const orbitGroup = new THREE.Group();
            orbitGroup.rotation.y = this.random() * Math.PI * 2;
            orbitGroup.userData = { speed: (0.003 / (i + 1)) + (this.random() * 0.001) };

            planet.position.x = distance;
            orbitGroup.add(planet);
            this.systemGroup.add(orbitGroup);
            this.planets.push(orbitGroup);

            if (!isGasGiant && this.random() > 0.6) {
                const moonGeo = new THREE.SphereGeometry(size * 0.25, 16, 16);
                // Seeded moon color
                const mr = Math.floor(this.random() * 100 + 100);
                const mg = Math.floor(this.random() * 100 + 100);
                const mb = Math.floor(this.random() * 100 + 100);
                const moonColor = `rgb(${mr},${mg},${mb})`;
                const moonMat = new THREE.MeshStandardMaterial({ color: moonColor, roughness: 0.9 });
                const moon = new THREE.Mesh(moonGeo, moonMat);
                moon.position.x = size + 0.6;
                planet.add(moon);
            }
        }

        this.activeSystems.set(coordKey, {
            group: this.systemGroup,
            star: this.currentStar,
            pointLight: this.sunLight
        });
    }


    addLights() {
        // No heavy lighting needed for emissive/basic materials + bloom
        const ambientLight = new THREE.AmbientLight(0xffffff, 1);
        this.scene.add(ambientLight);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        // Update orbiting following planet
        if (this.followingPlanet && this.controls && !this.isWarping && !this.isNavigating) {
            const worldPos = new THREE.Vector3();
            this.followingPlanet.getWorldPosition(worldPos);
            this.controls.target.copy(worldPos);
        }

        this.cleanupSystems();

        // Render through composer
        this.composer.render();
    }

    warp(targetStarPos, explicitCoords = null) {
        if (this.isWarping) return;
        this.isWarping = true;
        this.followingPlanet = null;

        const ui = window.navigationUI;
        if (ui) {
            ui.addLog(explicitCoords ? "WARP_DRIVE_ARMED: RECALLING_COORDINATES" : "WARP_DRIVE_ARMED: ALIGNING_STAR_VECTOR");
            ui.speak(explicitCoords ? "Recalling coordinates. Engaging warp core." : "Aligning warp vector to destination star.");
        }

        const startPos = this.camera.position.clone();
        const startTarget = this.controls ? this.controls.target.clone() : new THREE.Vector3();

        let jumpDirection;
        if (explicitCoords) {
            jumpDirection = new THREE.Vector3();
            this.camera.getWorldDirection(jumpDirection);
            this.currentCoords = { ...explicitCoords };
        } else {
            jumpDirection = targetStarPos.clone().sub(this.camera.position).normalize();
            // Large scale coordinate shift for system variety
            this.currentCoords.x = Math.round(this.currentCoords.x + jumpDirection.x * 5000);
            this.currentCoords.y = Math.round(this.currentCoords.y + jumpDirection.y * 5000);
            this.currentCoords.z = Math.round(this.currentCoords.z + jumpDirection.z * 5000);
        }

        const durationRotate = explicitCoords ? 0 : 1000;
        const durationMove = 3000;
        const startTime = Date.now();

        const animateWarp = () => {
            const now = Date.now();
            const elapsed = now - startTime;

            // Phase 1: Rotation
            if (!explicitCoords && elapsed < durationRotate) {
                const t = elapsed / durationRotate;
                const ease = 0.5 - Math.cos(t * Math.PI) / 2;
                if (this.controls) {
                    this.controls.target.lerpVectors(startTarget, targetStarPos, ease);
                } else {
                    this.camera.lookAt(targetStarPos);
                }
                requestAnimationFrame(animateWarp);
                return;
            }

            // Phase 2: Smooth Motion
            const tMove = (elapsed - durationRotate) / durationMove;
            const ease = 0.5 - Math.cos(Math.min(1, tMove) * Math.PI) / 2;

            // Pre-generation happens exactly once at 30% of move phase
            if (tMove > 0.3 && !this.preGenerated) {
                this.preGenerated = true;
                const destinationPos = startPos.clone().addScaledVector(jumpDirection, 1000);
                this.renderSystem(this.currentCoords);
                this.systemGroup.position.copy(destinationPos).addScaledVector(jumpDirection, 15);
                if (this.sunLight) this.sunLight.position.copy(this.systemGroup.position);
            }

            // Direct LERP for camera position
            const finalArrivalPos = startPos.clone().addScaledVector(jumpDirection, 1000);
            this.camera.position.lerpVectors(startPos, finalArrivalPos, ease);

            // Keep orientation locked on travel vector
            if (this.controls) {
                this.controls.target.copy(this.camera.position).add(jumpDirection);
                this.controls.update();
            } else {
                this.camera.lookAt(this.camera.position.clone().add(jumpDirection));
            }

            // Subtle shake
            if (tMove > 0.2 && tMove < 0.8) {
                this.camera.position.x += (Math.random() - 0.5) * 0.05;
                this.camera.position.y += (Math.random() - 0.5) * 0.05;
            }

            if (tMove < 1) {
                requestAnimationFrame(animateWarp);
            } else {
                this.finalizeJump();
            }
        };

        animateWarp();
    }

    finalizeJump() {
        const ui = window.navigationUI;
        const jumpDirection = new THREE.Vector3();
        this.camera.getWorldDirection(jumpDirection);

        // Final sync of controls target to the star
        const finalSystemPos = this.systemGroup.position.clone();
        if (this.controls) {
            this.controls.target.copy(finalSystemPos);
            this.controls.update();
        }

        this.isWarping = false;
        this.preGenerated = false;
        if (ui) {
            ui.addLog("JUMP_SUCCESSFUL: SYSTEM_ACQUIRED");
            ui.speak("Warp jump successful. Maintaining orbit.");
        }
    }

    navigateToPlanet(planet) {
        if (this.isNavigating) return;
        this.isNavigating = true;

        const ui = window.navigationUI;
        if (ui) {
            ui.addLog(`SETTING_COURSE: ${planet.userData.name.toUpperCase()}`);
            ui.speak(`Setting course for ${planet.userData.name}.`);
        }

        const startPos = this.camera.position.clone();
        const startTarget = this.controls ? this.controls.target.clone() : new THREE.Vector3();

        const worldPos = new THREE.Vector3();
        planet.getWorldPosition(worldPos);

        const durationRotate = 1000; // 1 second turn
        const durationMove = 2000;   // 2 second fly
        const startTime = Date.now();

        const animateNav = () => {
            const now = Date.now();
            const elapsed = now - startTime;

            // Phase 1: Rotation
            if (elapsed < durationRotate) {
                const t = elapsed / durationRotate;
                const ease = 0.5 - Math.cos(t * Math.PI) / 2;

                planet.getWorldPosition(worldPos);

                if (this.controls) {
                    this.controls.target.lerpVectors(startTarget, worldPos, ease);
                } else {
                    this.camera.lookAt(worldPos);
                }
                requestAnimationFrame(animateNav);
                return;
            }

            // Phase 2: Movement
            const tMove = (elapsed - durationRotate) / durationMove;

            planet.getWorldPosition(worldPos);
            const targetPos = worldPos.clone().add(new THREE.Vector3(2, 1, 5));

            if (tMove >= 1) {
                this.camera.position.copy(targetPos);
                if (this.controls) this.controls.target.copy(worldPos);
                this.followingPlanet = planet;
                this.isNavigating = false;
                if (ui) ui.addLog("ORBIT_STABILIZED");
                return;
            }

            const ease = 0.5 - Math.cos(tMove * Math.PI) / 2;

            this.camera.position.lerpVectors(startPos, targetPos, ease);
            if (this.controls) {
                this.controls.target.copy(worldPos);
            } else {
                this.camera.lookAt(worldPos);
            }

            requestAnimationFrame(animateNav);
        };

        animateNav();
    }
}


