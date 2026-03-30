import { Cosmos } from './cosmos.js';
import { NavigationUI } from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
    console.log("CELESTIAL_NAVIGATOR::INITIALIZED");

    const cosmos = new Cosmos('cosmos-canvas');

    // Enable OrbitControls for exploration
    import('three/addons/controls/OrbitControls.js').then(({ OrbitControls }) => {
        const controls = new OrbitControls(cosmos.camera, cosmos.renderer.domElement);
        cosmos.controls = controls;
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.minDistance = 2;
        controls.maxDistance = 50;

        // Hook into animation loop
        const originalAnimate = cosmos.animate.bind(cosmos);
        cosmos.animate = () => {
            controls.update();
            originalAnimate();
        };
    });

    const ui = new NavigationUI(cosmos);

    // Expose for global access
    window.cosmos = cosmos;
    window.navigationUI = ui;
});
