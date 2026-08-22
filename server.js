import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

import knbtsRoutes from './routes/knbts.js';
import hospitalRoutes from './routes/hospital.js';
import redcrossRoutes from './routes/redcross.js';
import patientRoutes from './routes/patients.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API Routes (Connected to Supabase)
app.use('/api/knbts', knbtsRoutes);
app.use('/api/inventory', hospitalRoutes);
app.use('/api/redcross', redcrossRoutes);
app.use('/api/patients', patientRoutes);

// Start Server
app.listen(PORT, () => {
  console.log(`BloodMe Express Server running on http://localhost:${PORT}`);
});