// Three.js 3D Network Visualization for Hero Section
// Code0.space - DevOps Infrastructure Visualization

class NetworkVisualization {
    constructor(container) {
        this.container = container;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.nodes = [];
        this.lines = [];
        this.mouse = { x: 0, y: 0 };
        this.targetRotation = { x: 0, y: 0 };
        this.clock = null;

        this.init();
    }

    init() {
        // Scene
        this.scene = new THREE.Scene();

        // Camera
        this.camera = new THREE.PerspectiveCamera(
            60,
            this.container.clientWidth / this.container.clientHeight,
            0.1,
            1000
        );
        this.camera.position.z = 8;

        // Renderer
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        // Clock for animations
        this.clock = new THREE.Clock();

        // Create network
        this.createNodes();
        this.createConnections();

        // Events
        this.addEventListeners();

        // Start animation
        this.animate();
    }

    createNodes() {
        const nodeCount = window.innerWidth < 768 ? 30 : 60;
        const geometry = new THREE.SphereGeometry(0.08, 16, 16);

        for (let i = 0; i < nodeCount; i++) {
            // Create gradient material for each node
            const hue = Math.random() * 0.1 + 0.55; // Blue-cyan range
            const material = new THREE.MeshBasicMaterial({
                color: new THREE.Color().setHSL(hue, 0.8, 0.6),
                transparent: true,
                opacity: 0.8
            });

            const node = new THREE.Mesh(geometry, material);

            // Random position in a sphere
            const radius = 5;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            node.position.x = radius * Math.sin(phi) * Math.cos(theta);
            node.position.y = radius * Math.sin(phi) * Math.sin(theta);
            node.position.z = radius * Math.cos(phi);

            // Store original position and animation properties
            node.userData = {
                originalPos: node.position.clone(),
                speed: 0.2 + Math.random() * 0.3,
                offset: Math.random() * Math.PI * 2,
                pulseSpeed: 1 + Math.random() * 2
            };

            this.nodes.push(node);
            this.scene.add(node);

            // Add glow effect (larger transparent sphere)
            const glowGeometry = new THREE.SphereGeometry(0.15, 8, 8);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: new THREE.Color().setHSL(hue, 0.9, 0.5),
                transparent: true,
                opacity: 0.2
            });
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            node.add(glow);
        }
    }

    createConnections() {
        const lineMaterial = new THREE.LineBasicMaterial({
            color: 0x00d4ff,
            transparent: true,
            opacity: 0.15
        });

        // Create line group
        this.lineGroup = new THREE.Group();
        this.scene.add(this.lineGroup);
    }

    updateConnections() {
        // Clear existing lines
        while (this.lineGroup.children.length > 0) {
            this.lineGroup.remove(this.lineGroup.children[0]);
        }

        const maxDistance = 2.5;
        const lineMaterial = new THREE.LineBasicMaterial({
            color: 0x00d4ff,
            transparent: true,
            opacity: 0.2
        });

        // Connect nearby nodes
        for (let i = 0; i < this.nodes.length; i++) {
            for (let j = i + 1; j < this.nodes.length; j++) {
                const dist = this.nodes[i].position.distanceTo(this.nodes[j].position);

                if (dist < maxDistance) {
                    const geometry = new THREE.BufferGeometry().setFromPoints([
                        this.nodes[i].position,
                        this.nodes[j].position
                    ]);

                    // Opacity based on distance
                    const opacity = (1 - dist / maxDistance) * 0.3;
                    const material = new THREE.LineBasicMaterial({
                        color: 0x00d4ff,
                        transparent: true,
                        opacity: opacity
                    });

                    const line = new THREE.Line(geometry, material);
                    this.lineGroup.add(line);
                }
            }
        }
    }

    addEventListeners() {
        // Mouse move for parallax
        document.addEventListener('mousemove', (e) => {
            this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
            this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        });

        // Resize
        window.addEventListener('resize', () => {
            this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        });
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const time = this.clock.getElapsedTime();

        // Animate nodes
        this.nodes.forEach((node, i) => {
            const { originalPos, speed, offset, pulseSpeed } = node.userData;

            // Floating animation
            node.position.x = originalPos.x + Math.sin(time * speed + offset) * 0.3;
            node.position.y = originalPos.y + Math.cos(time * speed + offset) * 0.3;
            node.position.z = originalPos.z + Math.sin(time * speed * 0.5 + offset) * 0.2;

            // Pulse effect
            const scale = 1 + Math.sin(time * pulseSpeed + offset) * 0.2;
            node.scale.setScalar(scale);
        });

        // Update connections every few frames for performance
        if (Math.floor(time * 10) % 3 === 0) {
            this.updateConnections();
        }

        // Camera rotation with mouse parallax
        this.targetRotation.x = this.mouse.y * 0.3;
        this.targetRotation.y = this.mouse.x * 0.3;

        this.scene.rotation.x += (this.targetRotation.x - this.scene.rotation.x) * 0.05;
        this.scene.rotation.y += (this.targetRotation.y - this.scene.rotation.y) * 0.05;

        // Auto rotation
        this.scene.rotation.y += 0.001;

        this.renderer.render(this.scene, this.camera);
    }

    destroy() {
        this.renderer.dispose();
        this.container.removeChild(this.renderer.domElement);
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const heroCanvas = document.getElementById('hero-canvas');
    if (heroCanvas) {
        new NetworkVisualization(heroCanvas);
    }
});
