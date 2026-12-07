import { Player } from "@minecraft/server";
import { assertSelection } from "@modules/assert.js";
import { Biome, BiomeChanges } from "@modules/biome_data.js";
import { Jobs } from "@modules/jobs.js";
import { PlayerUtil } from "@modules/player_util.js";
import { RawText, regionIterateBlocks, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "setbiome",
    aliases: ["replacebiome"],
    permission: "worldedit.biome.set",
    description: "commands.wedit:setbiome.description",
    usage: [{ name: "biome", type: Biome }, { flag: "p" }],
});

const users: Player[] = [];
export const setbiomeCommand = registerCommand(registerInformation, function* (session, args) {
    let changeCount = 0;
    const player = session.player;
    const biome = args.biome.getId();
    const biomeChanges = new BiomeChanges(player.dimension);

    yield* Jobs.run(session, 1, function* () {
        if (args.p) {
            yield* biomeChanges.setBiome(PlayerUtil.getBlockLocation(player), biome);
            yield* biomeChanges.flush();
            changeCount++;
            return;
        }

        assertSelection(session);
        yield Jobs.nextStep("commands.wedit:biome.setting");

        let i = 0;
        const blockCount = session.selection.getBlockCount();
        if (session.selection.isCuboid) {
            const [min, max] = session.selection.getRange();
            const minSubChunk = Vector.from(min)
                .mul(1 / 16)
                .floor();
            const maxSubChunk = Vector.from(max)
                .mul(1 / 16)
                .floor();

            for (let subZ = minSubChunk.z; subZ <= maxSubChunk.z; subZ++) {
                for (let subY = minSubChunk.y; subY <= maxSubChunk.y; subY++) {
                    for (let subX = minSubChunk.x; subX <= maxSubChunk.x; subX++) {
                        const chunkMin = new Vector(subX, subY, subZ).mul(16).max(min);
                        const chunkMax = new Vector(subX, subY, subZ).mul(16).add(15).min(max);

                        for (const block of regionIterateBlocks(chunkMin.floor(), chunkMax.floor())) {
                            yield* biomeChanges.setBiome(block, biome);
                            yield Jobs.setProgress(++i / blockCount);
                            changeCount++;
                        }
                        yield* biomeChanges.flush();
                    }
                }
            }
        } else {
            for (const block of session.selection.getBlocks()) {
                yield* biomeChanges.setBiome(block, biome);
                yield Jobs.setProgress(++i / blockCount);
                changeCount++;
            }
            yield* biomeChanges.flush();
        }
    });
    let message = RawText.translate("commands.wedit:setbiome.changed").with(changeCount);
    if (!users.includes(player)) {
        message = message.append("text", "\n").append("translate", "commands.wedit:setbiome.warning");
        users.push(player);
    }
    return message;
});
