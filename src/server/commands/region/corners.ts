import { assertCuboidSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "corners",
    permission: "worldedit.region.corners",
    description: "commands.wedit:corners.description",
    usage: [{ name: "pattern", type: Pattern }],
});

export const cornersCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);
    const range = session.selection.getRange();
    const [min, max] = range;
    const pattern = (args.pattern as Pattern).withContext(session, range);
    const mask = session.globalMask.withContext(session);

    const count = yield* Jobs.run(session, 1, function* () {
        yield Jobs.nextStep("commands.wedit:blocks.generating");
        const corners: Vector[] = [];
        for (const x of new Set([min.x, max.x])) {
            for (const y of new Set([min.y, max.y])) {
                for (const z of new Set([min.z, max.z])) {
                    const corner = new Vector(x, y, z);
                    if (mask.matchesBlock(yield* Jobs.loadBlock(corner))) corners.push(corner);
                }
            }
        }
        if (!corners.length) return 0;

        const history = session.history;
        const record = history.record();
        try {
            // Track individual blocks so undo also leaves the space between the corners alone.
            for (const corner of corners) yield* history.trackRegion(record, corner, corner);
            let changed = 0;
            for (const corner of corners) {
                const block = yield* Jobs.loadBlock(corner);
                const before = block.permutation;
                pattern.setBlock(block);
                if (!block.permutation.matches(before.type.id, before.getAllStates())) changed++;
            }
            yield* history.commit(record);
            return changed;
        } catch (error) {
            history.cancel(record);
            throw error;
        }
    });
    return RawText.translate("commands.wedit:blocks.changed").with(count);
});
