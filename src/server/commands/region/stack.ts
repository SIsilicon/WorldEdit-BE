import { assertCuboidSelection } from "@modules/assert.js";
import { Cardinal } from "@modules/directions.js";
import { Jobs } from "@modules/jobs.js";
import { RawText, regionBounds, regionSize, regionVolume, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { copy } from "../clipboard/copy.js";
import { Vector3 } from "@minecraft/server";
import { RegionBuffer } from "@modules/region_buffer.js";
import { Mask } from "@modules/mask.js";

const registerInformation = defineCommandInfo({
    name: "stack",
    aliases: ["st"],
    permission: "worldedit.region.stack",
    description: "commands.wedit:stack.description",
    usage: [
        { flag: "a" },
        { flag: "e" },
        { flag: "r" },
        { flag: "s" },
        { name: "count", type: "int", range: [1, null], default: 1 },
        { name: "offset", type: Cardinal, default: new Cardinal() },
        { flag: "m", name: "mask", type: Mask },
    ],
});

export const stackCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);
    const player = session.player;
    const amount = args.count;
    const [start, end] = session.selection.getRange();
    const dim = player.dimension;
    const size = regionSize(start, end);

    const dir = args.offset.getDirection(player).mul(args.r ? 1 : size);
    let loadStart = start.offset(dir.x, dir.y, dir.z);
    let loadEnd = end.offset(dir.x, dir.y, dir.z);
    let count = 0;

    const loads: [Vector, Vector][] = [];
    const points: Vector3[] = [];
    for (let i = 0; i < amount; i++) {
        loads.push([loadStart, loadEnd]);
        points.push(loadStart, loadEnd);
        loadStart = loadStart.offset(dir.x, dir.y, dir.z);
        loadEnd = loadEnd.offset(dir.x, dir.y, dir.z);
    }
    const stackRegion = regionBounds(points);

    const history = session.history;
    const record = history.record();
    yield* Jobs.run(session, loads.length + 1, function* () {
        let tempStack: RegionBuffer;
        try {
            tempStack = yield* copy(session, args, false);
            yield* history.trackRegion(record, ...stackRegion);
            for (const load of loads) {
                yield Jobs.nextStep("commands.wedit:paste.pasting");
                yield* tempStack.load(load[0], dim);
                count += regionVolume(load[0], load[1]);
            }

            if (args.s) {
                history.trackSelection(record);
                session.selection.set(0, loads[loads.length - 1][0]);
                session.selection.set(1, loads[loads.length - 1][1]);
            }
            yield* history.commit(record);
        } catch (e) {
            history.cancel(record);
            throw e;
        } finally {
            session.deleteRegion(tempStack);
        }
    });
    return RawText.translate("commands.wedit:stack.explain").with(count);
});
