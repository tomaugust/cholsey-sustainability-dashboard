/** The generated sentences on the home and topic pages (ADR-0020). They follow
 * the data: a changed figure changes the wording, never the other way round. */
import { relationPhrase, relationTo, type Relation } from "./compare";
import { dataset, getLatest, getReferenceRows, areaCodesByRole } from "./data";
import type { Dataset } from "./data";
import { changes, changeWords } from "./plain";
import type { Story } from "./types";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs: string[]) =>
  xs.length < 2
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

/** How Cholsey's latest figure relates to the district and England. */
export function relations(
  metricId: string,
  ds: Dataset = dataset,
  factual = false,
): Array<{ name: string; relation: Relation }> {
  const def = ds.config.metrics[metricId];
  const row = getLatest(metricId, areaCodesByRole("subject", ds)[0], ds);
  const { district, national } = getReferenceRows(metricId, ds);
  return [district, national]
    .filter((r) => r !== undefined)
    .map((r) => ({
      name: r.area_name,
      relation: relationTo(row, r, def, factual),
    }));
}

/** "Better than England and similar to South Oxfordshire." */
export function verdictLine(metricId: string, ds: Dataset = dataset): string {
  const items = relations(metricId, ds);
  return items.length
    ? `${cap(relationPhrase(items))}.`
    : "No district or national figure is available.";
}

/** A supporting metric's comparison, always as plain higher/lower. */
export function supportLine(metricId: string, ds: Dataset = dataset): string {
  if (!getLatest(metricId, areaCodesByRole("subject", ds)[0], ds)) return "";
  const items = relations(metricId, ds, true);
  if (!items.length) return "";
  const phrase = relationPhrase(items);
  const isChange =
    ds.config.metrics[metricId].plain.rule === "change_since_first";
  return `${isChange ? "Use is now " : ""}${isChange ? phrase : cap(phrase)}.`;
}

function groupBy(ids: string[], key: (id: string) => string) {
  const groups = new Map<string, string[]>();
  for (const id of ids)
    groups.set(key(id), [...(groups.get(key(id)) ?? []), id]);
  return [...groups];
}

/** One sentence per story for the top of the home page. */
export function storySentence(story: Story, ds: Dataset = dataset): string {
  const def = (id: string) => ds.config.metrics[id];
  const cholsey = areaCodesByRole("subject", ds)[0];

  if (story.metrics.every((m) => def(m).plain.rule === "change_since_first")) {
    const parts = groupBy(
      story.metrics.filter((m) => changes(m, ds).has(cholsey)),
      (m) =>
        changeWords(changes(m, ds).get(cholsey)!.pct).replace(/^\d+% /, ""),
    ).map(([dir, ids]) => {
      const nouns = list(ids.map((m) => def(m).plain.noun));
      return dir === "no change" ? `about as much ${nouns}` : `${dir} ${nouns}`;
    });
    if (!parts.length) return "";
    const same = parts.length === 1 && parts[0].startsWith("about as much");
    return `Homes here use ${list(parts)} ${same ? "as" : "than"} they used to.`;
  }

  const weak = story.metrics.every(
    (m) => (def(m).reliability ?? "normal") !== "normal",
  );
  if (weak) {
    const AMOUNT: Partial<Record<Relation, [string, string]>> = {
      higher: ["more", "than"],
      lower: ["less", "than"],
      similar: ["about as much", "as"],
    };
    const parts = groupBy(story.metrics, (m) =>
      relations(m, ds)
        .map((r) => r.relation)
        .join("|"),
    ).flatMap(([, ids]) => {
      const nouns = list(ids.map((m) => def(m).plain.noun));
      const byRelation = groupBy(
        relations(ids[0], ds).map((r) => `${r.relation}:${r.name}`),
        (k) => k.split(":")[0],
      );
      return byRelation.flatMap(([rel, keys]) => {
        const words = AMOUNT[rel as Relation];
        if (!words) return [];
        const names = list(keys.map((k) => k.split(":")[1]));
        return [`${words[0]} ${nouns} ${words[1]} ${names}`];
      });
    });
    return parts.length ? `It has ${list(parts)}.` : "";
  }

  const STANDING: Partial<Record<Relation, string>> = {
    better: "ahead of",
    similar: "level with",
    worse: "behind",
    higher: "higher than",
    lower: "lower than",
  };
  const parts = groupBy(
    story.metrics,
    (m) =>
      relations(m, ds).find(
        (r) => r.name === ds.areas[areaCodesByRole("national", ds)[0]]?.name,
      )?.relation ?? "not_rated",
  ).flatMap(([rel, ids]) => {
    const words = STANDING[rel as Relation];
    if (!words) return [];
    const things = list(ids.map((m) => def(m).short_label.toLowerCase()));
    return [`${words} England on ${things}`];
  });
  return parts.length ? `Cholsey is ${list(parts)}.` : "";
}
