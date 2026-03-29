const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    incidentType: { type: String, required: true },
    address: { type: String, required: true },
    dateString: { type: String, required: true },
    timeString: { type: String, required: true },
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true }
    },
    coordinates: { lat: Number, long: Number },
    mediaUrl: String,
    mediaType: { type: String, enum: ['image', 'video', 'none'], default: 'none' },
    aiAnalysis: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
        type: String,
        default: 'New',
        enum: ['New', 'Accepted', 'Dispatched', 'Escalated', 'Resolved', 'Archived', 'Duplicate', 'Invalid']
    },
    fullName: { type: String, default: 'Anonymous' },
    mobileNumber: { type: String, default: 'N/A' },
    latestLog: { type: String, default: 'Report received.' },
    statusHistory: [{
        status: String,
        message: String,
        timestamp: { type: Date, default: Date.now }
    }],
    responderCoordinates: { lat: Number, long: Number },
    assignedAgency: String,
    eta: String,
    respondersSent: String
}, {
    timestamps: true
});

module.exports = mongoose.model('Report', reportSchema);