/* eslint-disable @typescript-eslint/no-explicit-any */
import { Player, Vector3 } from "@minecraft/server";
import { configuration } from "../configurations.js";
import {
    storedRegisterInformation,
    registerInformation,
    commandArgList,
    commandFlag,
    commandArg,
    commandSubDef,
    commandSyntaxError,
    argParseResult,
    commandNum,
    commandInput,
    commandOutputOptions,
} from "../@types/classes/CommandBuilder";
import { Player as playerHandler } from "./playerBuilder.js";
import { contentLog, RawText } from "../utils/index.js";
import { EventEmitter } from "./eventEmitter.js";

export class CustomArgType {
    static parseArgs: (args: Array<string>, argIndex: number) => argParseResult<unknown>;
    clone: () => CustomArgType;
}

export class CommandPosition implements CustomArgType {
    x = 0;
    y = 0;
    z = 0;
    xRelative = true;
    yRelative = true;
    zRelative = true;

    static fromAbsolute(position: Vector3) {
        const result = new CommandPosition();
        result.x = position.x;
        result.y = position.y;
        result.z = position.z;
        result.xRelative = false;
        result.yRelative = false;
        result.zRelative = false;
        return result;
    }

    clone() {
        const pos = new CommandPosition();
        pos.x = this.x;
        pos.y = this.y;
        pos.z = this.z;
        pos.xRelative = this.xRelative;
        pos.yRelative = this.yRelative;
        pos.zRelative = this.zRelative;
        return pos;
    }

    relativeTo(player: Player, isBlockLoc = false): Vector3 {
        const loc = { x: 0, y: 0, z: 0 };
        const x = this.x + (this.xRelative ? player.location.x : 0);
        const y = this.y + (this.yRelative ? player.location.y : 0);
        const z = this.z + (this.zRelative ? player.location.z : 0);

        loc.x = isBlockLoc ? Math.floor(x) : x;
        loc.y = isBlockLoc ? Math.floor(y) : y;
        loc.z = isBlockLoc ? Math.floor(z) : z;
        return loc;
    }

    static parseArgs(args: Array<string>, index: number, is3d = true) {
        const pos = new CommandPosition();
        for (let i = 0; i < (is3d ? 3 : 2); i++) {
            let arg = args[index];
            if (!arg) {
                const err: commandSyntaxError = {
                    isSyntaxError: true,
                    stack: contentLog.stack(),
                    idx: -1,
                };
                throw err;
            }

            let relative = false;
            if (arg.includes("~")) {
                arg = arg.slice(1);
                relative = true;
            }
            const val = arg == "" ? 0 : parseFloat(arg);
            if (val != val || isNaN(val)) {
                throw RawText.translate("commands.generic.num.invalid").with(arg);
            }

            if (i == 0) {
                pos.x = val;
                pos.xRelative = relative;
            } else if (i == 1 && is3d) {
                pos.y = val;
                pos.yRelative = relative;
            } else {
                pos.z = val;
                pos.zRelative = relative;
            }
            index++;
        }
        return { result: pos, argIndex: index };
    }
}

export class CommandBuilder extends EventEmitter<{
    runCommand: [player: Player, command: string, args: Array<string>, result: any];
    commandError: [player: Player, command: string, args: Array<string>, error: RawText];
}> {
    public prefix: string = configuration.prefix;
    private _registrationInformation: Array<storedRegisterInformation> = [];

    /**
     * Register a command and return a typed function for invoking it with argument values and optional output settings.
     * Direct calls are not emitted as text-command events.
     */
    register<TUsage extends commandArgList>(register: registerInformation<TUsage>, callback: storedRegisterInformation["callback"]) {
        const registration: storedRegisterInformation = {
            name: register.name.toLowerCase(),
            aliases: register.aliases ? register.aliases.map((v) => v.toLowerCase()) : null,
            description: register.description,
            usage: register.usage ?? ([] as commandArgList),
            permission: register.permission,
            callback,
        };
        const keys = new Set<string>();
        const collectKeys = (usage: commandArgList) => {
            for (const def of usage ?? []) {
                if ("subName" in def) {
                    keys.add(def.subName);
                    collectKeys(def.args);
                } else {
                    keys.add("flag" in def ? def.flag : def.name);
                }
            }
        };
        collectKeys(registration.usage);
        this._registrationInformation.push(registration);

        return (player: Player, input: commandInput<TUsage>, options?: commandOutputOptions) => {
            if (registration.permission && !playerHandler.hasPermission(player, registration.permission)) throw RawText.translate("commands.generic.wedit:noPermission");
            const args: Record<string, unknown> = {};
            for (const [key, value] of Object.entries(input)) {
                if (keys.has(key)) args[key] = value;
                else throw new Error(`Unknown command argument: ${key}`);
            }
            const applyDefaults = (usage: commandArgList) => {
                for (let i = 0; i < (usage?.length ?? 0); i++) {
                    const def = usage[i];
                    if ("subName" in def) {
                        const branches: commandSubDef[] = [];
                        while (i < usage.length && "subName" in usage[i]) branches.push(usage[i++] as commandSubDef);
                        i--;
                        const explicit = branches.filter((branch) => args[branch.subName] === true);
                        let selected = explicit[0];
                        if (explicit.length > 1) {
                            const containsSubcommand = (items: commandArgList, name: string): boolean =>
                                (items ?? []).some((item) => "subName" in item && (item.subName === name || containsSubcommand(item.args, name)));
                            const parents = explicit.filter((branch) => explicit.every((other) => other === branch || containsSubcommand(branch.args, other.subName)));
                            if (parents.length !== 1) throw new Error("Multiple command subcommands selected");
                            selected = parents[0];
                        }
                        if (!selected) {
                            const branchKeys = branches.map((branch) => new Set((branch.args ?? []).filter((item) => "name" in item && !("flag" in item)).map((item) => (<commandArg>item).name)));
                            const parentKeys = new Set(usage.filter((item) => "name" in item && !("flag" in item) && !("subName" in item)).map((item) => (<commandArg>item).name));
                            const provided = new Set([...branchKeys.flatMap((set) => [...set])].filter((key) => args[key] !== undefined && !parentKeys.has(key)));
                            const matches = branches.filter((branch, index) => {
                                if (!branch.subName.startsWith("_")) return false;
                                if ([...provided].some((key) => !branchKeys[index].has(key))) return false;
                                return (branch.args ?? []).every((item) => !("name" in item) || "flag" in item || item.default !== undefined || args[item.name] !== undefined);
                            });
                            if (!matches.length) throw new Error("Missing required command subcommand or arguments");
                            if (matches.length > 1 && provided.size) throw new Error("Ambiguous command subcommand; specify the branch explicitly");
                            selected = matches[0];
                            args[selected.subName] = true;
                        }
                        if (selected.permission && !playerHandler.hasPermission(player, selected.permission)) throw RawText.translate("commands.generic.wedit:noPermission");
                        applyDefaults(selected.args);
                    } else if (!("flag" in def)) {
                        if (args[def.name] === undefined) {
                            if (def.default === undefined) throw new Error(`Missing required command argument: ${def.name}`);
                            args[def.name] = def.default.clone?.() ?? def.default;
                        }
                        if (def.type === "int" || def.type === "float") {
                            const value = args[def.name];
                            if (typeof value !== "number" || !Number.isFinite(value) || (def.type === "int" && !Number.isInteger(value))) {
                                throw RawText.translate("commands.generic.num.invalid").with(`${value}`);
                            }
                            const range = (<commandNum>def).range;
                            if (range && value < (range[0] ?? -Infinity)) throw RawText.translate("commands.generic.wedit:tooSmall").with(value).with(range[0]);
                            if (range && value > (range[1] ?? Infinity)) throw RawText.translate("commands.generic.wedit:tooBig").with(value).with(range[1]);
                        }
                    }
                }
            };
            applyDefaults(registration.usage);
            return registration.callback(player, `${this.prefix}${registration.name}`, args, options);
        };
    }
    /**
     * Get a list of registered commands
     * @returns {Array<string>}
     * @example getAll();
     */
    getAll(): Array<string> {
        const commands: Array<string> = [];
        this._registrationInformation.forEach((element) => {
            commands.push(element.name);
        });
        return commands;
    }
    /**
     * Get a list of all registered information
     * @returns {Array<storedRegisterInformation>}
     * @example getAllRegistration();
     */
    getAllRegistration(): Array<storedRegisterInformation> {
        return this._registrationInformation;
    }
    /**
     * Get registration information on a specific command
     * @param name The command name or alias you want to get information on
     * @returns {storedRegisterInformation}
     * @example getRegistration('ping');
     */
    getRegistration(name: string): storedRegisterInformation {
        const command = this._registrationInformation.some((element) => element.name.toLowerCase() === name || (element.aliases && element.aliases.includes(name)));
        if (!command) return;
        let register;
        this._registrationInformation.forEach((element) => {
            const eachCommand = element.name.toLowerCase() === name || (element.aliases && element.aliases.includes(name));
            if (!eachCommand) return;
            register = element;
        });
        return register;
    }

    printCommandArguments(name: string, player?: Player): Array<string> {
        const register = this.getRegistration(name);
        if (!register) return;

        const usages: Array<string> = [];

        function accumulate(base: Array<string>, args: commandArgList, subName = "_") {
            const text = [...base];
            let hasSubCommand = false;
            let flagText: string;

            if (subName.charAt(0) != "_") {
                text.push(subName);
            }

            args?.forEach((arg) => {
                if ((!("flag" in arg) || (arg.flag && arg.name)) && flagText) {
                    text.push(flagText + "]");
                    flagText = null;
                }

                if ("subName" in arg) {
                    hasSubCommand = true;
                    if (player && !playerHandler.hasPermission(player, arg.permission)) {
                        return;
                    }
                    accumulate(text, arg.args, arg.subName);
                } else if ("flag" in arg) {
                    if (!flagText) flagText = "[-";

                    flagText += arg.flag;
                    if (arg.name) {
                        const typeName = typeof arg.type === "string" ? arg.type : (arg.type?.name ?? "");
                        text.push(flagText + ` <${arg.name}: ${typeName}>]`);
                        flagText = null;
                    }
                } else {
                    let argText = arg.default ? "[" : "<";
                    argText += arg.name + ": ";
                    if ("range" in arg && typeof arg.range[0] == "number" && typeof arg.range[1] == "number") argText += arg.range[0] + ".." + arg.range[1];
                    else argText += typeof arg.type === "string" ? arg.type : arg.type.name;

                    text.push(argText + (arg.default ? "]" : ">"));
                }
            });

            if (flagText) {
                text.push(flagText + "]");
                flagText = null;
            }

            if (!hasSubCommand) {
                usages.push(text.join(" "));
            }
        }

        if (player && !playerHandler.hasPermission(player, register.permission)) {
            return [];
        }

        if (!register.usage.length) return [""];
        accumulate([], register.usage);

        return usages;
    }

    parseArgs(command: string, args: Array<string>): Record<string, unknown> {
        const result: Record<string, unknown> = {};
        const argDefs = this.getRegistration(command)?.usage;
        if (argDefs == undefined) return;

        const processArg = (idx: number, def: commandArg, result: Record<string, unknown>) => {
            let type = def.type;
            let value: unknown;
            if (typeof type === "string" && type.endsWith("...")) type = type.replace("...", "");

            if (typeof type === "function") {
                try {
                    const parse = type.parseArgs(args, idx);
                    idx = parse.argIndex;
                    value = parse.result;
                } catch (error) {
                    if (error.isSyntaxError) error.idx = idx;
                    throw error;
                }
            } else if (type === "int" || type === "float") {
                const val = (type === "int" ? parseInt : parseFloat)(args[idx]);
                if (val != val || isNaN(val)) throw RawText.translate("commands.generic.num.invalid").with(args[idx]);

                const range = (<commandNum>def).range;
                if (range) {
                    const less = val < (range[0] ?? -Infinity);
                    const greater = val > (range[1] ?? Infinity);

                    if (less) throw RawText.translate("commands.generic.wedit:tooSmall").with(val).with(range[0]);
                    else if (greater) throw RawText.translate("commands.generic.wedit:tooBig").with(val).with(range[1]);
                }

                idx++;
                value = val;
            } else if (type == "xz") {
                const parse = CommandPosition.parseArgs(args, idx, false);
                idx = parse.argIndex;
                value = parse.result;
            } else if (type == "xyz") {
                const parse = CommandPosition.parseArgs(args, idx, true);
                idx = parse.argIndex;
                value = parse.result;
            } else if (type == "CommandName") {
                const cmdBaseInfo = this.getRegistration(args[idx]);
                if (!cmdBaseInfo) throw RawText.translate("commands.generic.unknown").with(args[idx]);
                idx++;
                value = cmdBaseInfo.name;
            } else if (type == "string") {
                value = args[idx++];
            } else {
                throw `Unknown argument type: ${type}`;
            }

            if (typeof def.type === "string" && def.type.endsWith("...")) {
                if (!Object.prototype.hasOwnProperty.call(result, def.name)) result[def.name] = [];
                (result[def.name] as Array<unknown>).push(value);
            } else {
                result[def.name] = value;
            }
            return idx;
        };

        const processList = (currIdx: number, argDefs: commandArgList, result: Record<string, unknown>, flagDefs?: Map<string, commandFlag>) => {
            let defIdx = 0;
            let hasNamedSubCmd = false;
            let invalidFlags: string[] = [];
            flagDefs = new Map<string, commandFlag>(flagDefs);
            argDefs?.forEach((argDef) => {
                if ("flag" in argDef && !flagDefs.has(argDef.flag)) {
                    flagDefs.set(argDef.flag, argDef);
                }
            });

            function processSubCmd(idx: number, arg: string) {
                let processed = false;
                let unnamedSubs: Array<commandSubDef> = [];

                // process named sub-commands and collect unnamed ones
                while (defIdx < argDefs.length && "subName" in argDefs[defIdx]) {
                    const argDef = <commandSubDef>argDefs[defIdx];
                    if (!processed) {
                        if (argDef.subName.startsWith("_")) {
                            unnamedSubs.push(argDef);
                        } else {
                            hasNamedSubCmd = true;
                            if (argDef.subName == arg) {
                                idx = processList(idx + 1, argDef.args, result, flagDefs);
                                result[argDef.subName] = true;
                                processed = true;
                                unnamedSubs = [];
                            }
                        }
                    }
                    defIdx++;
                }

                // Unknown subcommand
                if (!processed && hasNamedSubCmd && !unnamedSubs.length) {
                    const err: commandSyntaxError = {
                        isSyntaxError: true,
                        stack: contentLog.stack(),
                        idx: i,
                    };
                    throw err;
                }

                // process unnamed sub-commands
                const fails: Array<string> = [];
                for (const sub of unnamedSubs) {
                    try {
                        const subResult: Record<string, unknown> = {};
                        idx = processList(i, sub.args, subResult, flagDefs);
                        result[sub.subName] = true;
                        Object.assign(result, subResult);
                        invalidFlags.forEach((f, i) => {
                            if (sub.args.map((argDef) => ("flag" in argDef ? argDef.flag : null)).includes(f)) {
                                result[f] = true;
                                invalidFlags[i] = "";
                            }
                        });
                        invalidFlags = invalidFlags.filter((f) => f !== "");
                        break;
                    } catch (e) {
                        fails.push(e);
                    }
                }

                if (fails.length != 0 && fails.length == unnamedSubs.length) {
                    throw fails[0];
                }

                return idx;
            }

            const numList = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
            let i: number;
            for (i = currIdx; i < args.length; i++) {
                const arg = args[i];

                if (arg.startsWith("-") && !numList.includes(arg.charAt(1))) {
                    for (const f of arg) {
                        if (f == "-") continue;
                        if (flagDefs.has(f)) {
                            const argDef = flagDefs.get(f);
                            if (argDef.type != undefined) {
                                i =
                                    processArg(
                                        i + 1,
                                        {
                                            name: argDef.flag,
                                            type: argDef.type,
                                        },
                                        result
                                    ) - 1;
                            } else {
                                result[f] = true;
                            }
                        } else {
                            invalidFlags.push(f);
                        }
                    }
                    continue;
                }

                let argDef: commandArg | commandSubDef;
                while (defIdx < (argDefs?.length ?? 0)) {
                    if (!("flag" in argDefs[defIdx])) {
                        argDef = <typeof argDef>argDefs[defIdx];
                        break;
                    }
                    defIdx++;
                }

                // Leftover arguments
                if (!argDef) {
                    const lastArg = argDefs[argDefs.length - 1] as commandArg;
                    if (typeof lastArg?.type === "string" && lastArg.type.endsWith("...")) {
                        argDef = lastArg;
                    } else {
                        const err: commandSyntaxError = {
                            isSyntaxError: true,
                            stack: contentLog.stack(),
                            idx: i,
                        };
                        throw err;
                    }
                }

                if ("type" in argDef && !("flag" in argDef)) {
                    i = processArg(i, argDef, result) - 1;
                    defIdx++;
                } else if ("subName" in argDef) {
                    i = processSubCmd(i, arg) - 1;
                }
            }

            // Process optional arguments (and throw if some are required)
            while (defIdx < (argDefs?.length ?? 0)) {
                const argDef = argDefs[defIdx];
                if (!("flag" in argDef)) {
                    if ("type" in argDef && argDef?.default != undefined && !("subName" in argDef)) {
                        const def = argDef.default.clone?.() ?? argDef.default;
                        result[argDef.name] = def;
                    } else if ("subName" in argDef) {
                        processSubCmd(i, "");
                    } else {
                        // Required arguments not specified
                        const err: commandSyntaxError = {
                            isSyntaxError: true,
                            stack: contentLog.stack(),
                            idx: -1,
                        };
                        throw err;
                    }
                }
                defIdx++;
            }

            if (invalidFlags.length != 0) {
                throw RawText.translate("commands.generic.wedit:invalidFlag").with(invalidFlags[0]);
            }

            return i;
        };

        processList(0, argDefs, result);
        return result;
    }

    /**
     * Tokenize and validate a command without invoking its callback or emitting an event.
     */
    parseCommand(player: Player, command: string, args: Array<string> | string = []) {
        function regexIndexOf(text: string, re: RegExp, index: number) {
            const i = text.slice(index).search(re);
            return i == -1 ? -1 : i + index;
        }

        const registration = this.getAllRegistration().find((element) => element.name === command || element.aliases?.includes(command));
        if (!registration) throw RawText.translate("commands.generic.unknown").with(`${command}`);

        let msg = "";
        const offsets: Array<number> = [];
        if (typeof args == "string") {
            const arrArgs: Array<string> = [];
            let i = 0;
            while (i < args.length && i != -1) {
                const quoted = args[i] == '"';
                let idx: number;
                if (quoted) {
                    i++;
                    idx = regexIndexOf(args, /"/, i);
                } else {
                    idx = regexIndexOf(args, /\s/, i);
                }

                if (idx == -1) {
                    arrArgs.push(args.slice(i));
                    offsets.push(i);
                    break;
                } else {
                    arrArgs.push(args.slice(i, idx));
                    offsets.push(i);
                    i = regexIndexOf(args, /[^\s]/, idx + (quoted ? 1 : 0));
                }
            }
            msg = args;
            args = arrArgs;
        } else {
            let offset = 0;
            for (const arg of args) {
                offsets.push(offset);
                msg += arg + " ";
                offset = msg.length;
            }
            msg = args.join(" ");
        }

        offsets.forEach((v, i) => (offsets[i] = v + this.prefix.length + command.length + 1));
        msg = this.prefix + command + " " + msg;

        try {
            if (registration.permission && !playerHandler.hasPermission(player, registration.permission)) throw RawText.translate("commands.generic.wedit:noPermission");
            const parsedArgs = this.parseArgs(command, args);
            return { registration, msg, args, parsedArgs, offsets };
        } catch (e) {
            this.throwCommandError(e, msg, args, offsets);
        }
    }

    /**
     * Parse and run a command.
     */
    callCommand(player: Player, command: string, args: Array<string> | string = []) {
        let commandArgs = typeof args === "string" ? args.trim().split(/\s+/).filter(Boolean) : args;
        try {
            const parsed = this.parseCommand(player, command, args);
            commandArgs = parsed.args;
            try {
                const result = parsed.registration.callback(player, parsed.msg, parsed.parsedArgs);
                this.emit("runCommand", player, command, parsed.args, result);
                return result;
            } catch (e) {
                this.throwCommandError(e, parsed.msg, parsed.args, parsed.offsets);
            }
        } catch (e) {
            const error = e instanceof RawText ? e : RawText.text(e);
            this.emit("commandError", player, command, commandArgs, error);
            throw error;
        }
    }

    private throwCommandError(e: any, msg: string, args: string[], offsets: number[]): never {
        if (e.isSyntaxError) {
            if (e.idx == -1 || e.idx >= args.length) {
                throw RawText.translate("commands.generic.syntax").with(msg).with("").with("");
            } else {
                let start = offsets[e.idx];
                if (e.start) start += e.start;
                let end = start + args[e.idx].length;
                if (e.end) end = start + e.end;
                throw RawText.translate("commands.generic.syntax").with(msg.slice(0, start)).with(msg.slice(start, end)).with(msg.slice(end));
            }
        } else {
            if (e instanceof RawText) {
                throw e;
            } else {
                contentLog.error(e, e.stack);
                throw RawText.text(e);
            }
        }
    }
}
export const Command = new CommandBuilder();
