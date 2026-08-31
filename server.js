const express = require('express');
const app = express();

// 1. Core Middleware
app.use(express.json());
app.use(express.static('public')); // Serves frontend HTML files (donor.html, etc.)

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

// 4. Start Server (Must be at the VERY BOTTOM)
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`BloodMe Express Server running on port ${PORT}`);
});