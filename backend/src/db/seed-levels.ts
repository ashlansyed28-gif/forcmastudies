import { and, asc, eq } from "drizzle-orm";
import { db, tracks, subjects, topics, worlds, levels } from "./index";
import {
  LEVEL_ECONOMY_DEFAULTS,
  WORLD_THEMES,
  buildLevelConfig,
} from "../lib/games/levels-config";

export async function seedWorldsAndLevels(options: { sampleOnly?: boolean } = {}) {
  const allTracks = await db.select().from(tracks).orderBy(asc(tracks.id));
  let worldsCreated = 0;
  let levelsCreated = 0;

  for (const track of allTracks) {
    const trackSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.trackId, track.id))
      .orderBy(asc(subjects.semester), asc(subjects.orderIndex), asc(subjects.id));

    const targetSubjects = options.sampleOnly
      ? trackSubjects.slice(0, 2)
      : trackSubjects;

    for (let idx = 0; idx < targetSubjects.length; idx++) {
      const subj = targetSubjects[idx];
      const theme = WORLD_THEMES[idx % WORLD_THEMES.length];
      const worldOrder = idx + 1;
      const unlockMinStars =
        worldOrder === 1 ? 0 : LEVEL_ECONOMY_DEFAULTS.worldUnlockStarsStep;
      const worldSlug = `${track.slug}-${subj.slug}-world`;

      let [existingWorld] = await db
        .select()
        .from(worlds)
        .where(eq(worlds.subjectId, subj.id))
        .limit(1);

      if (!existingWorld) {
        const [inserted] = await db
          .insert(worlds)
          .values({
            trackId: track.id,
            subjectId: subj.id,
            slug: worldSlug,
            title: subj.name,
            description:
              subj.syllabusSummary ||
              subj.description ||
              `Master ${subj.name} across 20 progressive levels & boss battles.`,
            themeGradient: theme.gradient,
            accentColor: theme.accent,
            orderIndex: worldOrder,
            unlockMinStars,
            skipXpCost: LEVEL_ECONOMY_DEFAULTS.worldSkipXpCost + idx * 20,
          })
          .returning();
        existingWorld = inserted;
        worldsCreated += 1;
      }

      const subjTopics = await db
        .select()
        .from(topics)
        .where(eq(topics.subjectId, subj.id))
        .orderBy(asc(topics.orderIndex), asc(topics.id));

      for (let lvlNum = 1; lvlNum <= 20; lvlNum++) {
        const [existingLevel] = await db
          .select({ id: levels.id })
          .from(levels)
          .where(
            and(
              eq(levels.worldId, existingWorld.id),
              eq(levels.levelNumber, lvlNum)
            )
          )
          .limit(1);

        if (existingLevel) continue;

        const { mode, isMiniBoss, isBoss, config } = buildLevelConfig(lvlNum);
        const mappedTopic =
          subjTopics.length > 0
            ? subjTopics[(lvlNum - 1) % subjTopics.length]
            : null;

        const title = isBoss
          ? lvlNum === 20
            ? `${subj.name} Grand Boss`
            : `Mid-World Boss: ${mappedTopic?.name || subj.name}`
          : isMiniBoss
            ? `Mini-Boss Arena #${lvlNum}`
            : mappedTopic
              ? `Lv ${lvlNum}: ${mappedTopic.name}`
              : `Level ${lvlNum}`;

        await db.insert(levels).values({
          worldId: existingWorld.id,
          trackId: track.id,
          levelNumber: lvlNum,
          title: title.slice(0, 90),
          topicId: mappedTopic?.id ?? null,
          mode,
          isMiniBoss,
          isBoss,
          configJson: config,
        });
        levelsCreated += 1;
      }
    }
  }

  return { worldsCreated, levelsCreated, mode: options.sampleOnly ? "sample" : "all" };
}

if (process.argv[1]?.endsWith("seed-levels.ts")) {
  const sampleOnly = process.argv.includes("--sample");
  seedWorldsAndLevels({ sampleOnly })
    .then((res) => {
      console.log("Worlds & Levels seed complete:", JSON.stringify(res));
      process.exit(0);
    })
    .catch((err) => {
      console.error("Levels seed failed:", err);
      process.exit(1);
    });
}
