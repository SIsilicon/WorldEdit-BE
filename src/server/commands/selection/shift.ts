import { assertSelection } from "@modules/assert.js";
import { Cardinal, CardinalDirection } from "@modules/directions.js";
import { Vector } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "shift",
    aliases: ["sh"],
    description: "commands.wedit:shift.description",
    permission: "worldedit.selection.shift",
    usage: [
        { name: "amount", type: "int" },
        { name: "direction", type: Cardinal, default: new Cardinal(CardinalDirection.Forward) },
    ],
});

export const shiftCommand = registerCommand(registerInformation, function (session, args) {
    assertSelection(session);
    const points = session.selection.points.map((block) => Vector.from(block));
    const dir = args.direction.getDirection(session.player).mul(args.amount);

    session.selection.clear();
    points.forEach((point, idx) => session.selection.set(idx ? 1 : 0, point.add(dir).floor()));

    return "commands.wedit:shift.explain";
});
