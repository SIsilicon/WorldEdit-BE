import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { VERSION } from "config.js";
import { RawText } from "@notbeer-api";

const registerInformation = defineCommandInfo({
    name: "worldedit",
    description: "commands.wedit:worldedit.description",
    usage: [{ subName: "version" }, { subName: "perf" }, { subName: "app" }],
    aliases: ["we"],
});

export const worldeditCommand = registerCommand(registerInformation, function (session, args) {
    if (args.version) {
        return RawText.translate("commands.wedit:worldedit.version").with(VERSION);
    } else if (args.perf) {
        session.performanceMode = !session.performanceMode;
        return RawText.translate(`commands.wedit:worldedit.perf.${session.performanceMode ? "enabled" : "disabled"}`);
    } else if (args.app) {
        return RawText.text("https://github.com/8Crafter-Studios/Bedrock-World-Editor");
    }
    return "";
});
