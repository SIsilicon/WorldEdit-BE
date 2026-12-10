import { Cardinal } from "@modules/directions.js";
import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { CastShape } from "../../shapes/cast.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "cast",
    permission: "worldedit.generation.cast",
    description: "commands.wedit:cast.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "h" },
        { flag: "d", name: "direction", type: Cardinal },
        { name: "radius", type: "float", range: [0.01, null] },
        { name: "maxRadius", type: "float", range: [0.01, null] },
        { name: "height", type: "int", range: [1, null] },
    ],
});

export const castCommand = registerCommand(registerInformation, function* (session, args) {
    const builder = session.player;
    const pattern: Pattern = args.pattern;
    const radius: number = args.radius;
    const maxRadius: number = args.maxRadius;
    const height: number = args.height;
    const isHollow = Object.prototype.hasOwnProperty.call(args, "h");

    const direction = (<Cardinal>args.d)?.getDirection(builder);

    const loc = session.getPlacementPosition();

    const castShape = new CastShape(radius, maxRadius, height, direction);

    const count = yield* Jobs.run(
        session,
        2,
        castShape.generate(loc, pattern, null, session, {
            hollow: isHollow,
        })
    );

    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
});
