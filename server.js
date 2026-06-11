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