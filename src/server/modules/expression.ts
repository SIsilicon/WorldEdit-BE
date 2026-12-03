import { CustomArgType, commandSyntaxError } from "@notbeer-api";
import { Token } from "./extern/tokenizr.js";
import { tokenize, throwTokenError, mergeTokens, AstNode, processOps } from "./block_parsing.js";

/*
10: x++ x-- x!
9: --x ++x ~x -x !x
8: ^
7: * / %
6: + -
5: << >>
4: < <= > >=
3: == != ~=
2: && ||
1: = += -= *= /= %= ^=
*/

export class Expression implements CustomArgType {
    private root: ExpressionNode;
    private stringObj = "";

    constructor(expr = "") {
        if (!expr) return;
        const obj = Expression.parseArgs([expr]).result;
        this.stringObj = obj.stringObj;
    }

    compile() {
        const expr = this.root;
        return (args?: Record<string, number>) => expr.evaluate({ ...args });
    }

    clone() {
        const expression = new Expression();
        expression.root = this.root;
        expression.stringObj = this.stringObj;
        return expression;
    }

    toString() {
        return `[expression: ${this.stringObj}]`;
    }

    toJSON() {
        return this.stringObj;
    }

    static parseArgs(args: Array<string>, index = 0) {
        const input = args[index];
        if (!input) {
            return { result: new Expression(), argIndex: index + 1 };
        }

        const tokens = tokenize(input);
        let token: Token;

        function processTokens(scope: null | "bracket" | "functionArg" = null) {
            const ops: ExpressionNode[] = [];
            const out: ExpressionNode[] = [];
            const start = tokens.curr();

            function nodeToken() {
                return mergeTokens(token, tokens.curr(), input);
            }

            // eslint-disable-next-line no-cond-assign
            while ((token = tokens.next())) {
                if (token.type == "space") {
                    continue;
                } else if (token.type == "number") {
                    out.push(new NumberExpression(token));
                } else if (token.type == "id") {
                    const id = token.value;
                    if (tokens.peek().value === "(") {
                        tokens.next();
                        const args = [];
                        const t = token;
                        while (tokens.curr().value === "(" || tokens.curr().value === ",") {
                            args.push(processTokens("functionArg"));
                        }
                        token = t;

                        const func = new FunctionExpression(nodeToken(), token.value, args);
                        out.push(func);
                    } else if (id in NumberExpression.constants) {
                        out.push(new NumberExpression(token));
                    } else {
                        out.push(new VariableExpression(token));
                    }
                } else if (["+", "-", "*", "/", "^", "%", "=", "!", "~", ">", "<"].includes(token.value) && tokens.peek().value === "=") {
                    // Assignment and equality operators
                    tokens.next();
                    processOps(out, ops, new BinaryOperator(nodeToken()));
                } else if ([">", "<", "&", "|"].includes(token.value)) {
                    // Bit shift and logical operators
                    if (tokens.peek().value === token.value) {
                        tokens.next();
                        processOps(out, ops, new BinaryOperator(nodeToken()));
                    } else if (token.value === ">" || token.value === "<") {
                        processOps(out, ops, new BinaryOperator(token));
                    } else {
                        throwTokenError(token);
                    }
                } else if (["+", "-", "*", "/", "^", "%"].includes(token.value)) {
                    // Arithmetic operators
                    processOps(out, ops, new BinaryOperator(token));
                } else if (token.value === "(") {
                    out.push(processTokens("bracket"));
                } else if (token.value === ")") {
                    if (scope != "bracket" && scope != "functionArg") {
                        throwTokenError(token);
                    } else {
                        processOps(out, ops);
                        break;
                    }
                } else if (token.value === ",") {
                    if (scope != "functionArg") {
                        throwTokenError(token);
                    } else {
                        processOps(out, ops);
                        break;
                    }
                } else if (token.type == "EOF") {
                    if (scope) {
                        throwTokenError(token);
                    } else {
                        processOps(out, ops);
                    }
                } else {
                    throwTokenError(token);
                }
            }

            if (out.length > 1) {
                throwTokenError(out.slice(-1)[0].token);
            } else if (!out.length) {
                throwTokenError(start);
            } else if (ops.length) {
                const op = ops.slice(-1)[0];
                throwTokenError(op instanceof Token ? op : op.token);
            }

            return out[0];
        }

        let out: ExpressionNode;
        try {
            out = processTokens();
        } catch (error) {
            if (error.pos != undefined) {
                const err: commandSyntaxError = {
                    isSyntaxError: true,
                    idx: index,
                    start: error.pos,
                    end: error.pos + 1,
                    stack: error.stack,
                };
                throw err;
            }
            throw error;
        }

        const expression = new Expression();
        expression.stringObj = args[index];
        expression.root = out;

        return { result: expression, argIndex: index + 1 };
    }
}

abstract class ExpressionNode implements AstNode {
    readonly nodes: ExpressionNode[] = [];
    abstract readonly prec: number;
    abstract readonly opCount: number;

    constructor(
        public readonly token: Token,
        children: ExpressionNode[] = []
    ) {
        this.nodes = children;
    }

    abstract evaluate(context: Record<string, number>): number;
}

class NumberExpression extends ExpressionNode {
    static readonly constants = {
        e: Math.E,
        pi: Math.PI,
    };

    readonly prec = -1;
    readonly opCount = 0;

    readonly value: number;

    constructor(token: Token) {
        super(token);
        this.value = NumberExpression.constants[token.value] ?? token.value;
    }

    evaluate(): number {
        return this.value;
    }
}

class VariableExpression extends ExpressionNode {
    readonly prec = -1;
    readonly opCount = 0;

    readonly id: string;

    constructor(token: Token) {
        super(token);
        this.id = token.value;
    }

    evaluate(context: Record<string, number>): number {
        return context[this.id] ?? 0;
    }
}

class FunctionExpression extends ExpressionNode {
    static readonly functions: { [key: string]: (...args: number[]) => number } = {
        abs: Math.abs,
        acos: Math.acos,
        asin: Math.asin,
        atan: Math.atan,
        atan2: Math.atan2,
        cbrt: Math.cbrt,
        ceil: Math.ceil,
        cos: Math.cos,
        cosh: Math.cosh,
        exp: Math.exp,
        floor: Math.floor,
        log: Math.log,
        ln: Math.log,
        max: Math.max,
        min: Math.min,
        round: Math.round,
        sin: Math.sin,
        sinh: Math.sinh,
        sqrt: Math.sqrt,
        tan: Math.tan,
        tanh: Math.tanh,
    };

    readonly prec = -1;
    readonly opCount = 0;

    readonly func: (...args: number[]) => number;

    constructor(token: Token, name: string, args: ExpressionNode[]) {
        super(token, args);
        const func = FunctionExpression.functions[name];
        if (!func) throw new Error(`Unknown function: ${name}`);
        this.func = func;
    }

    evaluate(context: Record<string, number>): number {
        const args = this.nodes.map((node) => node.evaluate(context));
        return this.func(...args);
    }
}

class BinaryOperator extends ExpressionNode {
    static readonly operatorPrecedence: { [key: string]: number } = {
        "=": 1,
        "+=": 1,
        "-=": 1,
        "*=": 1,
        "/=": 1,
        "%=": 1,
        "^=": 1,
        "&&": 2,
        "||": 2,
        "==": 3,
        "!=": 3,
        "~=": 3,
        "<": 4,
        "<=": 4,
        ">": 4,
        ">=": 4,
        "<<": 5,
        ">>": 5,
        "+": 6,
        "-": 6,
        "*": 7,
        "/": 7,
        "%": 7,
        "^": 8,
    };

    readonly prec: number;
    readonly opCount = 2;
    readonly rightAssoc: boolean;

    readonly operatorType: string;

    private readonly func: (left: number, right: number) => number;
    private readonly assignsResult: boolean;

    constructor(token: Token) {
        super(token);
        this.operatorType = token.value;
        this.prec = BinaryOperator.operatorPrecedence[this.operatorType];
        this.rightAssoc = ["=", "+=", "-=", "*=", "/=", "%=", "^=", "^"].includes(this.operatorType);
        this.assignsResult = ["=", "+=", "-=", "*=", "/=", "%=", "^="].includes(this.operatorType);
        this.func = this.getFunction(this.assignsResult ? this.operatorType.slice(0, 1) : this.operatorType);
    }

    evaluate(context: Record<string, number>): number {
        const left = this.nodes[0].evaluate(context);
        const right = this.nodes[1].evaluate(context);

        const result = this.func(left, right);
        if (this.assignsResult && this.nodes[0] instanceof VariableExpression) {
            const leftVarName = this.nodes[0].id;
            context[leftVarName] = result;
        }
        return result;
    }

    private getFunction(operator: string): (left: number, right: number) => number {
        switch (operator) {
            case "^":
                return (left, right) => Math.pow(left, right);
            case "+":
                return (left, right) => left + right;
            case "-":
                return (left, right) => left - right;
            case "*":
                return (left, right) => left * right;
            case "/":
                return (left, right) => left / right;
            case "%":
                return (left, right) => left % right;
            case "==":
                return (left, right) => Number(left == right);
            case "!=":
                return (left, right) => Number(left != right);
            case "~=":
                return (left, right) => Number(Math.abs(left - right) < 0.0001);
            case "<":
                return (left, right) => Number(left < right);
            case "<=":
                return (left, right) => Number(left <= right);
            case ">":
                return (left, right) => Number(left > right);
            case ">=":
                return (left, right) => Number(left >= right);
            case "<<":
                return (left, right) => left << right;
            case ">>":
                return (left, right) => left >> right;
            case "&&":
                return (left, right) => Number(left && right);
            case "||":
                return (left, right) => Number(left || right);
            default:
                throw new Error(`Unknown operator: ${operator}`);
        }
    }
}
