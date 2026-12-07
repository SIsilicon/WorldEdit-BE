import { assertCuboidSelection } from "@modules/assert.js";
import { Cardinal, CardinalDirection } from "@modules/directions.js";
import { RawText } from "@notbeer-api";
import { Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

// TODO: Support multiple directions at once (contract too)
const registerInformation = defineCommandInfo({
    name: "expand",
    aliases: ["extend", "expend", "exp"],
    description: "commands.wedit:expand.description",
    permission: "worldedit.selection.expand",
    usage: [
        {
            subName: "vert",
            args: [{ name: "height", type: "int", default: 384 }],
        },
        {
            subName: "_",
            args: [
                { name: "amount", type: "int" },
                { name: "direction", type: Cardinal, default: new Cardinal(CardinalDirection.Forward) },
            ],
        },
        {
            subName: "_reverse",
            args: [
                { name: "amount", type: "int" },
                { name: "reverseAmount", type: "int" },
                { name: "direction", type: Cardinal, default: new Cardinal(CardinalDirection.Forward) },
            ],
        },
    ],
});

export const expandCommand = registerCommand(registerInformation, function (session, args) {
    assertCuboidSelection(session);
    const points = session.selection.points.map((block) => Vector.from(block));
    let dir: Vector, dirIdx: number, side1: number, side2: number;

    if (args.vert) {
        dir = new Vector(0, 1, 0);
        dirIdx = 1;
        side1 = args.height;
        side2 = args.height;
    } else {
        dir = args.direction.getDirection(session.player);
        dirIdx = dir.x ? 0 : dir.y ? 1 : 2;
        side1 = Math.max(-args.amount, 0) + Math.max(args.reverseAmount ?? 0, 0);
        side2 = Math.max(args.amount, 0) + Math.max(-(args.reverseAmount ?? 0), 0);
    }

    let [minPoint, maxPoint] = [-1, -1];
    const [axis1, axis2] = [points[0].getIdx(dirIdx), points[1].getIdx(dirIdx)];
    if (dir.getIdx(dirIdx) >= 0) {
        [minPoint, maxPoint] = axis1 > axis2 ? [1, 0] : [0, 1];
    } else {
        [minPoint, maxPoint] = axis1 < axis2 ? [1, 0] : [0, 1];
    }

    points[minPoint] = points[minPoint].sub(dir.mul(side1));
    points[maxPoint] = points[maxPoint].add(dir.mul(side2));

    const beforeVol = session.selection.getBlockCount();
    session.selection.clear();
    session.selection.set(0, points[0].floor());
    session.selection.set(1, points[1].floor());
    const afterVol = session.selection.getBlockCount();

    return RawText.translate("commands.wedit:expand.explain").with(afterVol - beforeVol);
});
