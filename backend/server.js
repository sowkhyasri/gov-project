/**
 * Government Scheme Recommendation System - Express Backend
 */

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = 'govscheme_secret_2024_key';

// Middleware
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// In-memory user store (replace with DB in production)
const users = {};
const userProfiles = {};

// Load schemes dataset
const schemesDataPath = path.join(__dirname, 'schemes_dataset.json');
let schemesData = [];
try {
    schemesData = JSON.parse(fs.readFileSync(schemesDataPath, 'utf-8'));
    console.log(`✅ Loaded ${schemesData.length} schemes from dataset`);
} catch (err) {
    console.error('❌ Failed to load schemes dataset:', err.message);
}

// ============ AUTH MIDDLEWARE ============
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'Access token required' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(403).json({ success: false, message: 'Invalid or expired token' });
    }
};

// ============ AUTH ROUTES ============

// POST /api/auth/signup
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { fullName, email, password, phone, state } = req.body;

        if (!fullName || !email || !password) {
            return res.status(400).json({ success: false, message: 'Full name, email and password are required' });
        }

        if (users[email]) {
            return res.status(409).json({ success: false, message: 'User already exists with this email' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const userId = uuidv4();

        users[email] = {
            id: userId,
            fullName,
            email,
            password: hashedPassword,
            phone: phone || '',
            state: state || '',
            createdAt: new Date().toISOString()
        };

        const token = jwt.sign({ id: userId, email, fullName }, JWT_SECRET, { expiresIn: '7d' });

        res.json({
            success: true,
            message: 'Registration successful',
            token,
            user: { id: userId, fullName, email, phone, state }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error during registration' });
    }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required' });
        }

        const user = users[email];
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const passwordMatch = await bcrypt.compare(password, user.password);
        if (!passwordMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, fullName: user.fullName },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: { id: user.id, fullName: user.fullName, email: user.email, phone: user.phone, state: user.state }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
});

// ============ USER PROFILE ROUTES ============

// POST /api/profile/save - Save user details for ML processing
app.post('/api/profile/save', authenticateToken, (req, res) => {
    try {
        const { age, gender, education, income, occupation, category, location, state, district, maritalStatus, disability } = req.body;

        userProfiles[req.user.id] = {
            userId: req.user.id,
            age: parseInt(age),
            gender,
            education,
            income: parseFloat(income),
            occupation,
            category,
            location,
            state: state || '',
            district: district || '',
            maritalStatus: maritalStatus || 'Single',
            disability: disability || 'None',
            updatedAt: new Date().toISOString()
        };

        res.json({ success: true, message: 'Profile saved successfully', profile: userProfiles[req.user.id] });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error saving profile' });
    }
});

// GET /api/profile - Get saved profile
app.get('/api/profile', authenticateToken, (req, res) => {
    const profile = userProfiles[req.user.id];
    if (!profile) {
        return res.json({ success: true, profile: null });
    }
    res.json({ success: true, profile });
});

// ============ SCHEME RECOMMENDATION ROUTE ============

// POST /api/schemes/recommend
app.post('/api/schemes/recommend', authenticateToken, (req, res) => {
    const userData = req.body;

    if (!userData.age || !userData.gender || !userData.category) {
        return res.status(400).json({ success: false, message: 'Required fields missing' });
    }

    const pythonPath = process.env.PYTHON_PATH || 'python';
    const scriptPath = path.join(__dirname, 'predict_bridge.py');

    const pythonProcess = spawn(pythonPath, [scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    let output = '';
    let errorOutput = '';

    pythonProcess.stdout.on('data', (data) => {
        output += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
    });

    pythonProcess.on('close', (code) => {
        try {
            if (output.trim()) {
                const result = JSON.parse(output.trim());
                res.json(result);
            } else {
                // Fallback to JS-based recommendation if Python fails
                console.log('Python bridge unavailable, using JS fallback');
                const fallbackResult = jsFallbackRecommend(userData);
                res.json(fallbackResult);
            }
        } catch (err) {
            const fallbackResult = jsFallbackRecommend(userData);
            res.json(fallbackResult);
        }
    });

    pythonProcess.on('error', (err) => {
        console.log('Python not available, using JS fallback:', err.message);
        const fallbackResult = jsFallbackRecommend(userData);
        res.json(fallbackResult);
    });

    pythonProcess.stdin.write(JSON.stringify(userData));
    pythonProcess.stdin.end();

    // Timeout fallback after 10 seconds
    setTimeout(() => {
        if (!res.headersSent) {
            pythonProcess.kill();
            const fallbackResult = jsFallbackRecommend(userData);
            res.json(fallbackResult);
        }
    }, 10000);
});

// ============ JS FALLBACK RECOMMENDATION ENGINE ============
function jsFallbackRecommend(userData) {
    const { age, gender, income, education, occupation, category, location } = userData;
    const userAge = parseInt(age);
    const userIncome = parseFloat(income);

    const educationOrder = ['Illiterate', 'Primary', 'Secondary', 'Higher Secondary', 'Diploma', 'Technical', 'Graduate', 'Post-Graduate', 'Doctoral'];
    const userEduLevel = educationOrder.indexOf(education);

    const recommendations = schemesData.filter(scheme => {
        const e = scheme.eligibility;

        // Age check
        if (userAge < e.age_min || userAge > e.age_max) return false;

        // Gender check
        if (!e.gender.includes('Any') && !e.gender.includes(gender)) return false;

        // Income check
        if (userIncome > e.income_max) return false;

        // Category check
        if (!e.category.includes(category)) return false;

        // Location check (with semi-urban fallback)
        if (!e.location.includes(location) &&
            !(location === 'Semi-Urban' && (e.location.includes('Urban') || e.location.includes('Rural')))) {
            return false;
        }

        // Education check
        if (!e.education.includes('Any')) {
            const schemeEduLevels = e.education.map(ed => educationOrder.indexOf(ed));
            const maxSchemeEdu = Math.max(...schemeEduLevels);
            if (userEduLevel < 0 || userEduLevel > maxSchemeEdu + 2) return false;
        }

        return true;
    }).map(scheme => {
        // Calculate confidence
        let conf = 70;
        if (scheme.eligibility.occupation.includes(occupation)) conf += 15;
        if (['SC', 'ST', 'OBC'].includes(category) && scheme.eligibility.category.includes(category)) conf += 10;
        if (userIncome < scheme.eligibility.income_max * 0.5) conf += 5;
        conf = Math.min(99, conf);

        return { ...scheme, confidence: conf };
    });

    recommendations.sort((a, b) => b.confidence - a.confidence);

    return {
        success: true,
        count: recommendations.length,
        recommendations,
        source: 'js-fallback'
    };
}

// ============ DIGILOCKER INTEGRATION ============

// POST /api/digilocker/connect - Simulate DigiLocker OAuth
app.post('/api/digilocker/connect', authenticateToken, (req, res) => {
    // In production, this would redirect to DigiLocker OAuth
    // For demo, simulate successful connection
    setTimeout(() => {
        res.json({
            success: true,
            message: 'DigiLocker connected successfully',
            digilockerData: {
                name: req.user.fullName,
                aadhaar: 'XXXX-XXXX-' + Math.floor(1000 + Math.random() * 9000),
                connectedAt: new Date().toISOString(),
                documents: [
                    { type: 'Aadhaar Card', status: 'Available', issuedBy: 'UIDAI' },
                    { type: 'PAN Card', status: 'Available', issuedBy: 'Income Tax Dept' },
                    { type: 'Driving License', status: 'Available', issuedBy: 'MoRTH' }
                ]
            }
        });
    }, 1500);
});

// GET /api/schemes/all - Get all schemes
app.get('/api/schemes/all', (req, res) => {
    res.json({ success: true, count: schemesData.length, schemes: schemesData });
});

// GET /api/schemes/:id - Get single scheme
app.get('/api/schemes/:id', (req, res) => {
    const scheme = schemesData.find(s => s.id === parseInt(req.params.id));
    if (!scheme) {
        return res.status(404).json({ success: false, message: 'Scheme not found' });
    }
    res.json({ success: true, scheme });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', version: '1.0.0', schemas: schemesData.length, timestamp: new Date().toISOString() });
});

// Catch-all: serve frontend
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 Government Scheme Recommender API running on http://localhost:${PORT}`);
    console.log(`📊 ${schemesData.length} schemes loaded`);
    console.log(`🔗 Frontend served from /frontend directory`);
});

module.exports = app;
