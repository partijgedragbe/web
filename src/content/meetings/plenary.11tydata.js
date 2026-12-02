import translations from "../../_data/translations.js";
import { formatDate } from "../../_config/_helpers.js";
import { meetingDescription } from "../../_data/lib/meetingDescription.js";

const t = (key) => translations.nl?.[key] || key;

export default {
  eleventyComputed: {
    permalink: (data) =>
      `sessions/${data.meeting.session_id}/meetings/p${data.meeting.meeting_id}/`,
    title: (data) =>
      `Verslag plenaire vergadering ${
        formatDate(data.meeting.date)
      } (${data.meeting.start_time})`,
    description: (data) => meetingDescription(data.meeting),
    i18nHeaderVars: (data) => ({ date: formatDate(data.meeting.date) }),
    i18nSubheaderVars: (data) => ({
      date: formatDate(data.meeting.date),
      time_of_day: t(data.meeting.time_of_day),
    }),
  },
};
