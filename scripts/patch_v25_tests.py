import re
def sub(path, pairs):
    s=open(path).read()
    for a,b in pairs:
        if a not in s:
            print("MISS", path, a[:60])
        s=s.replace(a,b)
    open(path,'w').write(s)

p='src/game/editor.ts'
s=open(p).read()
s=s.replace("export const EDITOR_CODE_PREFIX = 'VLM2-';\n/** v2.5: compressed level code. Also accepts legacy VLM2- codes when decoding. */\nexport const EDITOR_CODE_PREFIX_V3 = 'VLM3-';",
"export const EDITOR_CODE_PREFIX = 'VLM3-';\n/** v2.5: compressed level code. Also accepts legacy VLM2- codes when decoding. */\nexport const EDITOR_CODE_PREFIX_V3 = 'VLM3-';\nexport const EDITOR_CODE_PREFIX_V2 = 'VLM2-';")
s=s.replace("    if (text.startsWith(EDITOR_CODE_PREFIX)) {\n      const raw = JSON.parse(b64decode(text.slice(EDITOR_CODE_PREFIX.length))) as SharePayload;\n      return levelFromPayload(raw);\n    }","    if (text.startsWith(EDITOR_CODE_PREFIX_V2)) {\n      const raw = JSON.parse(b64decode(text.slice(EDITOR_CODE_PREFIX_V2.length))) as SharePayload;\n      return levelFromPayload(raw);\n    }")
s=s.replace("    } else if (text.startsWith(EDITOR_CODE_PREFIX)) {\n      raw = JSON.parse(b64decode(text.slice(EDITOR_CODE_PREFIX.length))) as SharePayload;\n    } else return null;","    } else if (text.startsWith(EDITOR_CODE_PREFIX_V2)) {\n      raw = JSON.parse(b64decode(text.slice(EDITOR_CODE_PREFIX_V2.length))) as SharePayload;\n    } else return null;")
open(p,'w').write(s)

sub('tests/campaign.test.ts',[
 ("expect(CAMPAIGN_LEVELS).toHaveLength(41);","expect(CAMPAIGN_LEVELS).toHaveLength(45);"),
 ("size).toBe(41);","size).toBe(45);"),
 ("Array.from({ length: 41 }","Array.from({ length: 45 }"),
 ("expect(new Set(ids).size).toBe(41);","expect(new Set(ids).size).toBe(45);"),
])
sub('tests/content.test.ts',[
 ("expect(TRACK_IDS).toHaveLength(48);","expect(TRACK_IDS).toHaveLength(53);"),
 ("expect(campaignTracks.size).toBe(41);","expect(campaignTracks.size).toBe(45);"),
 ("expect(WORLDS).toHaveLength(10);","expect(WORLDS).toHaveLength(11);"),
 ("w.name)).size).toBe(10);","w.name)).size).toBe(11);"),
 ("w.art)).size).toBe(10);","w.art)).size).toBe(11);"),
 ("w.sky[0])).size).toBe(10);","w.sky[0])).size).toBe(11);"),
 ("expect(ACHIEVEMENTS.length).toBe(63);","expect(ACHIEVEMENTS.length).toBe(69);"),
 ("expect(COSMETICS.length).toBe(54);","expect(COSMETICS.length).toBe(62);"),
])
sub('tests/save.test.ts',[
 ("expect(ACHIEVEMENTS).toHaveLength(63);","expect(ACHIEVEMENTS).toHaveLength(69);"),
 ("size).toBe(63);","size).toBe(69);"),
 ("expect(COSMETICS).toHaveLength(54);","expect(COSMETICS).toHaveLength(62);"),
 ("size).toBe(54);","size).toBe(62);"),
 ("    full.stats.museumVisits = 1;","    full.stats.museumVisits = 1;\n    full.stats.glassBroken = 10;\n    full.stats.echoWon = 1;\n    full.stats.defisPlayed = 3;\n    full.stats.defisBeaten = 1;\n    full.stats.vlm3Shared = 1;"),
])
sub('tests/v11.test.ts',[
 ("expect(BOSSES).toHaveLength(6);","expect(BOSSES).toHaveLength(7);"),
 ("expect(worlds).toHaveLength(10);","expect(worlds).toHaveLength(11);"),
])
sub('tests/v20.test.ts',[
 ("expect(WORLDS).toHaveLength(10);","expect(WORLDS).toHaveLength(11);"),
 ("expect(Object.keys(TRACKS)).toHaveLength(48);","expect(Object.keys(TRACKS)).toHaveLength(53);"),
 ("expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(41);","expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(45);"),
 ("expect(ACHIEVEMENTS).toHaveLength(63);","expect(ACHIEVEMENTS).toHaveLength(69);"),
 ("expect(COSMETICS).toHaveLength(54);","expect(COSMETICS).toHaveLength(62);"),
 ("    for (const id of ['l38', 'l39', 'l40', 'l41']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };\n    const ctx3 = makeContext(save);\n    expect(ctx3.completed).toBe(41);\n    expect(ctx3.fragments).toBe(123);\n    expect(ctx3.stars).toBe(123);",
  "    for (const id of ['l38', 'l39', 'l40', 'l41', 'l42', 'l43', 'l44', 'l45']) save.levels[id] = { ...emptyLevelRecord(), completed: true, stars: 3, fragmentsMask: 7 };\n    const ctx3 = makeContext(save);\n    expect(ctx3.completed).toBe(45);\n    expect(ctx3.fragments).toBe(135);\n    expect(ctx3.stars).toBe(135);"),
 ("expect(CAMPAIGN_LEVELS).toHaveLength(41);","expect(CAMPAIGN_LEVELS).toHaveLength(45);"),
])
sub('tests/v21.test.ts',[
 ("expect(WORLDS).toHaveLength(10);","expect(WORLDS).toHaveLength(11);"),
 ("expect(Object.keys(TRACKS)).toHaveLength(48);","expect(Object.keys(TRACKS)).toHaveLength(53);"),
 ("expect(CAMPAIGN_LEVELS).toHaveLength(41);","expect(CAMPAIGN_LEVELS).toHaveLength(45);"),
 ("expect(CAMPAIGN_LEVELS.length * 3).toBe(123);","expect(CAMPAIGN_LEVELS.length * 3).toBe(135);"),
 ("expect(ACHIEVEMENT_MAP.shards_all.target).toBe(123);","expect(ACHIEVEMENT_MAP.shards_all.target).toBe(135);"),
 ("expect(ACHIEVEMENT_MAP.stars_all.target).toBe(123);","expect(ACHIEVEMENT_MAP.stars_all.target).toBe(135);"),
 ("expect(ACHIEVEMENT_MAP.all_levels.target).toBe(41);","expect(ACHIEVEMENT_MAP.all_levels.target).toBe(45);"),
 ("expect(BOSSES).toHaveLength(6);","expect(BOSSES).toHaveLength(7);"),
 ("expect(ACHIEVEMENTS).toHaveLength(63);","expect(ACHIEVEMENTS).toHaveLength(69);"),
 ("expect(COSMETICS).toHaveLength(54);","expect(COSMETICS).toHaveLength(62);"),
])
sub('tests/v22.test.ts',[
 ("expect(CAMPAIGN_LEVELS).toHaveLength(41);","expect(CAMPAIGN_LEVELS).toHaveLength(45);"),
 ("expect(WORLDS).toHaveLength(10);","expect(WORLDS).toHaveLength(11);"),
 ("expect(Object.keys(TRACKS)).toHaveLength(48);","expect(Object.keys(TRACKS)).toHaveLength(53);"),
 ("expect(BOSSES).toHaveLength(6);","expect(BOSSES).toHaveLength(7);"),
 ("expect(ACHIEVEMENTS).toHaveLength(63);","expect(ACHIEVEMENTS).toHaveLength(69);"),
 ("expect(COSMETICS).toHaveLength(54);","expect(COSMETICS).toHaveLength(62);"),
])
sub('tests/v23.test.ts',[
 ("expect(CAMPAIGN_LEVELS).toHaveLength(41);","expect(CAMPAIGN_LEVELS).toHaveLength(45);"),
 ("expect(COSMETICS).toHaveLength(54);","expect(COSMETICS).toHaveLength(62);"),
 ("expect(ACHIEVEMENTS).toHaveLength(63);","expect(ACHIEVEMENTS).toHaveLength(69);"),
 ("expect(WORLD_CONCEPTS).toHaveLength(10);","expect(WORLD_CONCEPTS).toHaveLength(11);"),
 ("expect(GUARDIAN_CONCEPTS).toHaveLength(6);","expect(GUARDIAN_CONCEPTS).toHaveLength(7);"),
 ("expect(CONCEPT_BOOK).toHaveLength(16);","expect(CONCEPT_BOOK).toHaveLength(18);"),
 ("expect(MUSEUM_TRACKS).toHaveLength(48);","expect(MUSEUM_TRACKS).toHaveLength(53);"),
 ("expect(MUSEUM_TRACKS.length).toBe(48);","expect(MUSEUM_TRACKS.length).toBe(53);"),
])
sub('tests/v24.test.ts',[
 ("expect(CAMPAIGN_LEVELS).toHaveLength(41);","expect(CAMPAIGN_LEVELS).toHaveLength(45);"),
 ("expect(WORLDS).toHaveLength(10);","expect(WORLDS).toHaveLength(11);"),
 ("expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4]);","expect(WORLD_SIZE).toEqual([4, 4, 4, 4, 5, 6, 2, 4, 4, 4, 4]);"),
 ("expect(Object.keys(TRACKS)).toHaveLength(48);","expect(Object.keys(TRACKS)).toHaveLength(53);"),
 ("expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(41);","expect(new Set(CAMPAIGN_LEVELS.map((l) => l.trackId)).size).toBe(45);"),
 ("expect(BOSSES).toHaveLength(6);","expect(BOSSES).toHaveLength(7);"),
 ("expect(custom.startsWith('VLM2-')).toBe(true);","expect(custom.startsWith('VLM3-')).toBe(true);"),
 ("expect(COSMETICS).toHaveLength(54);","expect(COSMETICS).toHaveLength(62);"),
 ("expect(ACHIEVEMENTS).toHaveLength(63);","expect(ACHIEVEMENTS).toHaveLength(69);"),
 ("expect(WORLD_CONCEPTS).toHaveLength(10);","expect(WORLD_CONCEPTS).toHaveLength(11);"),
 ("expect(GUARDIAN_CONCEPTS).toHaveLength(6);","expect(GUARDIAN_CONCEPTS).toHaveLength(7);"),
 ("expect(MUSEUM_TRACKS).toHaveLength(48);","expect(MUSEUM_TRACKS).toHaveLength(53);"),
 ("expect(ACHIEVEMENT_MAP.all_levels.target).toBe(41);","expect(ACHIEVEMENT_MAP.all_levels.target).toBe(45);"),
 ("expect(ACHIEVEMENT_MAP.shards_all.target).toBe(123);","expect(ACHIEVEMENT_MAP.shards_all.target).toBe(135);"),
 ("expect(ACHIEVEMENT_MAP.stars_all.target).toBe(123);","expect(ACHIEVEMENT_MAP.stars_all.target).toBe(135);"),
])
print("done")
