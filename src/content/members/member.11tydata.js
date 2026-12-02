import { normaliseFraction, slugify } from "../../_config/_helpers.js";

const fullName = (m) => `${m.first_name} ${m.last_name}`;

export default {
  eleventyComputed: {
    permalink: (data) =>
      `/members/${slugify(data.member.first_name)}-${
        slugify(data.member.last_name)
      }/`,
    title: (data) =>
      `Kamerlid ${fullName(data.member)} (${
        normaliseFraction(data.member.fraction)
      })`,
    header: (data) => fullName(data.member),
    breadcrumbLabel: (data) => fullName(data.member),
    description: (data) =>
      `Stemgedrag van ${fullName(data.member)}, parlementslid voor ${
        normaliseFraction(data.member.fraction)
      }. Bekijk mondelinge vragen, stemmingen en ingediende dossiers.`,
    i18nHeaderVars: (data) => ({ name: fullName(data.member) }),
    i18nSubheaderVars: (data) => ({ name: fullName(data.member) }),
  },
};
