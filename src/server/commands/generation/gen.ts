import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { ExpressionShape } from "../../shapes/expression.js";
import { assertCuboidSelection } from "@modules/assert.js";
import { Pattern } from "@modules/pattern.js";
import { RawText, Vector, regionSize } from "@notbeer-api";
import { Jobs } from "@modules/jobs.js";
import { Expression } from "@modules/expression.js";

const registerInformation = defineCommandInfo({
    name: "gen",
    permission: "worldedit.generation.shape",
    description: "commands.wedit:gen.description",
    usage: [{ flag: "h" }, { name: "pattern", type: Pattern }, { name: "expression", type: Expression }],
    aliases: ["g"],
});

export const genCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);

    const [start, end] = session.selection.points;

    const pattern: Pattern = args.pattern;
    const isHollow = args.h;

    const loc = Vector.min(start, end).floor();
    const exprShape = new ExpressionShape(Vector.from(regionSize(start, end)), args.expression);
    const count = yield* Jobs.run(session, 2, exprShape.generate(loc, pattern, null, session, { hollow: isHollow }));
    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
});
