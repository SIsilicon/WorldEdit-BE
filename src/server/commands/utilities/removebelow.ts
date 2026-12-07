import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { CuboidShape } from "../../shapes/cuboid.js";
import { getWorldHeightLimits } from "../../util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "removebelow",
    permission: "worldedit.utility.removebelow",
    description: "commands.wedit:removebelow.description",
    usage: [
        { name: "size", type: "int" },
        { name: "depth", type: "int", range: [1, null], default: -1 },
    ],
});

export const removebelowCommand = registerCommand(registerInformation, function* (session, args) {
    const player = session.player;
    const size = (args.size - 1) * 2 + 1;
    const depth: number = args.depth == -1 ? Math.floor(player.location.y) - getWorldHeightLimits(player.dimension)[0] + 1 : args.depth;
    const origin = session
        .getPlacementPosition()
        .sub([size / 2, depth - 1, size / 2])
        .ceil()
        .floor();

    const shape = new CuboidShape(size, depth, size);
    const count = yield* Jobs.run(session, 2, shape.generate(origin, new Pattern("air"), null, session, { ignoreGlobalMask: true }));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
