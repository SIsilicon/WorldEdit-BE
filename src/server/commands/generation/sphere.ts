import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { SphereShape } from "../../shapes/sphere.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Cardinal } from "@modules/directions.js";
import type { PlayerSession } from "server/sessions.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "sphere",
    aliases: ["sph"],
    permission: "worldedit.generation.sphere",
    description: "commands.wedit:sphere.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "h" },
        { flag: "r" },
        { flag: "d", name: "dome", type: Cardinal },
        {
            subName: "_",
            args: [{ name: "radii", type: "float", range: [0.01, null] }],
        },
        {
            subName: "_xy",
            args: [
                { name: "radiiXZ", type: "float", range: [0.01, null] },
                { name: "radiiY", type: "float", range: [0.01, null] },
            ],
        },
        {
            subName: "_xyz",
            args: [
                { name: "radiiX", type: "float", range: [0.01, null] },
                { name: "radiiY", type: "float", range: [0.01, null] },
                { name: "radiiZ", type: "float", range: [0.01, null] },
            ],
        },
    ],
});

export function* runSphere(session: PlayerSession, args: commandArguments<typeof registerInformation.usage>) {
    const pattern: Pattern = args.pattern;
    let radii: [number, number, number];
    const isHollow = args.h;
    const isRaised = args.r;

    if (args._xyz) radii = [args.radiiX, args.radiiY, args.radiiZ];
    else if (args._xy) radii = [args.radiiXZ, args.radiiY, args.radiiXZ];
    else radii = [args.radii, args.radii, args.radii];

    const loc = session.getPlacementPosition().offset(0, isRaised ? radii[1] : 0, 0);

    const sphereShape = new SphereShape(...radii, args.d?.getDirection(session.player));
    const count = yield* Jobs.run(session, 2, sphereShape.generate(loc, pattern, null, session, { hollow: isHollow }));
    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
}

export const sphereCommand = registerCommand(registerInformation, runSphere);
