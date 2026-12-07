import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Expression } from "@modules/expression.js";

const registerInformation = defineCommandInfo({
    name: "calculate",
    permission: "worldedit.utility.calc",
    description: "commands.wedit:calc.description",
    usage: [{ name: "expr", type: Expression }],
    aliases: ["calc", "eval", "evaluate", "solve"],
});

export const calcCommand = registerCommand(registerInformation, function (session, { expr }) {
    const exprString = expr.toJSON();
    try {
        return `${exprString} = ${expr.compile([])()}`;
    } catch (error) {
        throw RawText.translate("commands.wedit:calc.invalid").with(exprString);
    }
});
