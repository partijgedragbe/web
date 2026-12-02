import translations from "../../_data/translations.js";
import { formatDate } from "../../_config/_helpers.js";

const t = (key) => translations.nl?.[key] || key;

export default {
  eleventyComputed: {
    permalink: (data) =>
      `sessions/${data.meeting.session_id}/meetings/c${data.meeting.meeting_id}/`,
    title: (data) =>
      `Commissievergadering ${data.meeting.commission_type} op ${
        formatDate(data.meeting.date)
      }`,
    description: (data) =>
      `Bekijk het verslag van de commissievergadering van de commissie ${data.meeting.commission_type} op ${
        formatDate(data.meeting.date)
      }.`,
    i18nHeaderVars: (data) => ({ date: formatDate(data.meeting.date) }),
    i18nSubheaderVars: (data) => ({
      date: formatDate(data.meeting.date),
      time_of_day: t(data.meeting.time_of_day),
    }),
  },
};
