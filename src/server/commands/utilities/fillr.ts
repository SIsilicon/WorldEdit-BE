import { Cardinal, CardinalDirection } from "@modules/directions.js";
import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText, regionBounds } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { floodFill } from "./floodfill_func.js";

const registerInformation = defineCommandInfo({
    name: "fillr",
    permission: "worldedit.utility.fillr",
    description: "commands.wedit:fillr.description",
    usage: [
        { name: "pattern", type: Pattern },
        { name: "radius", type: "float" },
        { name: "depth", type: "int", range: [1, null], default: -1 },
        { name: "direction", type: Cardinal, default: new Cardinal(CardinalDirection.Down) },
    ],
});

export const fillrCommand = registerCommand(registerInformation, function* (session, args) {
    const fillDir = args.direction.getDirection(session.player);
    const depth: number = args[args.depth == -1 ? "radius" : "depth"];
    const startBlock = session.getPlacementPosition();

    const blocks = yield* Jobs.run(session, 1, function* () {
        yield Jobs.nextStep("commands.wedit:blocks.calculating_generating");
        yield Jobs.setProgress(-1);

        const blocks = yield* floodFill(startBlock, args.radius, (ctx, dir) => {
            const dotDir = fillDir.dot(dir);
            if (dotDir < 0) return false;
            if (fillDir.dot(ctx.pos.add(dir)) > depth - 1) return false;
            if (!ctx.nextBlock.isAir) return false;
            return true;
        });

        if (!blocks.size) return blocks;
        const [min, max] = regionBounds(blocks);
        const pattern = (<Pattern>args.pattern).withContext(session, [min, max]);

        const history = session.history;
        const record = history.record();
        try {
            yield* history.trackRegion(record, blocks);
            let i = 0;
            for (const loc of blocks) {
                pattern.setBlock(yield* Jobs.loadBlock(loc));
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
