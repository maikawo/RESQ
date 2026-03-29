const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const path = require('path');
const fs = require('fs');

if (process.env.NODE_ENV !== 'production') {
    require('dotenv').config({ path: path.resolve(__dirname, '.env') });
}

const app = express();

// middleware
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// create uploads folder if it doesn't exist, then serve it
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
app.use('/uploads', express.static('uploads'));

// routes
app.use('/api/reports', require('./routes/report'));

// health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        message: 'backend is reachable',
        environment: process.env.NODE_ENV 
    });
});

// start server
connectDB().then(() => {
    const PORT = process.env.PORT || 8080;
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Server running on port ${PORT}`);
    });
}).catch(err => {
    console.error('❌ MongoDB Connection Error:', err);
    process.exit(1);
});