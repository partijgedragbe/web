// adjust this import to wherever sortDossiers is defined in your project
import { sortDossiers } from "../../_config/_helpers.js";

export default {
  pagination: {
    data: "dossiers.dossiers",
    size: 18,
    // sort the full list newest-first before it is split into pages
    before: (items) => sortDossiers(items, "desc"),
  },
  permalink: (data) => {
    const n = data.pagination?.pageNumber ?? 0;
    return n === 0 ? "dossiers/" : `dossiers/page/${n + 1}/`;
  },
  eleventyComputed: {
    // only page 1 should claim the old URL
    redirect_from: (data) =>
      (data.pagination?.pageNumber ?? 0) === 0
        ? ["/sessions/56/dossiers/"]
        : [],
  },
};
