import { CommandInfo, RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const speedArg = {
    name: "multiplier",
    type: "float",
    range: [0.1, 10] as [number, number],
} as const satisfies NonNullable<CommandInfo["usage"]>[number];

const registerInformation = defineCommandInfo({
    name: "togglespeed",
    aliases: ["ts"],
    permission: "worldedit.navigation.togglespeed",
    description: "commands.wedit:togglespeed.description",
    usage: [
        { subName: "on" },
        { subName: "off" },
        {
            subName: "speed",
            args: [speedArg],
        },
        {
            subName: "_toggle",
            args: [
                {
                    ...speedArg,
                    default: -1,
                },
            ],
        },
    ],
});

export const togglespeedCommand = registerCommand(registerInformation, function (session, args) {
    // Change the multiplier without toggling speed mode.
    if (Object.prototype.hasOwnProperty.call(args, "speed")) {
        const speed = args.multiplier as number;

        session.speedMultiplier = speed;

        return RawText.translate("commands.wedit:togglespeed.changed").with(`${speed}`);
    }

    // Explicitly enable speed mode.
    if (Object.prototype.hasOwnProperty.call(args, "on")) {
        session.speedMode = true;

        return RawText.translate("commands.wedit:togglespeed.enabled");
    }

    // Explicitly disable speed mode.
    if (Object.prototype.hasOwnProperty.call(args, "off")) {
        session.speedMode = false;

        return RawText.translate("commands.wedit:togglespeed.disabled");
    }

    // Toggle speed mode.
    const enabled = session.toggleSpeed();

    // Ignore the supplied multiplier when turning speed off.
    if (!enabled) {
        return RawText.translate("commands.wedit:togglespeed.disabled");
    }

    // Apply the optional multiplier only when turning speed on.
    const speed = args.multiplier as number;

    if (speed !== -1) {
        session.speedMultiplier = speed;

        return RawText.translate("commands.wedit:togglespeed.set").with(`${speed}`);
    }

    return RawText.translate("commands.wedit:togglespeed.enabled");
});
