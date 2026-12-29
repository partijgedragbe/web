import {
  age,
  formatDate,
  isoDate,
  normaliseFraction,
  slugify,
} from "../../_config/_helpers.js";

const fullName = (member) => `${member.first_name} ${member.last_name}`;

// Replacements for the Eleventy filters currently used in member.webc.
// These are implemented locally because Eleventy filters are not
// automatically available as JavaScript imports in data files.

const date = formatDate;

const shortDate = (value) => {
  if (!value) return "";

  const dateObj = new Date(value);

  if (Number.isNaN(dateObj.getTime())) return "";

  const day = String(dateObj.getDate()).padStart(2, "0");
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const year = String(dateObj.getFullYear()).slice(-2);

  return `${day}/${month}/${year}`;
};

const limit = (array, amount) =>
  Array.isArray(array) ? array.slice(0, amount) : [];

const sortDate = (array, key, direction = "asc") => {
  if (!Array.isArray(array)) return [];

  return array.slice().sort((a, b) => {
    const aVal = a?.[key];
    const bVal = b?.[key];

    if (aVal == null) return 1;
    if (bVal == null) return -1;

    let compare;

    if (aVal instanceof Date && bVal instanceof Date) {
      compare = aVal - bVal;
    } else if (!isNaN(Date.parse(aVal)) && !isNaN(Date.parse(bVal))) {
      compare = new Date(aVal) - new Date(bVal);
    } else {
      compare = String(aVal).localeCompare(String(bVal));
    }

    return direction === "desc" ? -compare : compare;
  });
};

const asQuestioner = (questions) =>
  (Array.isArray(questions) ? questions : []).filter(
    (question) => !question.asRespondent,
  );

const countTopics = (questions, topics) => {
  if (!Array.isArray(questions)) return [];

  const topicCounts = {};

  for (const question of questions) {
    const title =
      question.topic_nl || (question.topics_nl || []).join(",") || "";

    const titleLower = title.toLowerCase();

    const matchedTopics = [];

    for (const [topic, data] of Object.entries(topics || {})) {
      for (const keyword of data.keywords || []) {
        if (titleLower.includes(keyword.toLowerCase())) {
          matchedTopics.push(topic);
          break;
        }
      }

      if (matchedTopics.length === 0) {
        for (const subKeywords of Object.values(data.subtopics || {})) {
          if (
            subKeywords.some((keyword) =>
              titleLower.includes(keyword.toLowerCase()),
            )
          ) {
            matchedTopics.push(topic);
            break;
          }
        }
      }
    }

    matchedTopics.forEach((topic) => {
      topicCounts[topic] = (topicCounts[topic] || 0) + 1;
    });
  }

  return Object.entries(topicCounts).sort((a, b) => b[1] - a[1]);
};

export default {
  eleventyComputed: {
    // Page metadata
    permalink: (data) =>
      `/members/${slugify(data.member.first_name)}-${slugify(
        data.member.last_name,
      )}/`,

    title: (data) =>
      `Kamerlid ${fullName(data.member)} (${normaliseFraction(
        data.member.fraction,
      )})`,

    header: (data) => fullName(data.member),

    breadcrumbLabel: (data) => fullName(data.member),

    description: (data) =>
      `Stemgedrag van ${fullName(data.member)}, parlementslid voor ${normaliseFraction(
        data.member.fraction,
      )}. Bekijk mondelinge vragen, stemmingen en ingediende dossiers.`,

    i18nHeaderVars: (data) => ({
      name: fullName(data.member),
    }),

    i18nSubheaderVars: (data) => ({
      name: fullName(data.member),
    }),

    // All member-specific presentation data.
    // Eleventy evaluates this against each individual page's data.

    memberView: (data) => {
      const member = data.member;

      if (!member) {
        throw new Error(`Missing member data for ${data.page?.url}`);
      }

      const fallback = "#95a5a6";

      const name = fullName(member);

      const slug = `${slugify(member.first_name)}-${slugify(member.last_name)}`;

      const fractionLabel = normaliseFraction(member.fraction);

      // Colors
      const colors = data.fractionColors?.[member.fraction] || {};

      const primary = colors.primary || fallback;
      const secondary = colors.secondary || fallback;

      const badgeStyle = `--bg: ${secondary}; background-color: ${secondary}; color: ${primary};`;

      // External source
      const dekamerUrl = `https://www.dekamer.be/kvvcr/showpage.cfm?section=/depute&language=nl&cfm=cvview54.cfm?key=${member.member_id}&lactivity=56`;

      // Structured data
      const personSchema = {
        "@context": "https://schema.org",
        "@type": "Person",
        name,
        givenName: member.first_name,
        familyName: member.last_name,
        url: `https://partijgedrag.be/members/${slug}/`,
        jobTitle: "Lid van de Kamer van Volksvertegenwoordigers",
        birthDate: member.date_of_birth
          ? isoDate(member.date_of_birth)
          : undefined,
        birthPlace: member.place_of_birth || "",
        memberOf: {
          "@type": "Organization",
          name: fractionLabel,
          url: `https://partijgedrag.be/fractions/${slugify(member.fraction)}/`,
        },
      };

      // Overview facts
      const languageLabel =
        {
          nl: "Nederlands",
          fr: "Frans",
        }[member.language] ?? "";

      const birthDate = member.date_of_birth
        ? `${date(member.date_of_birth)} (${age(member.date_of_birth)} jaar)`
        : "";

      const birthText = [member.place_of_birth, birthDate]
        .filter(Boolean)
        .join(", ");

      const functionList = (data.functions?.[name] || []).map((f) => ({
        text: f.function,
        muted: `(${date(f.start_date)} – ${
          f.end_date ? date(f.end_date) : "heden"
        })`,
      }));

      const facts = [
        {
          icon: "lucide:cake",
          label: "Geboren",
          values: [{ text: birthText }],
        },
        {
          icon: "lucide:vote",
          label: "Kieskring",
          values: [{ text: member.constituency }],
        },
        {
          icon: "lucide:languages",
          label: "Taal",
          values: [{ text: languageLabel }],
        },
        {
          icon: "lucide:calendar-1",
          label: "Lid sinds",
          values: [{ text: date(member.start_date) }],
        },
        {
          icon: "lucide:briefcase-business",
          label: "Functies",
          values: functionList,
        },
      ].filter(
        (fact) =>
          fact.values.length && fact.values.every((value) => value.text),
      );

      // Activity
      const plenaryAsked = asQuestioner(member.questions || []);

      const commissionAsked = asQuestioner(member.commissionQuestions || []);

      const propositionCount = (member.propositions || []).length;

      const questions = sortDate(plenaryAsked, "date", "desc").map(
        (question) => ({
          question,
          topic: countTopics([question], data.topics)?.[0]?.[0],
        }),
      );

      const hasQuestions = questions.length > 0;

      const hasPropositions = propositionCount > 0;

      const recentPropositions = sortDate(
        member.propositions || [],
        "date",
        "desc",
      );

      // Votes
      const votes = member.votes || [];

      const allVotes = data.votes?.votes ?? [];

      const totalVotes = allVotes.length;

      console.log("VOTES DEBUG:", {
        votes: data.votes.length,
        votesType: typeof data.votes,
        nestedVotes: data.votes?.votes.length,
        nestedVotesIsArray: Array.isArray(data.votes?.votes),
      });
      const attendancePct = Math.floor((member.attendance ?? 0) * 100);

      const normalizedPct = Math.floor(
        (member.normalizedAttendance ?? 0) * 100,
      );

      const voteLabels = {
        yes: "ja",
        no: "nee",
        abstain: "onthouding",
      };

      const voteCounts = votes.reduce((acc, vote) => {
        acc[vote.vote] = (acc[vote.vote] || 0) + 1;
        return acc;
      }, {});

      const outlierCount = votes.filter((vote) => vote.outlier).length;

      const outlierPct = votes.length ? (outlierCount / votes.length) * 100 : 0;

      const agreementText =
        (100 - outlierPct).toLocaleString("nl-BE", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }) + "%";

      const voteRows = limit(sortDate(votes, "date", "desc"), 10).map(
        (vote) => ({
          date: vote.date,
          shortDate: shortDate(vote.date),
          title: vote.title_nl,
          href: `https://kamerlens.be/votes/${vote.session_id}${vote.meeting_id}-${vote.vote_id}/`,
          dotClass: `vote-dot ${vote.vote}`,
          label: voteLabels[vote.vote] ?? vote.vote,
          outlier: !!vote.outlier,
        }),
      );

      const voteIntro = `Laatste ${voteRows.length} van ${votes.length} stemmingen van ${name} in de plenaire vergadering.`;

      // Commissions
      const commissionBadges = (member.commissions || [])
        .map((commission) => ({
          name: data.commissionsMetadata?.[commission.commission]?.name ?? "",
        }))
        .filter((commission) => commission.name);

      // Return everything required by member.webc
      return {
        member,
        name,
        fractionLabel,
        badgeStyle,
        dekamerUrl,
        personSchema,

        languageLabel,
        birthDate,
        birthText,
        functionList,
        facts,

        plenaryAsked,
        commissionAsked,
        propositionCount,
        questions,
        hasQuestions,
        hasPropositions,
        recentPropositions,

        votes,
        totalVotes,
        attendancePct,
        normalizedPct,
        voteCounts,
        outlierCount,
        agreementText,
        voteRows,
        voteIntro,

        commissionBadges,
      };
    },
  },
};
