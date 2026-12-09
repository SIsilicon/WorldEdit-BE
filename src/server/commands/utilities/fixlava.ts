import { BlockPermutation } from "@minecraft/server";
import { Jobs } from "@modules/jobs.js";
import { RawText, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { fluidLookPositions } from "./drain.js";
import { floodFill } from "./floodfill_func.js";
import { assertSelection } from "@modules/assert.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "fixlava",
    permission: "worldedit.utility.fixlava",
    description: "commands.wedit:fixlava.description",
    usage: [{ flag: "s" }, { name: "radius", type: "float", default: -1 }],
});

export const fixlavaCommand = registerCommand(registerInformation, function* (session, { s, radius }) {
    if (s) {
        assertSelection(session);

        const [shape, loc] = session.selection.getShape();
        const count = yield* Jobs.run(
            session,
            2,
            shape.generate(loc, new Pattern("lava"), new Mask("lava"), session, {
                ignoreGlobalMask: true,
            })
        );

        return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
    }

    const dimension = session.player.dimension;
    const playerBlock = session.getPlacementPosition();
    let fixlavaStart: Vector | undefined;
    for (const offset of fluidLookPositions) {
        const loc = playerBlock.offset(offset.x, offset.y, offset.z);
        const block = dimension.getBlock(loc);
        if (block?.typeId.match("lava")) {
            fixlavaStart = loc;
            break;
        }
    }

    if (!fixlavaStart) throw "commands.wedit:fixlava.noLava";

    const blocks = yield* Jobs.run(session, 1, function* () {
        yield Jobs.nextStep("commands.wedit:fixlava.fixing");
        yield Jobs.setProgress(-1);

        const blocks = yield* floodFill(fixlavaStart, radius, (ctx) => !!ctx.nextBlock.typeId.match("lava"));

        if (!blocks.size) return blocks;

        const history = session.history;
        const record = history.record();
        try {
            yield* history.trackRegion(record, blocks);
            let i = 0;
            for (const loc of blocks) {
                (yield* Jobs.loadBlock(loc))?.setPermutation(BlockPermutation.resolve("lava"));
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
