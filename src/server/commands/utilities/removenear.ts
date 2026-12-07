import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { CuboidShape } from "../../shapes/cuboid.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Mask } from "@modules/mask.js";
import type { PlayerSession } from "server/sessions.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "removenear",
    permission: "worldedit.utility.removenear",
    description: "commands.wedit:removenear.description",
    usage: [
        { name: "mask", type: Mask },
        { name: "size", type: "int" },
    ],
});

export function* runRemoveNear(session: PlayerSession, args: commandArguments<typeof registerInformation.usage>) {
    const size = (args.size - 1) * 2 + 1;
    const origin = session
        .getPlacementPosition()
        .sub(size / 2)
        .ceil()
        .floor();

    const shape = new CuboidShape(size, size, size);
    const count = yield* Jobs.run(session, 2, shape.generate(origin, new Pattern("air"), args.mask, session, { ignoreGlobalMask: true }));

    return RawText.translate("commands.wedit:blocks.changed").with(`${count}`);
}

export const removeNearCommand = registerCommand(registerInformation, runRemoveNear);
