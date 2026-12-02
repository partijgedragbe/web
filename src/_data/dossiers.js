import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { readParquets, withParquets } from "./lib/duckdb.js";
import {
  formatDate,
  isoDate,
  normaliseFraction,
  slugify,
} from "../_config/_helpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fractionColors = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fractionColors.json"), "utf-8"),
);

const FILES = {
  dossiers: "src/data/sessions/56/dossiers/dossiers.parquet",
  subdocuments: "src/data/sessions/56/dossiers/subdocuments.parquet",
  members: "src/data/members.parquet",
  votes: "src/data/sessions/56/plenary/votes.parquet",
  dossiersSummaryContent: "src/data/summaries/dossier_content.parquet",
  dossiersArgumentsContent: "src/data/summaries/dossier_arguments.parquet",
};

// Normalise ids so "0003", 3 and 3n all produce the same key.
const normId = (v) => String(v).replace(/^0+(?=\d)/, "");

// Inline badge style for a fraction (same look as the badgeStyle helper
// used in the templates). Tries the exact name first, then lowercase.
const badgeStyleFor = (fraction) => {
  const c = fractionColors[fraction] ??
    fractionColors[String(fraction).trim().toLowerCase()] ?? {};
  const primary = c.primary || "#95a5a6";
  const secondary = c.secondary || "#95a5a6";
  return `--bg: ${secondary}; background-color: ${secondary}; color: ${primary};`;
};

const parseAuthors = (raw, fractionLookup) =>
  (raw || "").split(",")
    .map((a) => a.trim())
    .filter(Boolean)
    .map((name) => ({
      name,
      fraction: (fractionLookup[name] ?? "Unknown").trim(),
    }));

const parseMembers = (raw, fractionLookup) =>
  (raw || "").split(",")
    .map((a) => a.trim())
    .filter(Boolean)
    .map((name) => ({
      name,
      fraction: (fractionLookup[name] ?? "Unknown").trim(),
    }));

const buildVotesByFraction = (yesRaw, noRaw, abstainRaw, fractionLookup) => {
  const result = {};
  const add = (raw, option) =>
    (raw || "").split(",").map((a) => a.trim()).filter(Boolean).forEach(
      (name) => {
        const fraction = (fractionLookup[name] ?? "Unknown").trim();
        if (!result[fraction]) result[fraction] = { yes: 0, no: 0, abstain: 0 };
        result[fraction][option]++;
      },
    );
  add(yesRaw, "yes");
  add(noRaw, "no");
  add(abstainRaw, "abstain");
  return result;
};
const SPECIAL_AUTHORS = [
  "government",
  "Commission/Commissie (AUTEUR)",
  "Sénat/Senaat (AUTEUR)",
];

const DECIDED_STATUSES = ["Aangenomen", "Verworpen"];

const enrich = (d) => {
  const sessionId = String(d.session_id);
  const id4 = String(d.dossier_id).padStart(4, "0");
  const documentId = "56K" + id4;

  // one badge per fraction, skipping government/commission/senate
  const seen = new Set();
  const submitters = [];
  for (const author of d.authors) {
    if (SPECIAL_AUTHORS.includes(author.name) || seen.has(author.fraction)) {
      continue;
    }
    seen.add(author.fraction);
    submitters.push({
      fraction: author.fraction,
      href: `/fractions/${slugify(author.fraction)}/`,
      label: normaliseFraction(author.fraction),
      style: badgeStyleFor(author.fraction),
    });
  }

  const submissionDate = formatDate(d.submission_date);
  const voteDate = d.vote_date ? formatDate(d.vote_date) : "";
  const decided = DECIDED_STATUSES.includes(d.status);
  const statusLine = `${decided ? d.status : ""} ${voteDate}`.trim();

  // Overview facts rendered by <x-facts>
  const facts = [
    {
      icon: "lucide:file-text",
      label: "Document",
      values: [{ text: documentId }],
    },
    {
      icon: "lucide:users",
      label: "Ingediend door",
      values: submitters.map((s) => ({
        text: s.label,
        href: s.href,
        style: s.style,
      })),
    },
    {
      icon: "lucide:calendar",
      label: "Ingediend op",
      values: [{ text: submissionDate }],
    },
    {
      icon: "lucide:vote",
      label: "Status",
      values: [{ text: statusLine }],
    },
  ].filter((f) => f.values.length && f.values.every((v) => v.text));

  const pagefindTitle =
    `Dossier ingediend op ${submissionDate} (${documentId})`;

  const withCls = (items, cls) =>
    (items || []).map((item) => ({ ...item, cls }));

  const args = d.arguments;
  const argumentSections = args?.arguments_pro?.length
    ? [
      {
        title: "Argumenten voor",
        items: withCls(args.arguments_pro, "pro"),
      },
      {
        title: "Argumenten tegen",
        items: withCls(args.arguments_contra, "contra"),
      },
      {
        title: "Additionele bedenkingen",
        items: withCls(args.arguments_neutral, "technical"),
      },
    ]
    : [];

  const vote = d.plenaryVote;

  const fractionRows = Object.entries(vote?.votes_by_fraction || {}).map(
    ([fraction, c]) => {
      const yes = Number(c.yes), no = Number(c.no), abstain = Number(c.abstain);
      const total = yes + no + abstain;
      const pct = (n) => (total ? ((n / total) * 100).toFixed(1) : "0.0");
      return {
        fraction,
        segments: [
          { cls: "on-positive", pct: pct(yes), show: yes > 0 },
          { cls: "on-negative", pct: pct(no), show: no > 0 },
          { cls: "on-neutral", pct: pct(abstain), show: abstain > 0 },
        ],
      };
    },
  );

  const memberRow = (member, cls, label, linkFraction) => ({
    member,
    cls,
    label,
    linkFraction,
    fractionHref: `/fractions/${slugify(member.fraction)}/`,
    memberHref: `/members/${slugify(member.name)}/`,
  });
  const memberRows = vote
    ? [
      ...(vote.yes_members || []).map((m) => memberRow(m, "yes", "ja", false)),
      ...(vote.no_members || []).map((m) => memberRow(m, "no", "nee", true)),
      ...(vote.abstain_members || []).map((m) =>
        memberRow(m, "abstain", "onthouding", true)
      ),
    ]
    : [];

  return {
    ...d,
    sessionId,
    documentId,
    sourceUrl:
      `https://www.dekamer.be/kvvcr/showpage.cfm?section=/flwb&language=nl&cfm=/site/wwwcfm/flwb/flwbn.cfm?lang=N&legislat=${sessionId}&dossierID=${d.dossier_id}`,
    submitters,
    submissionDate,
    voteDate,
    statusLine,
    facts,
    pagefindTitle,
    // the dossier has a recorded vote date (may exist without vote details)
    hasVoteDate: Boolean(d.vote_date),
    // the vote details were actually found in votes.parquet
    hasVote: Boolean(vote),
    argumentSections,
    fractionRows,
    memberRows,
    schema: {
      "@context": "https://schema.org",
      "@type": "Legislation",
      name: d.summarizedTitle || d.title,
      legislationIdentifier: documentId,
      description: d.summarizedDescription || d.summary || "",
      datePublished: isoDate(d.submission_date),
      inLanguage: "nl",
      url:
        `https://partijgedrag.be/sessions/${sessionId}/dossiers/${d.dossier_id}/`,
      legislationJurisdiction: {
        "@type": "GovernmentOrganization",
        name: "Belgische Kamer van Volksvertegenwoordigers",
        url: "https://www.dekamer.be",
      },
    },
  };
};

// Logs decided dossiers that have a vote date but no matching vote row,
// so key mismatches between votes.parquet and subdocuments.parquet show up.
const warnIfMissingVote = (d) => {
  if (d.vote_date && !d.plenaryVote) {
    console.warn(
      `[dossiers] no plenary vote for dossier ${d.dossier_id} (${d.status}, ${d.vote_date}); subdoc ids: ${
        d.subdocuments.map((s) => s.id).join(",")
      }`,
    );
  }
  return d;
};

export default async function () {
  return withParquets({
    context: "dossiers",
    requiredFiles: Object.values(FILES),
    fallback: { dossiers: [] },
    loader: async (connection) => {
      const {
        dossiers: dossiersRows,
        subdocuments: subdocumentsRows,
        members: membersRows,
        votes: votesRows,
        dossiersSummaryContent: summaryRows,
        dossiersArgumentsContent: argumentsRows,
      } = await readParquets(connection, FILES);

      const session56Members = membersRows.filter(
        (row) => String(row[1]) === "56",
      );

      const fractionLookup = Object.fromEntries(
        session56Members.map((r) => [`${r[2]} ${r[3]}`, r[8]]),
      );

      // votes.parquet schema unchanged
      const votesByDossierAndDoc = {};
      votesRows.forEach((row) => {
        const docIdMatch = String(row[13]).match(/(\d+)$/);
        if (!docIdMatch) return;
        const key = `${normId(row[12])}_${normId(docIdMatch[1])}`;
        if (!votesByDossierAndDoc[key]) votesByDossierAndDoc[key] = [];

        votesByDossierAndDoc[key].push({
          vote_id: row[0],
          session_id: row[1],
          meeting_id: row[2],
          date: row[3],
          title_nl: row[4],
          title_fr: row[5],
          yes_count: row[6],
          no_count: row[7],
          abstain_count: row[8],
          yes_members: parseMembers(row[9], fractionLookup),
          no_members: parseMembers(row[10], fractionLookup),
          abstain_members: parseMembers(row[11], fractionLookup),
          dossier_id: row[12],
          document_id: row[13],
          votes_by_fraction: buildVotesByFraction(
            row[9],
            row[10],
            row[11],
            fractionLookup,
          ),
        });
      });

      // subdocuments.parquet: 0 session_id, 1 dossier_id, 2 id, 3 document_date,
      // 4 circulation_date, 5 type, 6 reading_phase, 7 authors, 8 file_url
      const subdocumentsByDossier = {};
      subdocumentsRows.forEach((row) => {
        const dossierId = row[1];
        if (!subdocumentsByDossier[dossierId]) {
          subdocumentsByDossier[dossierId] = [];
        }
        subdocumentsByDossier[dossierId].push({
          id: row[2],
          date: row[3],
          circulationDate: row[4],
          type: row[5],
          readingPhase: row[6],
          authors: parseAuthors(row[7], fractionLookup),
          fileUrl: row[8],
          votes:
            votesByDossierAndDoc[`${normId(dossierId)}_${normId(row[2])}`] ??
              [],
        });
      });

      const summaryByDossier = Object.fromEntries(
        summaryRows.map((r) => [r[6], r[1]]),
      );

      const titleByDossier = Object.fromEntries(
        summaryRows.map((r) => [r[6], r[3]]),
      );

      const descriptionByDossier = Object.fromEntries(
        summaryRows.map((r) => [r[6], r[4]]),
      );

      const groupArgumentsByFraction = (args) => {
        if (!args) return args;
        const grouped = {};
        for (const arg of args) {
          const key = arg.parties;
          if (!grouped[key]) grouped[key] = { fractions: key, arguments: [] };
          grouped[key].arguments.push(arg.argument);
        }
        return Object.values(grouped);
      };

      const argumentsByDossier = Object.fromEntries(
        argumentsRows.map((r) => {
          try {
            return [r[3], JSON.parse(r[1])];
          } catch {
            return [r[3], null];
          }
        }),
      );

      // dossiers.parquet: 0 session_id, 1 dossier_id, 2 last_updated, 3 title,
      // 4 authors, 5 procedure_type, 6 urgency_requested, 7 submission_date,
      // 8 end_date, 9 vote_date, 10 document_type, 11 status,
      // 12 latest_adopted_text_url, 13 latest_report_url,
      // 14 eurovoc_main_descriptor, 15 eurovoc_descriptors, 16 original_text_url
      const dossiers = dossiersRows.map((row) => {
        const subdocs = subdocumentsByDossier[row[1]] ?? [];
        const voteDate = row[9];
        const status = row[11];

        const voteMatchesStatusAndDate = (vote) => {
          if (!vote) return false;
          if (voteDate && vote.date !== voteDate) return false;
          const passed = status === "Aangenomen";
          if (passed) return vote.yes_count > vote.no_count;
          if (status === "Verworpen") return vote.no_count >= vote.yes_count;
          return true;
        };

        let plenaryVote = null;

        const acceptedTypes = [
          "AangenomenTekst",
          "ArtikelenBijEersteStemmingAangenomen",
          "VoorstelReglement",
        ];

        for (const type of acceptedTypes) {
          const matchingDocs = subdocs.filter((s) => s.type === type);
          for (const doc of matchingDocs) {
            const vote = doc.votes.find(voteMatchesStatusAndDate) ??
              doc.votes[0] ??
              null;
            if (vote) {
              plenaryVote = vote;
              break;
            }
          }
          if (plenaryVote) break;
        }

        if (!plenaryVote) {
          plenaryVote = subdocs
            .flatMap((s) => s.votes)
            .filter(voteMatchesStatusAndDate)
            .sort((a, b) => String(b.vote_id).localeCompare(String(a.vote_id)))
            .at(0) ?? null;
        }

        if (!plenaryVote) {
          plenaryVote = subdocs
            .flatMap((s) => s.votes)
            .sort((a, b) => String(b.vote_id).localeCompare(String(a.vote_id)))
            .at(0) ?? null;
        }

        return {
          session_id: row[0],
          dossier_id: row[1],
          last_updated: row[2],
          title: row[3],
          authors: parseAuthors(row[4], fractionLookup),
          procedure_type: row[5],
          urgency_requested: row[6],
          submission_date: row[7],
          end_date: row[8],
          vote_date: row[9],
          document_type: row[10],
          status: row[11],
          latest_adopted_text_url: row[12],
          latest_report_url: row[13],
          eurovoc_main_descriptor: row[14],
          eurovoc_descriptors: row[15]
            ? row[15].split(",").map((d) => d.trim()).filter(Boolean)
            : [],
          original_text_url: row[16],
          subdocuments: subdocs,
          summary: summaryByDossier[row[1]] ?? null,
          summarizedTitle: titleByDossier[row[1]] ?? null,
          summarizedDescription: descriptionByDossier[row[1]] ?? null,
          arguments: argumentsByDossier[row[1]]
            ? {
              ...argumentsByDossier[row[1]],
              arguments_pro: groupArgumentsByFraction(
                argumentsByDossier[row[1]].arguments_pro,
              ),
              arguments_contra: groupArgumentsByFraction(
                argumentsByDossier[row[1]].arguments_contra,
              ),
              arguments_neutral: groupArgumentsByFraction(
                argumentsByDossier[row[1]].arguments_neutral,
              ),
            }
            : null,
          plenaryVote,
        };
      })
        .filter((d) => DECIDED_STATUSES.includes(d.status))
        .map(warnIfMissingVote)
        .map(enrich);

      return { dossiers };
    },
  });
}
