const { openReport, readReport } = require('../../lib/report.cjs');

module.exports = {
  ...require('../open-inspection-report.cjs'),
  ...require('../preview-pdf.cjs'),
  openInspectionByUid: (page, target) => openReport(page, target, 'inspection'),
  readInspection: (page, target) => readReport(page, target, 'inspection'),
};
