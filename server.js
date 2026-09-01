require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();

// 1. Core Middleware
app.use(express.json());
app.use(express.static('public')); // Serves frontend HTML files

// Ensure the uploads destination folder exists securely
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// --- PHASE 6: ADVANCED MULTER CONFIGURATION ---

// Disk Storage with Unique Filenames to Prevent Overwriting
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

// File Type Filter (Allow only JPEG, JPG, PNG, and PDF)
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

// Initialize Multer with Storage, Filter, and 5MB Size Limit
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

// Secure File Upload Route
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

// Global Error Handler for Multer Rejections (Size limits, invalid types)
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).send(`Multer error: ${err.message}`);
    } else if (err) {
        return res.status(400).send(err.message);
    }
    next();
});

// 4. Start Server (Must be at the VERY BOTTOM)
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`BloodMe Express Server running on port ${PORT}`);
});