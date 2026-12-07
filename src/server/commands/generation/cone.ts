import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { ConeShape } from "../../shapes/cone.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Cardinal } from "@modules/directions.js";

const registerInformation = defineCommandInfo({
    name: "cone",
    permission: "worldedit.generation.cone",
    description: "commands.wedit:cone.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "d", name: "direction", type: Cardinal },
        { name: "radius", type: "float", range: [0.01, null] },
        { name: "height", type: "int", range: [1, null] },
    ],
});

export const coneCommand = registerCommand(registerInformation, function* (session, args) {
    const builder = session.player;
    const pattern: Pattern = args.pattern;
    const radius: number = args.radius;
    const height: number = args.height;

    const direction = (<Cardinal>args.d)?.getDirection(builder);
    const loc = session.getPlacementPosition();

    const coneShape = new ConeShape(radius, height, direction);

    const count = yield* Jobs.run(session, 2, coneShape.generate(loc, pattern, null, session));

    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
});
