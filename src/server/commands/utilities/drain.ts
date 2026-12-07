import { Jobs } from "@modules/jobs.js";
import { RawText, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { floodFill } from "./floodfill_func.js";
import { canPlaceBlock } from "server/util.js";

const registerInformation = defineCommandInfo({
    name: "drain",
    permission: "worldedit.utility.drain",
    description: "commands.wedit:drain.description",
    usage: [{ name: "radius", type: "float" }],
});

export const fluidLookPositions = [
    new Vector(0, 0, 0),
    new Vector(-1, 0, 0),
    new Vector(1, 0, 0),
    new Vector(0, 0, -1),
    new Vector(0, 0, 1),
    new Vector(0, -1, 0),
    new Vector(-1, -1, 0),
    new Vector(1, -1, 0),
    new Vector(0, -1, -1),
    new Vector(0, -1, 1),
];

export const drainCommand = registerCommand(registerInformation, function* (session, { radius }) {
    const dimension = session.player.dimension;
    const playerBlock = session.getPlacementPosition();
    let fluidMatch: string;
    let drainStart: Vector;
    for (const offset of fluidLookPositions) {
        const loc = playerBlock.offset(offset.x, offset.y, offset.z);
        if (!canPlaceBlock(loc, dimension)) continue;
        const block = dimension.getBlock(loc);
        if (block.typeId.match("water") || block.isWaterlogged) fluidMatch = "water";
        else if (block.typeId.match("lava")) fluidMatch = "lava";
        else continue;

        drainStart = loc;
        break;
    }
    const drainWaterLogged = fluidMatch === "water";

    if (!drainStart) throw "commands.wedit:drain.noFluid";

    const blocks = yield* Jobs.run(session, 1, function* () {
        yield Jobs.nextStep("commands.wedit:drain.draining");
        yield Jobs.setProgress(-1);

        const blocks = yield* floodFill(drainStart, radius, (ctx) => {
            if (!ctx.nextBlock.typeId.match(fluidMatch)) return drainWaterLogged && ctx.nextBlock.isWaterlogged;
            return true;
        });

        if (!blocks.size) return blocks;
        const history = session.history;
        const record = history.record();
        try {
            yield* history.trackRegion(record, blocks);
            let i = 0;
            for (const loc of blocks) {
                const block = yield* Jobs.loadBlock(loc);
                if (drainWaterLogged && !block.typeId.match(fluidMatch)) block.setWaterlogged(false);
                else block.setType("air");
                yield Jobs.setProgress(i++ / blocks.size);
            }
            yield* history.commit(record);
        } catch (err) {
            history.cancel(record);
            throw err;
        }
        return blocks;
    });

    return RawText.translate("commands.wedit:blocks.changed").with(`${blocks.size}`);
});
