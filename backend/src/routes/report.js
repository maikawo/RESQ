const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const reportController = require('../controllers/report');

// local disk storage — saves files to /uploads folder
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, `RESQ_${Date.now()}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 25 * 1024 * 1024 } // 25MB limit
});

// routes
router.get('/', reportController.getAllReports);
router.post('/', upload.single('mediaFile'), reportController.createReport);
router.get('/:id', reportController.getReportById);
router.patch('/:id', reportController.updateReportDetails);
router.put('/:id/status', reportController.updateReportStatus);

module.exports = router;