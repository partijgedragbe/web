import slugifyLib from "@sindresorhus/slugify";
import { normaliseFraction as normalise } from "../_data/lib/fractionutils.js";

const slugCache = new Map();

// Parse each date string once instead of on every comparison
const ts = new Map();
const time = (v) => {
  let t = ts.get(v);
  if (t === undefined) {
    t = new Date(v).getTime();
    ts.set(v, t);
  }
  return t;
};

export function age(dateOfBirth) {
  if (!dateOfBirth || typeof dateOfBirth !== "string") return null;

  const [year, month, day] = dateOfBirth.trim().split("-").map(Number);

  if (!year || !month || !day) return null;

  const today = new Date();

  let age = today.getFullYear() - year;

  const monthDiff = today.getMonth() + 1 - month;

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age--;
  }

  return age;
}

export function getActive(functions, meetingDate) {
  if (!Array.isArray(functions)) return null;
  const at = time(meetingDate);
  return (
    functions.find(
      (f) =>
        time(f.start_date) <= at && (!f.end_date || time(f.end_date) >= at),
    ) || null
  );
}

export const slugify = (str, options = {}) => {
  const input = String(str ?? "");
  const key = Object.keys(options).length
    ? `${JSON.stringify(options)}|${input}`
    : input;

  let slug = slugCache.get(key);
  if (slug === undefined) {
    slug = slugifyLib(input, {
      decamelize: false,
      customReplacements: [["'", ""]],
      ...options,
    });
    slugCache.set(key, slug);
  }
  return slug;
};

export const isoDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
};

export const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("nl-BE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
};

// same behaviour as your current `normaliseFraction` filter
export const normaliseFraction = (
  raw,
) => (raw ? normalise(raw.toLowerCase()) : "");

// Groups dossiers into "not yet voted" and "voted", sorted independently:
// unvoted dossiers first (sorted by submission_date), then voted dossiers
// (sorted by vote_date). `direction` applies to both groups.
export function sortDossiers(array, direction = "desc") {
  if (!Array.isArray(array)) return [];

  const byDate = (key) => (a, b) => {
    const aVal = a?.[key];
    const bVal = b?.[key];
    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    const compare = new Date(aVal) - new Date(bVal);
    return direction === "desc" ? -compare : compare;
  };

  const unvoted = array.filter((d) => !d.vote_date);
  const voted = array.filter((d) => !!d.vote_date);

  unvoted.sort(byDate("submission_date"));
  voted.sort(byDate("vote_date"));

  return [...unvoted, ...voted];
}
