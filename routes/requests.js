const express = require('express');
const router = express.Router();
const { requireAuth, authorizeRole } = require('../middleware/authMiddleware');
const { supabase } = require('../lib/supabase');

// Protected: Only Hospitals can post new blood requests
router.post(
  '/', 
  requireAuth, 
  authorizeRole(['hospital']), 
  async (req, res) => {
    const { blood_type, units_needed, urgency } = req.body;

    try {
      const { data, error } = await supabase
        .from('blood_requests')
        .insert([
          {
            hospital_id: req.user.id,
            blood_type,
            units_needed: Number(units_needed),
            urgency: urgency || 'normal',
            status: 'Pending'
          }
        ])
        .select();

      if (error) throw error;
      res.status(201).json({ message: 'Request created successfully', request: data[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// Protected: KNBTS and Red Cross can view and process requests
router.get(
  '/', 
  requireAuth, 
  authorizeRole(['knbts', 'red_cross', 'hospital']), 
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('blood_requests')
        .select('*');

      if (error) throw error;
      res.json({ success: true, data });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;