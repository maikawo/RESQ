const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        console.log("🔍 Checking MONGO_URI:", process.env.MONGO_URI);

        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing in .env file");
        }

        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`📦 MongoDB connected: ${conn.connection.host}`);
    } catch (err) {
        console.error("DB Error:", err.message);
        process.exit(1);
    }
};

module.exports = connectDB;