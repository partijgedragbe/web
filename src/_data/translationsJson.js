import translations from "./translations.js";

// "<" escaped so the JSON can't close the script tag
export default JSON.stringify(translations).replace(/</g, "\\u003c");
