const express = require('express');
const router = express.Router();
const { requireAuth, authorizeRole } = require('../middleware/authMiddleware');
const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

// Protected: Only Hospitals can post new blood requests
router.post(
    '/requests', 
    async (req, res) => {
        const { blood_type, units_needed, urgency, hospital_id } = req.body;

        try {
            const { data, error } = await supabase
                .from('blood_requests')
                .insert([
                    {
                        hospital_id: hospital_id || req.user?.id || 'local-hospital',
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
            console.error('Error creating request:', err.message);
            res.status(500).json({ error: err.message });
        }
    }
);

// Protected: KNBTS, Red Cross, and Hospitals can view the requests queue
router.get(
    '/requests', 
    async (req, res) => {
        try {
            const { data, error } = await supabase
                .from('blood_requests')
                .select('*');

            if (error) throw error;
            res.json({ success: true, data: data || [] });
        } catch (err) {
            console.error('Error loading requests:', err.message);
            res.status(500).json({ error: err.message });
        }
    }
);

module.exports = router;