export default {
  permalink: (data) => {
    const n = data.pagination?.pageNumber ?? 0;
    return n === 0 ? "meetings/" : `meetings/page/${n + 1}/`;
  },
  eleventyComputed: {
    // only page 1 should claim the old URL
    redirect_from: (data) =>
      (data.pagination?.pageNumber ?? 0) === 0
        ? ["/sessions/56/meetings/"]
        : [],
  },
};
