// Course codes from the 2026-27 TJHSST Course Selection Sheet.
const PE_9 = "730000";
const PE_10 = "740500";
const SELF_EPF = "6120SD";

// Middle-school math, in order. "Highest math" in the middle school dialog adds the first N of these.
const MATHS = ["314336", "3135TM", "316005"];

// Levels 1-3 of each language (used by the middle school dialog).
const LANGUAGE = {
    "arabic": ["MSARA1", "502000", "503000"],
    "chinese": ["581000", "582000", "583000"],
    "french": ["511000", "512000", "513000"],
    "german": ["521000", "522000", "523000"],
    "japanese": ["MSJAP1", "592000", "593000"],
    "korean": ["MSKOR1", "587500", "588000"],
    "latin": ["531000", "532000", "533000"],
    "russian": ["MSRUS1", "542000", "543000"],
    "spanish": ["551000", "552000", "553000"],
};

// Chemistry 1 HN in 9th grade is only for students in AP Precalculus or higher that year.
const CHEMISTRY = "441036";
const PRECALC_OR_HIGHER = ["316005", "3160TN", "3160TK", "316056", "317004", "317704", "317707"];

// Corequisites are stored in prerequisite lists with this prefix.
const COREQ_PREFIX = "+";

// [icon, color, short word]. Each status has its own shape and word, not just a color.
const ICONS = {
    SUCCESS: ["fas fa-check-circle", "#18794e", "OK"],
    FAILURE: ["fas fa-times-circle", "#c62828", "Missing"],
    CONDITIONAL: ["fas fa-exclamation-circle", "#b35c00", "Unusual"],
    TEST: ["fas fa-clipboard-check", "#1a5fb4", "Test"],
    APPROVE: ["fas fa-eye", "#1a5fb4", "Approval"],
    ADDITIONAL: ["fas fa-plus-circle", "#1a5fb4", "Extra"],
    LOADING: ["fas fa-spinner", "black", "Loading"]
};
