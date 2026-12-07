import { assertCuboidSelection } from "@modules/assert.js";
import { Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "outset",
    description: "commands.wedit:outset.description",
    permission: "worldedit.selection.outset",
    usage: [{ flag: "h" }, { flag: "v" }, { name: "amount", type: "int" }],
});

export const outsetCommand = registerCommand(registerInformation, function (session, args) {
    assertCuboidSelection(session);
    const points = session.selection.points.map((block) => Vector.from(block));
    const dir = points[1].sub(points[0]);
    dir.x = Math.sign(dir.x) * (args.v ? 0 : 1);
    dir.y = Math.sign(dir.y) * (args.h ? 0 : 1);
    dir.z = Math.sign(dir.z) * (args.v ? 0 : 1);

    points[0] = points[0].sub(dir.mul(args.amount));
    points[1] = points[1].add(dir.mul(args.amount));

    session.selection.clear();
    session.selection.set(0, points[0].floor());
    session.selection.set(1, points[1].floor());

    return "commands.wedit:outset.explain";
});
