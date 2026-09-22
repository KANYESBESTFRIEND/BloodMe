const express = require('express');
const { supabase } = require('../lib/supabase');

const router = express.Router();

// Get all blood units pending lab screening
router.get('/pending-tests', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blood_units')
      .select('*')
      .eq('status', 'pending_test');

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Update lab screening results for a unit
router.post('/process-screening', async (req, res) => {
  const { unitId, screeningStatus, components } = req.body;

  try {
    // 1. Insert or update record in lab_tests table
    const { error: testError } = await supabase
      .from('lab_tests')
      .insert([
        {
          blood_unit_id: unitId,
          screening_status: screeningStatus,
          processed_components: components || []
        }
      ]);

    if (testError) throw testError;

    // 2. Update status in blood_units table
    const newStatus = screeningStatus === 'cleared' ? 'approved' : 'discarded';
    const { error: unitError } = await supabase
      .from('blood_units')
      .update({ status: newStatus })
      .eq('id', unitId);

    if (unitError) throw unitError;

    res.json({ success: true, message: `Unit marked as ${newStatus}` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. Get active hospital blood shortages for the live monitor
router.get('/api/shortages', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('blood_shortages')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. Broadcast pop-up donation drive parameters
router.post('/api/drives', async (req, res) => {
  const { drive_name, target_date } = req.body;
  
  try {
    const { data, error } = await supabase
      .from('donation_drives')
      .insert([{ drive_name, target_date, status: 'Active' }])
      .select();

    if (error) throw error;
    res.status(201).json({ success: true, drive: data[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;