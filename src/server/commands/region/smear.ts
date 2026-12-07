import { BlockPermutation } from "@minecraft/server";
import { assertSelection } from "@modules/assert.js";
import { Cardinal } from "@modules/directions.js";
import { Jobs } from "@modules/jobs.js";
import { Mask } from "@modules/mask.js";
import { CommandInfo, RawText, Vector, VectorSet } from "@notbeer-api";
import { getWorldHeightLimits } from "../../util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const distanceArgs = [
    { name: "amount", type: "int", range: [1, null] },
    { name: "direction", type: Cardinal, default: new Cardinal() },
] as const satisfies NonNullable<CommandInfo["usage"]>;

const registerInformation = defineCommandInfo({
    name: "smear",
    permission: "worldedit.region.smear",
    description: "commands.wedit:smear.description",
    usage: [
        { subName: "_outward", args: distanceArgs },
        { subName: "_masked", args: [{ name: "mask", type: Mask }, ...distanceArgs] },
    ],
});

export const smearCommand = registerCommand(registerInformation, function* (session, args) {
    const player = session.player;
    assertSelection(session);
    const sourceMask = (args.mask as Mask | undefined)?.withContext(session);
    const destinationMask = session.globalMask.withContext(session);
    const direction = (args.direction as Cardinal).getDirection(player);
    const amount: number = args.amount;
    const [minY, maxY] = getWorldHeightLimits(player.dimension);

    const count = yield* Jobs.run(session, 2, function* () {
        yield Jobs.nextStep("commands.wedit:blocks.calculating");
        const sourcePositions = new VectorSet();
        type Source = { location: Vector; permutation: BlockPermutation };
        const maskedSources: Source[] = [];
        const front = new Map<string, Source>();
        const axis = direction.x ? "x" : direction.y ? "y" : "z";
        for (const location of session.selection.getBlocks()) {
            const block = yield* Jobs.loadBlock(location);
            if (sourceMask) {
                if (sourceMask.matchesBlock(block)) {
                    const position = Vector.from(location);
                    sourcePositions.add(position);
                    maskedSources.push({ location: position, permutation: block.permutation });
                }
            } else if (!block.isAir) {
                // Keep only the leading selected block on each line parallel to the smear.
                const { x, y, z } = location;
                const line = axis === "x" ? y + "," + z : axis === "y" ? x + "," + z : x + "," + y;
                const previous = front.get(line);
                if (!previous || (location[axis] - previous.location[axis]) * direction[axis] > 0) {
                    front.set(line, { location: Vector.from(location), permutation: block.permutation });
                }
            }
            yield;
        }

        const changes: { location: Vector; permutation: BlockPermutation }[] = [];
        for (const source of sourceMask ? maskedSources : front.values()) {
            let location = source.location;
            const states = source.permutation.getAllStates();
            for (let step = 0; step < amount; step++) {
                location = location.add(direction);
                // The next original source owns the rest of this overlapping trail.
                if (location.y < minY || location.y > maxY || sourcePositions.has(location)) break;
                const block = yield* Jobs.loadBlock(location);
                if (destinationMask.matchesBlock(block) && !block.permutation.matches(source.permutation.type.id, states)) {
                    changes.push({ location, permutation: source.permutation });
                    if (changes.length > session.changeLimit) throw "commands.generic.wedit:blockLimit";
                }
                yield;
            }
            yield;
        }

        if (!changes.length) return 0;
        yield Jobs.nextStep("commands.wedit:blocks.generating");
        const history = session.history;
        const record = history.record();
        try {
            yield* history.trackRegion(
                record,
                changes.map((change) => change.location)
            );
            for (const { location, permutation } of changes) {
                (yield* Jobs.loadBlock(location)).setPermutation(permutation);
                yield;
            }
            yield* history.commit(record);
        } catch (error) {
            history.cancel(record);
            throw error;
        }
        return changes.length;
    });
    return RawText.translate("commands.wedit:blocks.changed").with(count);
});
