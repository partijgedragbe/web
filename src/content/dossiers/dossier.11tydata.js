export default {
  eleventyComputed: {
    permalink: (data) =>
      data.dossier
        ? `sessions/${data.dossier.session_id}/dossiers/${data.dossier.dossier_id}/`
        : false,

    // only dossiers with an AI summary go in the sitemap
    sitemap: (data) => Boolean(data.dossier?.summary),

    title: (data) =>
      "Dossier uit De Kamer van volksvertegenwoordigers: " +
      (data.dossier.summarizedTitle || `Dossier ${data.dossier.dossier_id}`),

    description: (data) =>
      data.dossier.summarizedDescription ||
      `Alles over parlementair dossier ${data.dossier.dossier_id}: bekijk stemmingen, betrokken parlementsleden en de behandeling in de plenaire vergadering.`,

    i18nHeader: "dossierHeader",
    i18nHeaderVars: (data) => ({
      title: data.dossier.summarizedTitle
        ? `Dossier ${data.dossier.dossier_id}: ${data.dossier.summarizedTitle}`
        : `Dossier ${data.dossier.dossier_id}: ${data.dossier.title}`,
    }),

    i18nSubheader: "dossierSubHeader",
    i18nSubheaderVars: (data) => ({
      id: String(data.dossier.dossier_id),
      title: data.dossier.title,
    }),
  },
};
