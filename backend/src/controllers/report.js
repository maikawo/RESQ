const Report = require('../models/report');

// 1. create report
exports.createReport = async (req, res) => {
    try {
        const { incidentType, location, date, time, coordinates } = req.body;
        
        const parsedCoords = typeof coordinates === 'string' ? JSON.parse(coordinates) : coordinates;

        const file = req.file;
        const mediaUrl = file ? `/uploads/${file.filename}` : null;

        let mediaType = 'none';
        if (file) {
            mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
        }

        const newReport = new Report({
            incidentType,
            address: location,           
            dateString: date,            
            timeString: time,            
            location: {
                type: 'Point',
                coordinates: [parsedCoords.long || parsedCoords.longitude, parsedCoords.lat || parsedCoords.latitude]
            },
            coordinates: {
                lat: parsedCoords.lat || parsedCoords.latitude,
                long: parsedCoords.long || parsedCoords.longitude
            },
            mediaUrl,
            mediaType,
            status: 'New'
        });

        await newReport.save();
        console.log("Report saved:", newReport._id);
        res.status(201).json({ success: true, report: newReport });
    } catch (err) {
        console.error("Create error:", err.message);
        res.status(500).json({ error: err.message });
    }
};

// 2. get all reports
exports.getAllReports = async (req, res) => {
    try {
        const reports = await Report.find().sort({ createdAt: -1 });
        res.json(reports);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// 3. get single report
exports.getReportById = async (req, res) => {
    try {
        const report = await Report.findById(req.params.id);
        if (!report) return res.status(404).json({ error: 'Report not found' });
        res.json(report);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// 4. update reporter contact details
exports.updateReportDetails = async (req, res) => {
    try {
        const { id } = req.params;
        const { reporterName, reporterPhone } = req.body;

        const updates = {};
        if (reporterName) updates.fullName = reporterName;
        if (reporterPhone) updates.mobileNumber = reporterPhone;

        const updatedReport = await Report.findByIdAndUpdate(
            id,
            { $set: updates },
            { new: true } 
        );

        if (!updatedReport) return res.status(404).json({ error: 'Report not found' });
        
        console.log(`Contact info updated for report ${id}: ${reporterName}`);
        res.json({ success: true, report: updatedReport });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// 5. update status
exports.updateReportStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, message } = req.body;

        const updatedReport = await Report.findByIdAndUpdate(
            id,
            { 
                status,
                latestLog: message || 'Status updated.',
                $push: { statusHistory: { status, message: message || 'Status updated.' } } 
            },
            { new: true }
        );

        if (!updatedReport) return res.status(404).json({ error: 'Report not found' });
        res.json({ success: true, report: updatedReport });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};