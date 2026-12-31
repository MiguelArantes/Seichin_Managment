import {MODALITIES,AGE_GROUPS} from "./dojo-constants.js";
export {MODALITIES,AGE_GROUPS};
export {ageGroup,ageOn,datePT,money} from "./formatters.js";
export {dashboardData,graduationAlerts,birthdays} from "./dojo-insights.js";
export {generateMissingDebts,createMonthlyDebts,createAnnualDebts,applyPayment} from "./finance-service.js";
export {registerEnrollmentEvent} from "./enrollment-service.js";
export {recordGraduation,saveSchedule} from "./training-service.js";
