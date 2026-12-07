import { Jobs } from "@modules/jobs.js";
import { RawText } from "@notbeer-api";
import { CuboidShape } from "../../shapes/cuboid.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Pattern } from "@modules/pattern.js";

import { Mask } from "@modules/mask.js";
import type { PlayerSession } from "server/sessions.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "replacenear",
    aliases: ["rn"],
    permission: "worldedit.utility.replacenear",
    description: "commands.wedit:replacenear.description",
    usage: [
        { name: "size", type: "int" },
        { name: "mask", type: Mask },
        { name: "pattern", type: Pattern },
    ],
});

export function* runReplaceNear(session: PlayerSession, args: commandArguments<typeof registerInformation.usage>) {
    const size = (args.size - 1) * 2 + 1;
    const origin = session
        .getPlacementPosition()
        .sub(size / 2)
        .ceil()
        .floor();

    const shape = new CuboidShape(size, size, size);
    const count = yield* Jobs.run(session, 2, shape.generate(origin, args.pattern, args.mask, session, { ignoreGlobalMask: true }));
    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
}

export const replaceNearCommand = registerCommand(registerInformation, runReplaceNear);
