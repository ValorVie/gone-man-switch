var express = require('express');
var router = express.Router();

const checkinController = require("../controllers/checkin");
const dailyCheckinController = require('../controllers/dailyCheckin');

router.get('/daily/:token', dailyCheckinController.checkin);
router.get("/:notificationId", checkinController.checkin);

module.exports = router;
