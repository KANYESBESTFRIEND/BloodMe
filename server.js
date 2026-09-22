require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const app = express();

// Initialize Supabase Client for Database Synchronization
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

// 1. Core Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // Added to support form-data parsing
app.use(express.static('public')); // Serves frontend HTML files

// Ensure the uploads destination folder exists securely
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// --- PHASE 6: ADVANCED MULTER CONFIGURATION ---

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + uniqueSuffix + ext);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
        return cb(null, true);
    } else {
        cb(new Error('Invalid file type! Only JPEG, PNG, and PDF documents are allowed.'));
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } // 5 MB max
});

// --- END OF PHASE 6 CONFIGURATION ---

// 2. Import Routes
const hospitalRoutes = require('./routes/hospital');
const knbtsRoutes = require('./routes/knbts');
const redcrossRoutes = require('./routes/redcross');
const patientRoutes = require('./routes/patients');
const requestRoutes = require('./routes/requests');

// 3. Mount Routes
app.use('/api/hospital', hospitalRoutes);
app.use('/api/knbts', knbtsRoutes);
app.use('/api/redcross', redcrossRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api', requestRoutes);

// --- Hospital Inventory Update Route (Syncs with Supabase) ---
app.post('/api/inventory/update', async (req, res) => {
    try {
        const { hospital_name, blood_type, units_available } = req.body;

        const { data, error } = await supabase
            .from('hospital_inventory')
            .upsert([
                { 
                    hospital_name: hospital_name, 
                    blood_type: blood_type, 
                    units_available: parseInt(units_available) 
                }
            ], { onConflict: ['hospital_name', 'blood_type'] });

        if (error) {
            console.error('Supabase inventory update error:', error.message);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Inventory Sync] Updated ${units_available} pints of ${blood_type} for ${hospital_name}`);
        res.status(200).json({ success: true, data });
    } catch (err) {
        console.error('Server inventory error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Local File-Based Signup Route using your existing db.json
app.post('/api/auth/signup', (req, res) => {
    try {
        const { email, password, options } = req.body;
        const dbPath = path.join(__dirname, 'db.json');
        
        let dbData = { users: [] };
        if (fs.existsSync(dbPath)) {
            try {
                dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
                if (!dbData.users) dbData.users = [];
            } catch (e) {
                dbData = { users: [] };
            }
        }

        if (dbData.users.find(u => u.email === email)) {
            return res.status(400).json({ error: 'User with this email already exists.' });
        }

        const newUser = {
            id: 'local-user-' + Date.now(),
            email,
            password,
            user_metadata: options?.data || {},
            created_at: new Date().toISOString()
        };

        dbData.users.push(newUser);
        fs.writeFileSync(dbPath, JSON.stringify(dbData, null, 2));
        
        console.log(`[Local DB] User saved to db.json successfully: ${email}`);
        res.status(200).json({ data: { user: newUser } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Local File-Based Sign In Route using db.json ---
app.post('/api/auth/signin', (req, res) => {
    try {
        const { email, password } = req.body;
        const dbPath = path.join(__dirname, 'db.json');
        
        if (!fs.existsSync(dbPath)) {
            return res.status(400).json({ error: 'No registered accounts found.' });
        }

        const dbData = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        const users = dbData.users || [];

        // Verify credentials against db.json records
        const user = users.find(u => u.email === email && u.password === password);

        if (!user) {
            return res.status(400).json({ error: 'Invalid email or password.' });
        }

        console.log(`[Local DB] User logged in successfully: ${email}`);
        res.status(200).json({ success: true, user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Secure File Upload Route (Avatars/General files)
app.post('/upload', upload.single('avatar'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).send('No file uploaded or file type not allowed.');
        }
        res.status(200).send(`Success! File securely uploaded as: ${req.file.filename}`);
    } catch (err) {
        res.status(500).send(`Upload failed: ${err.message}`);
    }
});

// --- NEW: Secure Dispatch Manifest Upload Route for KNBTS Dashboard ---
app.post('/upload-manifest', upload.single('manifest'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).send('No manifest file uploaded or file type not allowed.');
        }
        console.log(`[Manifest Upload] Securely stored: ${req.file.filename}`);
        res.status(200).send(`Dispatch manifest securely uploaded as: ${req.file.filename}`);
    } catch (err) {
        res.status(500).send(`Manifest upload failed: ${err.message}`);
    }
});

// Global Error Handler for Multer Rejections
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).send(`Multer error: ${err.message}`);
    } else if (err) {
        return res.status(400).send(err.message);
    }
    next();
});

// 4. Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`BloodMe Express Server running on port ${PORT}`);
});