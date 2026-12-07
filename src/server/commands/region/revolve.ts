import { assertCuboidSelection } from "@modules/assert.js";
import { Jobs } from "@modules/jobs.js";
import { Matrix, RawText, regionBounds, regionOffset, Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { copy } from "../clipboard/copy.js";
import { RegionBuffer } from "@modules/region_buffer.js";
import { Cardinal } from "@modules/directions.js";
import { Mask } from "@modules/mask.js";

const registerInformation = defineCommandInfo({
    name: "revolve",
    aliases: ["rev"],
    permission: "worldedit.region.revolve",
    description: "commands.wedit:revolve.description",
    usage: [
        { flag: "a" },
        { flag: "s" },
        { flag: "r" },
        { name: "count", type: "int", range: [2, null] },
        { name: "start", type: "float", default: 0 },
        { name: "end", type: "float", default: 360 },
        { name: "heightDiff", type: "int", default: 0 },
        { flag: "d", name: "direction", type: Cardinal },
        { flag: "m", name: "mask", type: Mask },
    ],
});

export const revolveCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);
    const player = session.player;
    const amount = args.count;
    const dir = args.d?.getDirection(player) ?? Vector.UP;
    const [start, end] = session.selection.getRange();
    const center = Vector.add(start, Vector.add(end, 1.0)).mul(0.5);
    const heightDiff = args.heightDiff;
    const [startRotation, endRotation] = [args.start, args.end];
    const rotatingStructure = !args.r;
    const origin = session.getPlacementPosition().add(0.5);
    const offset = start.sub(origin);
    const dim = player.dimension;

    const loads: [position: Vector, rotation: Vector][] = [];
    const points: Vector[] = [];
    const [originStart, originEnd] = regionOffset(start, end, offset.mul(-1));
    for (let i = 0; i <= amount; i++) {
        const t = i / amount;
        const rotation = dir.mul((1 - t) * startRotation + t * endRotation);
        const height = dir.mul(Math.round(t * heightDiff));
        if (rotatingStructure) {
            const [loadStart, loadEnd] = RegionBuffer.createBounds(originStart, originEnd, { offset: offset.add(height), rotation });
            loads.push([origin.add(height), rotation]);
            points.push(loadStart, loadEnd);
        } else {
            const rotatedCenter = center.transform(Matrix.fromRotationFlipOffset(rotation, Vector.ONE, origin));
            const loadAt = rotatedCenter.sub(center).round().add(height).add(origin).add(offset);
            const [loadStart, loadEnd] = RegionBuffer.createBounds(originStart, originEnd, { offset: loadAt.sub(origin) });
            loads.push([loadAt, Vector.ZERO]);
            points.push(loadStart, loadEnd);
        }
    }
    const revolveRegion = regionBounds(points);

    let count = 0;
    const history = session.history;
    const record = history.record();

    yield* Jobs.run(session, loads.length + 1, function* () {
        let tempRevolve: RegionBuffer;
        try {
            tempRevolve = yield* copy(session, args, false);
            yield* history.trackRegion(record, ...revolveRegion);
            for (const [loadPosition, rotation] of loads) {
                yield Jobs.nextStep("commands.wedit:paste.pasting");
                yield* tempRevolve.load(loadPosition, dim, { rotation, offset: rotatingStructure ? offset : undefined });
                count += tempRevolve.getVolume();
            }

            if (args.s) {
                history.trackSelection(record);
                session.selection.set(0, points[points.length - 2]);
                session.selection.set(1, points[points.length - 1]);
            }

            yield* history.commit(record);
        } catch (e) {
            history.cancel(record);
            throw e;
        } finally {
            session.deleteRegion(tempRevolve);
        }
    });
    return RawText.translate("commands.wedit:revolve.explain").with(count);
});
