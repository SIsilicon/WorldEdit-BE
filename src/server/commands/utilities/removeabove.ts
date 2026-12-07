import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { CuboidShape } from "../../shapes/cuboid.js";
import { getWorldHeightLimits } from "../../util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "removeabove",
    permission: "worldedit.utility.removeabove",
    description: "commands.wedit:removeabove.description",
    usage: [
        { name: "size", type: "int" },
        { name: "height", type: "int", range: [1, null], default: -1 },
    ],
});

export const removeaboveCommand = registerCommand(registerInformation, function* (session, args) {
    const player = session.player;
    const size = (args.size - 1) * 2 + 1;
    const height: number = args.height == -1 ? getWorldHeightLimits(player.dimension)[1] - Math.floor(player.location.y) + 1 : args.height;
    const origin = session
        .getPlacementPosition()
        .sub([size / 2, 0, size / 2])
        .ceil()
        .floor();

    const shape = new CuboidShape(size, height, size);
    const count = yield* Jobs.run(session, 2, shape.generate(origin, new Pattern("air"), null, session, { ignoreGlobalMask: true }));

    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
});
