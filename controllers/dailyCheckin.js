const asyncHandler = require('express-async-handler');
const logger = require('../logger');
const checkinService = require('../services/checkin');

exports.checkin = asyncHandler(async (req, res) => {
  logger.debug(`Doing daily check-in for token ${req.params.token.substring(0, 8)}...`);
  const checkinFound = await checkinService.doCheckinByDailyToken(req.params.token);
  if (!checkinFound) {
    logger.warn(`A user tried to perform a daily check-in with an invalid token: ${req.params.token.substring(0, 8)}...`);
  }
  res.render('checkin', { title: 'Checked In!' });
});
