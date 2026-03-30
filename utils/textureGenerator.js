import * as THREE from 'three';

export class TextureGenerator {
    constructor() {
        this.seed = 12345;
    }

    // Mulberry32 PRNG
    random() {
        let t = this.seed += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }

    setSeed(seed) {
        this.seed = seed;
    }

    createNoiseTexture(width = 512, height = 512, type = 'rocky', baseColorHex = '#888888') {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        // Fill base
        ctx.fillStyle = baseColorHex;
        ctx.fillRect(0, 0, width, height);

        if (type === 'gas') {
            this.generateGasGiant(canvas, ctx, width, height, baseColorHex);
        } else if (type === 'rocky') {
            this.generateRocky(canvas, ctx, width, height);
        } else if (type === 'star') {
            this.generateStar(canvas, ctx, width, height, baseColorHex);
        }

        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    generateGasGiant(canvas, ctx, w, h, baseColor) {
        // Horizontal bands
        const bands = 15 + this.random() * 15;
        const baseRGB = this.hexToRgb(baseColor);

        for (let i = 0; i < bands; i++) {
            const y = (i / bands) * h;
            const bandHeight = (h / bands) * (0.6 + this.random() * 0.8);

            // Layered color variance
            const variance = (this.random() - 0.5) * 80;
            const r = Math.min(255, Math.max(0, baseRGB.r + variance));
            const g = Math.min(255, Math.max(0, baseRGB.g + variance - 20)); // Shift green for character
            const b = Math.min(255, Math.max(0, baseRGB.b + variance + 10)); // Shift blue

            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            ctx.fillRect(0, y, w, bandHeight);

            // Layered noise overlay
            ctx.globalAlpha = 0.05 + this.random() * 0.1;
            ctx.fillStyle = this.random() > 0.5 ? '#fff' : '#000';
            for (let j = 0; j < 5; j++) {
                const nx = this.random() * w;
                const ny = y + this.random() * bandHeight;
                const nw = this.random() * (w / 2);
                ctx.fillRect(nx, ny, nw, 2);
            }
            ctx.globalAlpha = 1.0;
        }

        // Add a "Great Spot" or swirl
        if (this.random() > 0.5) {
            const sx = this.random() * w;
            const sy = this.random() * h;
            const sr = 20 + this.random() * 40;
            const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
            grad.addColorStop(0, 'rgba(255,255,255,0.3)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(sx, sy, sr * 1.5, sr, this.random() * Math.PI, 0, Math.PI * 2);
            ctx.fill();
        }

        // Moderate blur
        ctx.filter = 'blur(6px)';
        ctx.drawImage(canvas, 0, 0);
        ctx.filter = 'none';
    }

    generateRocky(canvas, ctx, w, h) {
        // Broad color splotches first
        for (let i = 0; i < 10; i++) {
            const x = this.random() * w;
            const y = this.random() * h;
            const r = 50 + this.random() * 100;
            const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, `rgba(0,0,0, ${0.1 + this.random() * 0.2})`);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
        }

        // Craters / Smaller Noise
        for (let i = 0; i < 400; i++) {
            const x = this.random() * w;
            const y = this.random() * h;
            const r = this.random() * 15 + 2;

            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0,0,0, ${0.1 + this.random() * 0.3})`;
            ctx.fill();

            // Rim highlights
            if (this.random() > 0.7) {
                ctx.beginPath();
                ctx.arc(x + 1, y + 1, r, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(255,255,255, ${this.random() * 0.1})`;
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }

        // Surface speckles
        for (let i = 0; i < 1000; i++) {
            ctx.fillStyle = this.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(this.random() * w, this.random() * h, 1, 1);
        }
    }

    generateStar(canvas, ctx, w, h, baseColor) {
        // Plasma base
        const baseRGB = this.hexToRgb(baseColor);
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, w, h);

        // Layers of varied brightness
        for (let i = 0; i < 8; i++) {
            const x = this.random() * w;
            const y = this.random() * h;
            const r = 100 + this.random() * 200;
            const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
            const brightness = 0.1 + this.random() * 0.3;
            grad.addColorStop(0, `rgba(255, 255, 255, ${brightness})`);
            grad.addColorStop(1, `rgba(255, 255, 255, 0)`);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
        }

        // Convection cells / spots
        for (let i = 0; i < 40; i++) {
            const x = this.random() * w;
            const y = this.random() * h;
            const r = this.random() * 15 + 5;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(0,0,0, ${0.1 + this.random() * 0.3})`;
            ctx.fill();
        }

        // Add some high-intensity "flares"
        ctx.filter = 'blur(10px)';
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.fillRect(this.random() * w, this.random() * h, this.random() * 100, 2);
        }
        ctx.filter = 'none';
    }


    hexToRgb(hex) {
        // Expand shorthand form (e.g. "03F") to full form (e.g. "0033FF")
        var shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        hex = hex.replace(shorthandRegex, function (m, r, g, b) {
            return r + r + g + g + b + b;
        });

        var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }
}
