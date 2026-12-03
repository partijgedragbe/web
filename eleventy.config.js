import pluginFilters from "./src/_config/filters.js";
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import { EleventyI18nPlugin } from "@11ty/eleventy";
import pluginIcons from "eleventy-plugin-icons";
import fs from "node:fs";
import path from "node:path";
import pluginRss from "@11ty/eleventy-plugin-rss";
import lucideIcons from "@grimlink/eleventy-plugin-lucide-icons";
import pluginToc from "eleventy-plugin-toc";
import * as pagefind from "pagefind";
import EleventyPluginOgImage from "eleventy-plugin-og-image";
import webc from "@11ty/eleventy-plugin-webc";

export default function (eleventyConfig) {
  // Plugins
  eleventyConfig.addPlugin(webc, { components: "src/_components/**/*.webc" });
  eleventyConfig.addPlugin(pluginRss);
  eleventyConfig.addPlugin(pluginFilters);
  eleventyConfig.addPlugin(pluginToc, {
    tags: ["h1", "h2"],
    wrapper: "",
    ul: true,
  });
  eleventyConfig.addPlugin(EleventyI18nPlugin, {
    defaultLanguage: "nl",
  });
  eleventyConfig.addPlugin(lucideIcons, {
    class: "icon",
    width: 16,
    height: 16,
  });
  eleventyConfig.addPlugin(eleventyImageTransformPlugin);
  eleventyConfig.addPlugin(pluginIcons, {
    mode: "inline",
    sources: [{ name: "lucide", path: "node_modules/lucide-static/icons" }],
    icon: {
      shortcode: "icon",
      delimiter: ":",
      transform: async (content) => content,
      class: (name, source) => `icon icon-${name}`,
      id: (name, source) => `icon-${name}`,

      attributes: {
        width: "16",
        height: "16",
      },

      attributesBySource: {},
      overwriteExistingAttributes: true,
      errorNotFound: true,
    },
    sprite: {
      shortcode: "spriteSheet",
      attributes: {
        class: "sprite-sheet",
        "aria-hidden": "true",
        xmlns: "http://www.w3.org/2000/svg",
      },
      extraIcons: {
        all: false,
        sources: [],
        icons: [],
      },
      writeFile: false,
    },
  });
  eleventyConfig.addPlugin(EleventyPluginOgImage, {
    satoriOptions: {
      fonts: [
        {
          name: "Public Sans",
          data: fs.readFileSync(
            "./src/assets/fonts/og-font.woff",
          ),
          weight: 700,
          style: "normal",
        },
      ],
    },
  });

  // Files to output directly
  eleventyConfig.addPassthroughCopy({
    "./src/assets/icons": "/",
  });
  eleventyConfig.addPassthroughCopy({ "./src/assets/js": "assets/js" });
  eleventyConfig.addPassthroughCopy({ "./src/assets/css": "assets/css" });
  eleventyConfig.addPassthroughCopy({ "./src/assets/fonts": "assets/fonts" });
  eleventyConfig.addPassthroughCopy({ "./src/metadata/": "metadata" });
  eleventyConfig.addPassthroughCopy("robots.txt");
  eleventyConfig.addPassthroughCopy("llms.txt");
  eleventyConfig.addPassthroughCopy("sitemap.xsl");
  eleventyConfig.addPassthroughCopy("google20354ba7c9e75d27.html");

  eleventyConfig.addTransform("toc", function (html) {
    if (!this.page.outputPath?.endsWith(".html")) return html;
    if (!html.includes("data-toc-placeholder")) return html;

    const toc = eleventyConfig.getFilter("toc");

    // Build the TOC from the article only, so the aside's own <h2>s are excluded
    const article = html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? "";
    const tocHtml = toc(article);

    return html.replace(
      /<div data-toc-placeholder(?:="")?><\/div>/,
      () => tocHtml, // function form avoids `$` in the HTML being treated as a replacement pattern
    );
  });

  // Pagefind (search), runs after eleventy has built the site
  // https://pagefind.app/docs/node-api/
  eleventyConfig.on("eleventy.after", async function ({ dir }) {
    const outputPath = path.join(dir.output, "pagefind");
    console.log("Creating Pagefind index of %s", dir.output);

    // Create a pagefind search index
    const { index } = await pagefind.createIndex();

    // Index all HTML files in the eleventy output directory
    const { page_count } = await index.addDirectory({
      path: dir.output,
    });

    // Write the index to disk
    await index.writeFiles({ outputPath });

    console.log(
      "Created Pagefind index of %i pages in %s",
      page_count,
      outputPath,
    );
  });

  eleventyConfig.addJavaScriptFunction(
    "badgeStyle",
    (colors, fraction, bgVar = false) => {
      const fallback = "#95a5a6";
      const primary = colors?.[fraction]?.primary || fallback;
      const secondary = colors?.[fraction]?.secondary || fallback;
      return `${
        bgVar ? `--bg: ${secondary}; ` : ""
      }color: ${primary}; background-color: ${secondary};`;
    },
  );

  eleventyConfig.addCollection("posts", (collection) => {
    return collection.getFilteredByGlob("**/blog/**/*.md");
  });

  eleventyConfig.addCollection(
    "sitemap",
    (api) =>
      api.getAll().filter((item) => {
        const val = item.data.sitemap;
        return val === true || val === "true";
      }),
  );

  // Parliamentary data sources.
  eleventyConfig.addCollection("members", function (collectionApi) {
    return collectionApi.items[0].data.members.members.map((member) => ({
      ...member,
    }));
  });

  eleventyConfig.addCollection("commissions", function (collectionApi) {
    // return [];
    return collectionApi.items[0].data.commissions;
  });

  eleventyConfig.addCollection("fractions", function (collectionApi) {
    // return [];
    return collectionApi.items[0].data.fractions;
  });

  eleventyConfig.addCollection("meetings", function (collectionApi) {
    // return [];
    return collectionApi.items[0].data.meetings.meetings
      .map((meeting) => ({ ...meeting }));
  });

  eleventyConfig.addCollection("plenaryMeetings", function (collectionApi) {
    // return [];
    const meetings = collectionApi.items[0].data.meetings.meetings
      .filter((m) => m.type === "plenary")
      .map((m) => ({ ...m }));
    meetings.sort((a, b) => {
      const aTime = new Date(`${a.date}T${a.start_time}`);
      const bTime = new Date(`${b.date}T${b.start_time}`);
      return aTime - bTime;
    });
    return meetings.map((meeting, index) => {
      return {
        ...meeting,
        previousMeeting: index < meetings.length - 1
          ? meetings[index + 1]
          : null,
        nextMeeting: index > 0 ? meetings[index - 1] : null,
      };
    });
  });

  eleventyConfig.addCollection("commissionMeetings", function (collectionApi) {
    // return [];
    return collectionApi.items[0].data.meetings.meetings
      .filter((meeting) => meeting.type === "commission")
      .map((meeting) => ({ ...meeting }));
  });

  eleventyConfig.addCollection("dossiers", function (collectionApi) {
    // return [];
    return collectionApi.items[0].data.dossiers.dossiers.map((dossier) => ({
      ...dossier,
    }));
  });

  // Watch targets
  eleventyConfig.addWatchTarget("src/_components");
  eleventyConfig.addWatchTarget("src/_includes");
  eleventyConfig.addWatchTarget("src/content");
  eleventyConfig.addWatchTarget("./src/assets");
  eleventyConfig.addWatchTarget("src/blog");

  eleventyConfig.setServerOptions({
    liveReload: true,
    output: "_site",
  });
}

export const config = {
  dir: {
    input: "src/content",
    includes: "../_includes",
    data: "../_data",
    output: "_site",
  },
};
