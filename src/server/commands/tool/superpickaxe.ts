import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "superpickaxe",
    permission: "worldedit.superpickaxe",
    description: "commands.wedit:superpickaxe.description",
    aliases: ["sp"],
    usage: [
        { subName: "single" },
        { subName: "area", args: [{ name: "range", type: "int", range: [0, 5] }] },
        { subName: "recursive", args: [{ name: "range", type: "int", range: [0, 5] }] },
        { subName: "_" },
    ],
});

export const superpickaxeCommand = registerCommand(registerInformation, function (session, args) {
    if (args.single) {
        session.superPickaxe.mode = "single";
    } else if (args.area) {
        session.superPickaxe.mode = "area";
        session.superPickaxe.range = args.range;
    } else if (args.recursive) {
        session.superPickaxe.mode = "recursive";
        session.superPickaxe.range = args.range;
    } else {
        const enabled = (session.superPickaxe.enabled = !session.superPickaxe.enabled);
        return "commands.wedit:superpickaxe." + (enabled ? "enabled" : "disabled");
    }
    session.superPickaxe.enabled = true;
    return "commands.wedit:superpickaxe." + session.superPickaxe.mode;
});
