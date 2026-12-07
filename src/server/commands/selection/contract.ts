import { assertCuboidSelection } from "@modules/assert.js";
import { Cardinal, CardinalDirection } from "@modules/directions.js";
import { RawText } from "@notbeer-api";
import { Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "contract",
    description: "commands.wedit:contract.description",
    permission: "worldedit.selection.contract",
    usage: [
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

export const contractCommand = registerCommand(registerInformation, function (session, args) {
    assertCuboidSelection(session);
    const points = session.selection.points.map((block) => Vector.from(block));
    const dir = args.direction.getDirection(session.player);
    const dirIdx: 0 | 1 | 2 = dir.x ? 0 : dir.y ? 1 : 2;

    const side1 = Math.max(args.amount, 0) + Math.max(-(args.reverseAmount ?? 0), 0);
    const side2 = Math.max(-args.amount, 0) + Math.max(args.reverseAmount ?? 0, 0);

    let [minPoint, maxPoint] = [-1, -1];
    const [axis1, axis2] = [points[0].getIdx(dirIdx), points[1].getIdx(dirIdx)];
    if (dir.getIdx(dirIdx) >= 0) {
        [minPoint, maxPoint] = axis1 > axis2 ? [1, 0] : [0, 1];
    } else {
        [minPoint, maxPoint] = axis1 < axis2 ? [1, 0] : [0, 1];
    }

    points[minPoint] = points[minPoint].add(dir.mul(side1));
    points[maxPoint] = points[maxPoint].sub(dir.mul(side2));

    const beforeVol = session.selection.getBlockCount();
    session.selection.clear();
    session.selection.set(0, points[0].floor());
    session.selection.set(1, points[1].floor());
    const afterVol = session.selection.getBlockCount();

    return RawText.translate("commands.wedit:contract.explain").with(beforeVol - afterVol);
});
