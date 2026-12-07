import { registerAsync } from "@minecraft/server-gametest";
import { Server, Thread, Vector } from "@notbeer-api";
import { spawnWorldEditPlayer } from "gametest/utils";
import { commandArgList, commandOutputOptions, customArgType } from "library/@types/classes/CommandBuilder";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { defineCommandInfo, registerCommand } from "server/commands/register_commands.js";
import { CommandBuilder } from "library/classes/commandBuilder.js";
import { getSession } from "server/sessions.js";
import type { Player } from "@minecraft/server";

function verifyCommandTypes(player: Player) {
    const info = defineCommandInfo({
        name: "typed-arguments",
        description: "",
        usage: [
            { name: "required", type: "string" },
            { name: "mask", type: Mask, default: new Mask() },
            { name: "amount", type: "int", default: 0 },
            { flag: "f" },
            { flag: "m", name: "mask", type: Mask },
        ],
    });
    const command = registerCommand(info, (_session, args) => {
        const defaults: { mask: Mask; amount: number } = args;
        // @ts-expect-error Flags remain optional in parsed arguments.
        const flag: { f: true } = args;
        // @ts-expect-error Typed flags remain optional in parsed arguments.
        const typedFlag: { m: Mask } = args;
        void defaults;
        void flag;
        void typedFlag;
        // @ts-expect-error Only declared argument properties are available.
        args.missing;
        return "";
    });
    command(player, { required: "value" });
    command(player, { required: "value" }, { toActionBar: true });
    // @ts-expect-error Display options are not command arguments.
    command(player, { required: "value", toActionBar: true });
    // @ts-expect-error Display options must have the correct type.
    command(player, { required: "value" }, { toActionBar: "invalid" });
    // @ts-expect-error Required command arguments cannot be omitted.
    command(player, {});
    const withBranches = defineCommandInfo({
        name: "typed-branches",
        description: "",
        usage: [{ subName: "first", args: [{ name: "branchMask", type: Mask, default: new Mask() }] }, { subName: "second" }],
    });
    const branchCommand = registerCommand(withBranches, (_session, args) => {
        // @ts-expect-error A branch-specific default is not present in every branch.
        const branchDefault: { branchMask: Mask } = args;
        void branchDefault;
        return "";
    });
    branchCommand(player, { first: true });
    branchCommand(player, { second: true });
    const undefinedDefaultCommand = registerCommand(defineCommandInfo({ name: "undefined-default", description: "", usage: [{ name: "amount", type: "int", default: undefined }] }), () => "");
    // @ts-expect-error An undefined default does not make an argument optional.
    undefinedDefaultCommand(player, {});
    undefinedDefaultCommand(player, { amount: 1 });
}
void verifyCommandTypes;

function getTestValue(type: string | customArgType) {
    const typeName = typeof type === "string" ? type.replace("...", "") : type.name;
    switch (typeName) {
        case "int":
            return ["1"];
        case "float":
            return ["1.0"];
        case "string":
            return ["test"];
        case "xyz":
            return ["0", "0", "0"];
        case "xz":
            return ["0", "0"];
        case "Mask":
            return ["stone"];
        case "Pattern":
            return ["stone"];
        case "CommandName":
            return ["worldedit"];
        case "Cardinal":
            return ["up"];
        case "Expression":
            return ["x>y"];
        case "Biome":
            return ["plains"];
        case "Easing":
            return ["in_out_circ"];
        default:
            if (type) throw "Unknown type for command syntax test: " + type;
            return [];
    }
}

function getPermutations(usage: commandArgList, index = 0): string[][] {
    if (!usage[index]) return [[]];

    const arg = usage[index];
    const nextPerms = getPermutations(usage, index + 1);

    if ("flag" in arg) {
        return [...nextPerms, ...nextPerms.map((perm) => [`-${arg.flag}`, ...getTestValue(arg.type), ...perm])];
    } else if ("subName" in arg) {
        const subName = arg.subName.startsWith("_") ? [] : [arg.subName];
        const subPerms = getPermutations(arg.args ?? []);
        return [...subPerms.map((perm) => [...subName, ...perm]), ...nextPerms].filter((perm) => perm.length);
    } else if (arg.default !== undefined) {
        return [[], ...nextPerms.map((perm) => [...getTestValue(arg.type), ...perm])];
    } else {
        const value = "range" in arg ? [`${arg.range[0] ?? arg.range[1]}`] : getTestValue(arg.type);
        return nextPerms.map((perm) => [...value, ...perm]);
    }
}

registerAsync("worldedit", "commandSyntaxTest", async (test) => {
    const player = await spawnWorldEditPlayer(test, Vector.ZERO, "commandSyntaxTestPlayer");
    const errors = [];
    for (const command of Server.command.getAllRegistration()) {
        const permutations = getPermutations(command.usage ?? []);
        for (const args of permutations) {
            try {
                Server.command.parseCommand(player, command.name, args.join(" "));
            } catch (e) {
                errors.push(`Command "${command.name}" with args "${command.name} ${args.join(" ")}" failed: ${e}`);
            }
        }
    }

    if (errors.length) test.fail(errors.join("\n"));
    else test.succeed();
})
    .maxTicks(20)
    .structureName("worldedit:scripts");

registerAsync("worldedit", "commandFlagValuesTest", async (test) => {
    const absent = Server.command.parseArgs("copy", []);
    const combined = Server.command.parseArgs("copy", ["-am", "stone"]);
    const nested = Server.command.parseArgs("brush", ["raise", "-m", "stone"]);
    const zero = Server.command.parseArgs("line", ["stone", "-t", "0"]);

    if ("m" in absent || combined.a !== true || !(combined.m instanceof Mask) || "m-mask" in combined) {
        test.fail("Copy flags did not produce the expected argument properties");
    } else if (!(nested.m instanceof Mask) || "m-mask" in nested) {
        test.fail("Nested typed flag did not produce a value under its letter");
    } else if (zero.t !== 0 || "t-thickness" in zero) {
        test.fail("Numeric flag did not preserve zero under its letter");
    } else {
        test.succeed();
    }
})
    .maxTicks(20)
    .structureName("worldedit:scripts");

registerAsync("worldedit", "parseCommandTest", async (test) => {
    const player = await spawnWorldEditPlayer(test, Vector.ZERO, "parseCommandTestPlayer");
    const commands = new CommandBuilder();
    let callbacks = 0;
    let events = 0;
    commands.register(
        {
            name: "parse-test",
            aliases: ["pt"],
            description: "",
            usage: [
                { name: "text", type: "string" },
                { name: "amount", type: "int" },
            ],
        },
        () => {
            callbacks++;
            return new Thread();
        }
    );
    commands.on("runCommand", () => events++);

    const quoted = commands.parseCommand(player, "pt", '"hello world" 3');
    const array = commands.parseCommand(player, "parse-test", ["test", "4"]);
    let syntaxError = false;
    try {
        commands.parseCommand(player, "pt", '"hello world"');
    } catch (error) {
        syntaxError = error.toString().includes("commands.generic.syntax");
    }

    if (
        quoted.registration.name !== "parse-test" ||
        quoted.parsedArgs.text !== "hello world" ||
        quoted.parsedArgs.amount !== 3 ||
        array.parsedArgs.amount !== 4 ||
        !syntaxError ||
        callbacks + events !== 0
    ) {
        test.fail("Parsing did not validate arguments independently");
        return;
    }
    commands.callCommand(player, "pt", '"hello world" 3');
    if (callbacks !== 1 || events !== 1) test.fail("Command dispatch did not execute after parsing");
    else test.succeed();
})
    .maxTicks(20)
    .structureName("worldedit:scripts");

registerAsync("worldedit", "typedCommandTest", async (test) => {
    const player = await spawnWorldEditPlayer(test, Vector.ZERO, "typedCommandTestPlayer");
    const commands = new CommandBuilder();
    const received: { args: Record<string, unknown>; options?: commandOutputOptions }[] = [];
    let events = 0;
    const command = commands.register(
        {
            name: "typed-test",
            description: "",
            usage: [
                { name: "pattern", type: "string" },
                { name: "amount", type: "int", default: 1, range: [1, 5] },
                { name: "mask", type: Mask, default: new Mask() },
            ],
        } as const,
        (_player, _msg, args, options) => {
            received.push({ args, options });
            return new Thread();
        }
    );
    commands.on("runCommand", () => events++);
    const input = { pattern: "stone" };
    command(player, input, { toActionBar: true });
    command(player, { pattern: "dirt" });
    const subcommand = commands.register(
        {
            name: "typed-subcommand-test",
            description: "",
            usage: [
                {
                    subName: "_",
                    args: [
                        { name: "radius", type: "float" },
                        { name: "height", type: "int", default: 1 },
                    ],
                },
                {
                    subName: "_xz",
                    args: [
                        { name: "radiusX", type: "float" },
                        { name: "radiusZ", type: "float" },
                    ],
                },
            ],
        } as const,
        (_player, _msg, args, options) => {
            received.push({ args, options });
            return new Thread();
        }
    );
    subcommand(player, { radius: 3 });
    subcommand(player, { radiusX: 2, radiusZ: 4 });
    const nestedCommand = commands.register(
        {
            name: "typed-nested-test",
            description: "",
            usage: [{ subName: "erode", args: [{ subName: "smooth", args: [{ name: "radius", type: "int", default: 3 }] }] }, { subName: "smooth" }],
        } as const,
        (_player, _msg, args, options) => {
            received.push({ args, options });
            return new Thread();
        }
    );
    nestedCommand(player, { erode: true, smooth: true });
    let invalidRange = false;
    try {
        command(player, { pattern: "stone", amount: 0 });
    } catch (error) {
        invalidRange = error.toString().includes("commands.generic.wedit:tooSmall");
    }
    let unknownArgument = false;
    try {
        const invalidInput = { pattern: "stone", unexpected: true };
        command(player, invalidInput);
    } catch (error) {
        unknownArgument = error.toString().includes("Unknown command argument: unexpected");
    }

    if (
        received.length !== 5 ||
        received[0].args.amount !== 1 ||
        received[0].args.pattern !== "stone" ||
        "toActionBar" in received[0].args ||
        received[0].options?.toActionBar !== true ||
        received[1].options !== undefined ||
        !(received[0].args.mask instanceof Mask) ||
        received[0].args.mask === received[1].args.mask ||
        received[2].args._ !== true ||
        received[2].args.height !== 1 ||
        received[3].args._xz !== true ||
        received[4].args.radius !== 3 ||
        "amount" in input ||
        !invalidRange ||
        !unknownArgument ||
        events !== 0
    ) {
        test.fail("Typed command execution did not preserve arguments, defaults, or output options");
    } else {
        test.succeed();
    }
})
    .maxTicks(20)
    .structureName("worldedit:scripts");

registerAsync("worldedit", "nonEmptyGlobalPatternTest", async (test) => {
    const player = await spawnWorldEditPlayer(test, Vector.ZERO, "globalPatternTestPlayer");
    const session = getSession(player);
    session.globalPattern = new Pattern();
    let rejected = false;
    try {
        session.nonEmptyGlobalPattern;
    } catch (error) {
        rejected = error === "worldEdit.selectionFill.noPattern";
    }
    const pattern = new Pattern("stone");
    session.globalPattern = pattern;
    if (!rejected || session.nonEmptyGlobalPattern !== pattern) test.fail("Global pattern validation did not reject an empty pattern or return the selected pattern");
    else test.succeed();
})
    .maxTicks(20)
    .structureName("worldedit:scripts");
