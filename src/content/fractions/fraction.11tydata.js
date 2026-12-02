import { normaliseFraction, slugify } from "../../_config/_helpers.js";

export default {
  eleventyComputed: {
    permalink: (data) => `/fractions/${slugify(data.fraction.name)}/`,
    title: (data) => `De fractie ${normaliseFraction(data.fraction.name)}`,
    description: (data) =>
      `Stemgedrag en dossiers van ${
        normaliseFraction(data.fraction.name)
      } in het Belgische parlement. Bekijk hoe deze fractie stemt over wetten en thema's.`,
    i18nHeader: "fractionHeader",
    i18nHeaderVars: (data) => ({ name: normaliseFraction(data.fraction.name) }),
    i18nSubheader: "fractionSubheader",
    i18nSubheaderVars: (data) => ({
      name: normaliseFraction(data.fraction.name),
    }),
  },
};
