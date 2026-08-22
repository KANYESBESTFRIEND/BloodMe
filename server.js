const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 5000;
const DB_FILE = path.join(__dirname, 'db.json');

// Middleware to parse incoming JSON request data
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
// Helper function to read data from db.json
const readData = () => {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
};

// Helper function to write data back to db.json
const writeData = (data) => {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
};

// ==========================================
// FEATURE 1: HOSPITAL INVENTORY MANAGEMENT
// ==========================================

// Endpoint to update inventory (Used by Hospital Staff)
app.patch('/api/inventory/:id', (req, res) => {
    const { id } = req.params;
    const { units_available } = req.body;
    
    let db = readData();
    let itemIndex = db.inventory.findIndex(item => item.id === id);

    if (itemIndex === -1) {
        return res.status(404).json({ message: "Inventory item not found" });
    }

    // Update units
    db.inventory[itemIndex].units_available = Number(units_available);

    // Automatically recalculate status based on units
    let newStatus = "Normal";
    if (db.inventory[itemIndex].units_available === 0) newStatus = "Out of Stock";
    else if (db.inventory[itemIndex].units_available <= 5) newStatus = "Critical";
    
    db.inventory[itemIndex].status = newStatus;

    writeData(db);
    res.json({ message: "Inventory updated by Hospital", item: db.inventory[itemIndex] });
});

// ==========================================
// FEATURE 2: RED CROSS LOGISTICS TRACKING
// ==========================================

// Endpoint to fetch critical needs (Used by Red Cross Dashboard)
app.get('/api/redcross/critical', (req, res) => {
    const db = readData();
    
    // Filter out only blood types that are Critical or Out of Stock
    const criticalStock = db.inventory.filter(item => item.status === "Critical" || item.status === "Out of Stock");
    
    // Attach hospital details to each critical item so Red Cross knows where to go
    const dashboardView = criticalStock.map(stock => {
        const hospital = db.hospitals.find(h => h.id === stock.hospital_id);
        return {
            inventory_id: stock.id,
            hospital_name: hospital ? hospital.name : "Unknown",
            location: hospital ? hospital.location : "Unknown",
            blood_type: stock.blood_type,
            units_left: stock.units_available,
            status: stock.status
        };
    });

    res.json(dashboardView);
});

// Endpoint to mark emergency delivery as "Delivered" (Used by Red Cross)
app.post('/api/redcross/deliver', (req, res) => {
    const { inventory_id, units_delivered } = req.body;
    
    let db = readData();
    let itemIndex = db.inventory.findIndex(item => item.id === inventory_id);

    if (itemIndex === -1) {
        return res.status(404).json({ message: "Inventory target not found" });
    }

    // Add delivered units to existing stock and reset status to Normal
    db.inventory[itemIndex].units_available += Number(units_delivered);
    db.inventory[itemIndex].status = "Normal";

    writeData(db);
    res.json({ message: "Red Cross Delivery marked as Delivered!", item: db.inventory[itemIndex] });
});

// Start the server
app.listen(PORT, () => {
    console.log(`BloodMe Express Server running on http://localhost:${PORT}`);
});
app.post('/api/patients/request', (req, res) => {
    const { name, blood_type, units_needed, patient_type, hospital_id } = req.body;
    let db = readData();

    // Auto-calculate priority rank based on your rule
    const priority = (patient_type === "In-Patient") ? "High" : "Medium";

    const newPatient = {
        id: `PAT-${Date.now().toString().slice(-3)}`, // Generates a unique short ID
        name,
        blood_type,
        units_needed: Number(units_needed),
        patient_type,
        priority,
        hospital_id,
        status: "Waitlist: Request Approved",
        sms_notifications: {
            request_approved: true, // Simulates sending the 1st text message instantly
            blood_ready: false
        }
    };

    db.patients.push(newPatient);
    writeData(db);

    res.json({ 
        message: "Patient added to waitlist. SMS 1 (Request Approved) sent!", 
        patient: newPatient 
    });
});

// 2. APPROVE BLOOD REQUEST (ALLOCATE UNITS & TRIGGER SMS 2)
app.post('/api/patients/allocate', (req, res) => {
    const { patient_id, inventory_id } = req.body;
    let db = readData();

    let patient = db.patients.find(p => p.id === patient_id);
    let stock = db.inventory.find(i => i.id === inventory_id);

    if (!patient || !stock) {
        return res.status(404).json({ message: "Patient or Inventory record not found" });
    }

    if (stock.units_available < patient.units_needed) {
        return res.status(400).json({ message: "Not enough blood units in inventory!" });
    }

    // Deduct blood units from inventory
    stock.units_available -= patient.units_needed;
    if (stock.units_available === 0) stock.status = "Out of Stock";
    else if (stock.units_available <= 5) stock.status = "Critical";

    // Update Patient Status and flip SMS 2 switch
    patient.status = "Approved: Blood Ready for Collection";
    patient.sms_notifications.blood_ready = true; // Simulates sending the 2nd text message

    writeData(db);
    res.json({ 
        message: "Blood units allocated successfully. SMS 2 (Blood Approved) triggered!",
        patient,
        updated_stock: stock
    });
});
// server.js
import knbtsRoutes from './routes/knbts.js';

// Register route
app.use('/api/knbts', knbtsRoutes);