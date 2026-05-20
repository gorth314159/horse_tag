// Derby Kart - Track Definitions and Interpolation
// Utilizes Catmull-Rom Splines to interpolate a smooth track path from a small set of waypoints.

// Catmull-Rom Spline interpolation helper
function interpolateCatmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;

    return {
        x: 0.5 * (
            (2 * p1.x) +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
        ),
        y: 0.5 * (
            (2 * p1.y) +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3 // Wait, this should be p0.y, p1.y, p2.y, p3.y!
        )
    };
}

// Corrected function for y coordinates
function interpolateCatmullRomY(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
        (2 * p1.y) +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    );
}

function getSplinePoint(points, index, t) {
    const len = points.length;
    const p0 = points[(index - 1 + len) % len];
    const p1 = points[index % len];
    const p2 = points[(index + 1) % len];
    const p3 = points[(index + 2) % len];

    const x = 0.5 * (
        (2 * p1.x) +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2_calc(t) +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3_calc(t)
    );
    const y = 0.5 * (
        (2 * p1.y) +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2_calc(t) +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3_calc(t)
    );
    return { x, y };
}

function t2_calc(t) { return t * t; }
function t3_calc(t) { return t * t * t; }

// Build fine-grained path from waypoints
export function generateFinePath(waypoints, samplesPerSegment = 20) {
    const finePath = [];
    const len = waypoints.length;
    
    for (let i = 0; i < len; i++) {
        for (let j = 0; j < samplesPerSegment; j++) {
            const t = j / samplesPerSegment;
            const p0 = waypoints[(i - 1 + len) % len];
            const p1 = waypoints[i % len];
            const p2 = waypoints[(i + 1) % len];
            const p3 = waypoints[(i + 2) % len];
            
            const x = 0.5 * (
                (2 * p1.x) +
                (-p0.x + p2.x) * t +
                (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * (t * t) +
                (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * (t * t * t)
            );
            const y = 0.5 * (
                (2 * p1.y) +
                (-p0.y + p2.y) * t +
                (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * (t * t) +
                (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * (t * t * t)
            );
            
            finePath.push({ x, y });
        }
    }
    return finePath;
}

export const Tracks = [
    {
        id: "emerald_valley",
        name: "Emerald Valley",
        difficulty: "Easy",
        laps: 3,
        roadWidth: 160,
        theme: {
            bg: "#1b4d22",      // Grass green
            road: "#3a5f43",    // Muted dirt road
            border: "#ffffff",  // White outer strip
            borderInner: "#223828", // Dark divider
            accents: "#a2c11c",  // Light green highlights
            sky: "#87ceeb"
        },
        // Coarse track layout
        waypoints: [
            { x: 300, y: 400 },
            { x: 500, y: 250 },
            { x: 1000, y: 200 },
            { x: 1500, y: 250 },
            { x: 1800, y: 500 },
            { x: 1600, y: 900 },
            { x: 1200, y: 800 },
            { x: 900, y: 1000 },
            { x: 400, y: 800 }
        ],
        // Speed boost pads, obstacles, hurdles, items
        decorations: [
            // Trees and rocks off road
            { x: 400, y: 300, type: "tree", size: 40 },
            { x: 900, y: 150, type: "tree", size: 45 },
            { x: 1100, y: 150, type: "rock", size: 30 },
            { x: 1600, y: 350, type: "tree", size: 40 },
            { x: 1900, y: 600, type: "tree", size: 45 },
            { x: 1400, y: 850, type: "tree", size: 40 },
            { x: 1050, y: 900, type: "rock", size: 25 },
            { x: 650, y: 900, type: "tree", size: 42 },
            { x: 250, y: 600, type: "tree", size: 40 }
        ],
        interactiveElements: [
            // Items
            { x: 750, y: 220, type: "item_box" },
            { x: 1650, y: 700, type: "item_box" },
            { x: 1050, y: 900, type: "item_box" },
            
            // Hurdles (jumpable obstacles)
            { x: 1200, y: 215, type: "hurdle", width: 60, height: 15 },
            { x: 1720, y: 650, type: "hurdle", width: 60, height: 15 },
            { x: 700, y: 910, type: "hurdle", width: 60, height: 15 },
            
            // Mud patches (slows down unless jumping)
            { x: 500, y: 820, type: "mud", radius: 50 }
        ]
    },
    {
        id: "neon_speedway",
        name: "Neon Speedway",
        difficulty: "Medium",
        laps: 3,
        roadWidth: 150,
        theme: {
            bg: "#0c0817",      // Deep space black-purple
            road: "#16112a",    // Dark slate
            border: "#ff007f",  // Glowing Pink
            borderInner: "#00f0ff", // Neon Cyan
            accents: "#ffff00",  // Neon Yellow
            sky: "#120a21"
        },
        waypoints: [
            { x: 300, y: 500 },
            { x: 600, y: 300 },
            { x: 1100, y: 300 },
            { x: 1400, y: 150 },
            { x: 1700, y: 350 },
            { x: 1800, y: 700 },
            { x: 1400, y: 800 },
            { x: 1100, y: 600 },
            { x: 800, y: 850 },
            { x: 400, y: 800 }
        ],
        decorations: [
            { x: 450, y: 400, type: "neon_pillar", size: 15 },
            { x: 850, y: 200, type: "neon_pillar", size: 15 },
            { x: 1250, y: 200, type: "neon_pillar", size: 15 },
            { x: 1550, y: 250, type: "neon_pillar", size: 15 },
            { x: 1900, y: 500, type: "neon_pillar", size: 15 },
            { x: 1250, y: 700, type: "neon_pillar", size: 15 },
            { x: 950, y: 720, type: "neon_pillar", size: 15 },
            { x: 600, y: 800, type: "neon_pillar", size: 15 }
        ],
        interactiveElements: [
            // Item boxes
            { x: 850, y: 300, type: "item_box" },
            { x: 1750, y: 530, type: "item_box" },
            { x: 950, y: 725, type: "item_box" },
            
            // Speed Boost pads (red arrow triggers boost)
            { x: 500, y: 390, type: "boost_pad", width: 45, height: 30, angle: -0.5 },
            { x: 1200, y: 240, type: "boost_pad", width: 45, height: 30, angle: -0.2 },
            { x: 1550, y: 770, type: "boost_pad", width: 45, height: 30, angle: 2.8 },
            { x: 600, y: 840, type: "boost_pad", width: 45, height: 30, angle: 2.9 },
            
            // Neon Hurdles
            { x: 1530, y: 210, type: "neon_hurdle", width: 60, height: 15 },
            { x: 1220, y: 680, type: "neon_hurdle", width: 60, height: 15 }
        ]
    },
    {
        id: "volcano_ridge",
        name: "Volcano Ridge",
        difficulty: "Hard",
        laps: 3,
        roadWidth: 130, // narrower!
        theme: {
            bg: "#140702",      // Dark magma dust
            road: "#22130e",    // Obsidian rock
            border: "#ff4500",  // Lava orange-red
            borderInner: "#8b0000", // Dark crimson
            accents: "#ffd700",  // Fire yellow
            sky: "#3a0c02"
        },
        waypoints: [
            { x: 200, y: 400 },
            { x: 500, y: 200 },
            { x: 900, y: 200 },
            { x: 1100, y: 400 },
            { x: 800, y: 550 },
            { x: 1200, y: 700 },
            { x: 1500, y: 500 },
            { x: 1800, y: 600 },
            { x: 1700, y: 900 },
            { x: 1100, y: 950 },
            { x: 600, y: 900 },
            { x: 300, y: 700 }
        ],
        decorations: [
            { x: 350, y: 300, type: "lava_crystal", size: 25 },
            { x: 700, y: 120, type: "lava_crystal", size: 30 },
            { x: 950, y: 450, type: "geyser", size: 40 },
            { x: 1400, y: 600, type: "lava_crystal", size: 25 },
            { x: 1900, y: 750, type: "lava_crystal", size: 35 },
            { x: 1400, y: 880, type: "geyser", size: 40 },
            { x: 850, y: 800, type: "lava_crystal", size: 25 },
            { x: 450, y: 800, type: "lava_crystal", size: 25 }
        ],
        interactiveElements: [
            // Item boxes
            { x: 700, y: 200, type: "item_box" },
            { x: 1000, y: 480, type: "item_box" },
            { x: 1650, y: 750, type: "item_box" },
            { x: 850, y: 880, type: "item_box" },

            // Lava pools (hurts speed, creates fiery effects)
            { x: 1000, y: 200, type: "lava_pool", radius: 45 },
            { x: 1650, y: 540, type: "lava_pool", radius: 55 },
            { x: 500, y: 900, type: "lava_pool", radius: 50 },
            
            // Boost pads
            { x: 1020, y: 420, type: "boost_pad", width: 45, height: 30, angle: 2.3 },
            { x: 1400, y: 935, type: "boost_pad", width: 45, height: 30, angle: 3.1 },
            
            // Hard lava walls / hurdles
            { x: 700, y: 500, type: "lava_hurdle", width: 55, height: 18 }
        ]
    }
];

// Helper to pre-compute fine paths and starting grid positions for all tracks
Tracks.forEach(track => {
    track.finePath = generateFinePath(track.waypoints, 30);
    
    // Find initial angle by looking from waypoint 0 to waypoint 1
    const p0 = track.waypoints[0];
    const p1 = track.waypoints[1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const angle = Math.atan2(dy, dx);
    
    // Set up 4 starting grid slots (2 rows of 2 horses) slightly behind the starting line (waypoint 0)
    // We displace back along the starting direction
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const perpX = -dirY; // Perpendicular vector for side shifting
    const perpY = dirX;
    
    track.startingGrid = [
        // Row 1 (Player and AI 1)
        { x: p0.x - dirX * 50 + perpX * 30, y: p0.y - dirY * 50 + perpY * 30, angle: angle },
        { x: p0.x - dirX * 50 - perpX * 30, y: p0.y - dirY * 50 - perpY * 30, angle: angle },
        // Row 2 (AI 2 and AI 3)
        { x: p0.x - dirX * 120 + perpX * 30, y: p0.y - dirY * 120 + perpY * 30, angle: angle },
        { x: p0.x - dirX * 120 - perpX * 30, y: p0.y - dirY * 120 - perpY * 30, angle: angle }
    ];
});
