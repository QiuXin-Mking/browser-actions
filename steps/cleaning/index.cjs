const { openReport, readReport } = require('../../lib/report.cjs');

module.exports = {
  openCleaningReport: (page, target, options) => openReport(page, target, 'clean', options),
  readCleaning: (page, target) => readReport(page, target, 'clean'),
};
