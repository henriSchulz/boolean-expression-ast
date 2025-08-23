export abstract class ASTNode {
    // Base class for all AST nodes.
}

export class VariableNode extends ASTNode {
    name: string;
    constructor(name: string) {
        super();
        this.name = name;
    }
}

export class ConstantNode extends ASTNode {
    value: 0 | 1;
    constructor(value: 0 | 1) {
        super();
        this.value = value;
    }
}

export class UnaryOpNode extends ASTNode {
    operator: string;
    operand: ASTNode;
    constructor(operator: string, operand: ASTNode) {
        super();
        this.operator = operator; // e.g., '!'
        this.operand = operand;
    }
}

export class BinaryOpNode extends ASTNode {
    operator: string;
    left: ASTNode;
    right: ASTNode;
    constructor(operator: string, left: ASTNode, right: ASTNode) {
        super();
        this.operator = operator; // e.g., '&', '|', '^'
        this.left = left;
        this.right = right;
    }
}

export const tokenTypes = {
    VARIABLE: 'VARIABLE',
    CONSTANT: 'CONSTANT',
    OPERATOR: 'OPERATOR',
    LPAREN: 'LPAREN',
    RPAREN: 'RPAREN',
    EOF: 'EOF',
} as const;

type TokenType = typeof tokenTypes[keyof typeof tokenTypes];

export interface Token {
    type: TokenType;
    value: any;
}

/**
 * The Lexer splits an input text into individual tokens for further processing.
 * It recognizes variables (A-H, a-h), constants (0, 1), operators (&, |, ^, !, #, $, =),
 * as well as parentheses and ignores whitespace.
 *
 * @class
 * @param {string} text - The input text to be analyzed.
 *
 * @property {string} text - The input text.
 * @property {number} pos - Current position in the text.
 * @property {string|null} currentChar - The currently considered character.
 */
export class Lexer {
    text: string;
    pos: number;
    currentChar: string | null;

    constructor(text: string) {
        this.text = text;
        this.pos = 0;
        this.currentChar = this.text[this.pos] ?? null;
    }

    advance(): void {
        this.pos++;
        if (this.pos > this.text.length - 1) {
            this.currentChar = null; // End of input
        } else {
            this.currentChar = this.text[this.pos];
        }
    }

    skipWhitespace(): void {
        while (this.currentChar !== null && /\s/.test(this.currentChar)) {
            this.advance();
        }
    }

    getNextToken(): Token {
        while (this.currentChar !== null) {
            if (/\s/.test(this.currentChar)) {
                this.skipWhitespace();
                continue;
            }

            if (/[A-Ha-h]/.test(this.currentChar)) {
                const token: Token = { type: tokenTypes.VARIABLE, value: this.currentChar.toUpperCase() };
                this.advance();
                return token;
            }
            
            if (/[01]/.test(this.currentChar)) {
                const token: Token = { type: tokenTypes.CONSTANT, value: parseInt(this.currentChar) };
                this.advance();
                return token;
            }

            if (["&", "|", "^", "!", "#", "$", "="].includes(this.currentChar)) {
                const token: Token = { type: tokenTypes.OPERATOR, value: this.currentChar };
                this.advance();
                return token;
            }

            if (this.currentChar === "(") {
                this.advance();
                return { type: tokenTypes.LPAREN, value: "(" };
            }

            if (this.currentChar === ")") {
                this.advance();
                return { type: tokenTypes.RPAREN, value: ")" };
            }

            throw new Error(`Invalid character: ${this.currentChar}`);
        }

        return { type: tokenTypes.EOF, value: null };
    }
}

/**
 * Parser for logical expressions.
 * 
 * The parser processes a token stream provided by a Lexer and generates an abstract syntax tree (AST) for logical expressions.
 * Supports variables, constants, parenthesized expressions, unary and binary operators, and implicit AND connections.
 * 
 * @class
 * @param {Lexer} lexer - The lexer that provides tokens for the parser.
 */
export class Parser {
    lexer: Lexer;
    currentToken: Token;

    constructor(lexer: Lexer) {
        this.lexer = lexer;
        this.currentToken = this.lexer.getNextToken();
    }

    eat(tokenType: TokenType): void {
        if (this.currentToken.type === tokenType) {
            this.currentToken = this.lexer.getNextToken();
        } else {
            throw new Error(`Parsing error: Expected ${tokenType}, got ${this.currentToken.type}`);
        }
    }

    factor(): ASTNode {
        const token = this.currentToken;

        if (token.type === tokenTypes.VARIABLE) {
            this.eat(tokenTypes.VARIABLE);
            return new VariableNode(token.value);
        } else if (token.type === tokenTypes.CONSTANT) {
            this.eat(tokenTypes.CONSTANT);
            return new ConstantNode(token.value);
        } else if (token.type === tokenTypes.LPAREN) {
            this.eat(tokenTypes.LPAREN);
            const node = this.expression();
            this.eat(tokenTypes.RPAREN);
            return node;
        } else if (token.type === tokenTypes.OPERATOR && token.value === '!') {
            this.eat(tokenTypes.OPERATOR);
            return new UnaryOpNode('!', this.factor());
        } else {
            throw new Error(`Parsing error: Unexpected token ${token.type}`);
        }
    }

    term(): ASTNode {
        let node = this.factor();
        while (true) {
            if (this.currentToken.type === tokenTypes.OPERATOR && ['&', '^', '#', '='].includes(this.currentToken.value)) {
                const token = this.currentToken;
                this.eat(tokenTypes.OPERATOR);
                node = new BinaryOpNode(token.value, node, this.factor());
                continue;
            }
            const nextToken = this.currentToken;
            if (
                nextToken.type === tokenTypes.VARIABLE ||
                nextToken.type === tokenTypes.CONSTANT ||
                nextToken.type === tokenTypes.LPAREN ||
                (nextToken.type === tokenTypes.OPERATOR && nextToken.value === '!')
            ) {
                node = new BinaryOpNode('&', node, this.factor());
                continue;
            }
            break;
        }
        return node;
    }

    expression(): ASTNode {
        let node = this.term();
        while (this.currentToken.type === tokenTypes.OPERATOR && ['|', '$'].includes(this.currentToken.value)) {
            const token = this.currentToken;
            this.eat(tokenTypes.OPERATOR);
            node = new BinaryOpNode(token.value, node, this.term());
        }
        return node;
    }

    parse(): ASTNode {
        const node = this.expression();
        if (this.currentToken.type !== tokenTypes.EOF) {
            throw new Error('Parsing error: Extra characters at end of expression');
        }
        return node;
    }
}

/**
 * Represents an abstract syntax tree (AST) for boolean expressions.
 * 
 * This class parses a boolean expression, represents it as an AST, and provides methods for string, LaTeX, and tree representations as well as evaluation.
 * 
 * @class
 * @param {string} expression - The boolean expression to be parsed.
 */
export default class AST {
    #root: ASTNode;

    constructor(expression: string) {
        const lexer = new Lexer(expression);
        const parser = new Parser(lexer);
        this.#root = parser.parse();
    }

    #stringifyNode(node: ASTNode, parentPrecedence: number = 0, isLatex: boolean = false): string {
        const precedence: Record<string, number> = { '|': 1, '$': 1, '^': 2, '=': 2, '&': 3, '#': 3, '!': 4 };

        if (node instanceof VariableNode) return node.name;
        if (node instanceof ConstantNode) return String(node.value);

        if (node instanceof UnaryOpNode) {
            const opPrec = precedence[node.operator];
            if (isLatex) {
                const operandStr = this.#stringifyNode(node.operand, 0, true);
                return `\\overline{${operandStr}}`;
            } else {
                const operandStr = this.#stringifyNode(node.operand, opPrec, false);
                return `!${operandStr}`;
            }
        }

        if (node instanceof BinaryOpNode) {
            const opPrec = precedence[node.operator];

            if (isLatex) {
                // Handle NAND, NOR, XNOR with standard overline notation
                if (node.operator === '#') { // NAND
                    const inner = this.#stringifyNode(new BinaryOpNode('&', node.left, node.right), 0, true);
                    return `\\overline{${inner}}`;
                }
                if (node.operator === '$') { // NOR
                    const inner = this.#stringifyNode(new BinaryOpNode('|', node.left, node.right), 0, true);
                    return `\\overline{${inner}}`;
                }
                if (node.operator === '=') { // XNOR
                    const inner = this.#stringifyNode(new BinaryOpNode('^', node.left, node.right), 0, true);
                    return `\\overline{${inner}}`;
                }
            }

            const leftStr = this.#stringifyNode(node.left, opPrec, isLatex);
            const rightStr = this.#stringifyNode(node.right, opPrec, isLatex);

            let str: string;
            if (isLatex) {
                const operatorMap: Record<string, string> = { '&': ' \\& ', '|': ' \\lor ', '^': ' \\oplus ' };
                str = `${leftStr}${operatorMap[node.operator]}${rightStr}`;
            } else {
                const operatorMap: Record<string, string> = {
                    '&': '&', '|': '|', '^': '^',
                    '#': 'NAND', '$': 'NOR', '=': 'XNOR'
                };
                str = `${leftStr} ${operatorMap[node.operator]} ${rightStr}`;
            }

            if (opPrec < parentPrecedence) {
                return `(${str})`;
            }
            return str;
        }
        return '';
    }

    #evaluateNode(node: ASTNode, variableValues: Record<string, 0 | 1>): number {
        if (node instanceof ConstantNode) return node.value;
        if (node instanceof VariableNode) {
            if (variableValues[node.name] === undefined) {
                throw new Error(`Undefined variable: ${node.name}`);
            }
            return variableValues[node.name];
        }
        if (node instanceof UnaryOpNode) {
            const operandValue = this.#evaluateNode(node.operand, variableValues);
            return operandValue ? 0 : 1; // Negation is the only unary operation in this context
        }
        if (node instanceof BinaryOpNode) {
            const leftValue = this.#evaluateNode(node.left, variableValues);
            const rightValue = this.#evaluateNode(node.right, variableValues);
            switch (node.operator) {
                case '&': return leftValue && rightValue ? 1 : 0;
                case '|': return leftValue || rightValue ? 1 : 0;
                case '^': return leftValue !== rightValue ? 1 : 0;
                case '#': return (leftValue && rightValue) ? 0 : 1; // NAND
                case '$': return (leftValue || rightValue) ? 0 : 1; // NOR
                case '=': return (leftValue === rightValue) ? 1 : 0; // XNOR
            }
        }
        throw new Error('Invalid AST node');
    }

    toString(): string {
        return this.#stringifyNode(this.#root, 0, false);
    }

    toLatex(): string {
        return this.#stringifyNode(this.#root, 0, true);
    }

    evaluate(variableValues: Record<string, 0 | 1>): number {
        return this.#evaluateNode(this.#root, variableValues);
    }
}

/**
 * Normalizes a boolean expression string by replacing various logical operator representations
 * (including words, symbols, and alternative notations) with standardized symbols.
 *
 * Supported replacements include:
 * - 'nand', 'NAND', and '!∗' to '#'
 * - 'nor', 'NOR', and '!+' to '$'
 * - 'xnor', 'XNOR', and '!^' to '='
 * - 'and', 'AND', '*', '∧' to '&'
 * - 'or', 'OR', '+', '∨' to '|'
 * - 'not', 'NOT', '¬', '~' to '!'
 * - 'xor', 'XOR', '⊕' to '^'
 *
 * @param expr - The input boolean expression as a string.
 * @returns The normalized boolean expression string with standardized operator symbols.
 */
export function normalizeExpression(expr: string): string {
    let normalized = expr.trim();

    normalized = normalized.replace(/\b(nand|NAND)\b/g, '#');
    normalized = normalized.replace(/![\*]/g, '#'); 

    normalized = normalized.replace(/\b(nor|NOR)\b/g, '$');
    normalized = normalized.replace(/![+]/g, '$');

    normalized = normalized.replace(/\b(xnor|XNOR)\b/g, '=');
    normalized = normalized.replace(/![\^]/g, '=');

    normalized = normalized.replace(/\b(and|AND)\b/g, '&');
    normalized = normalized.replace(/\b(or|OR)\b/g, '|');
    normalized = normalized.replace(/\b(not|NOT)\s*/g, '!'); 
    normalized = normalized.replace(/\b(xor|XOR)\b/g, '^');

    normalized = normalized.replace(/[*∧]/g, '&');
    normalized = normalized.replace(/[+∨]/g, '|');
    normalized = normalized.replace(/[¬~]/g, '!');
    normalized = normalized.replace(/[⊕]/g, '^');

    return normalized;
}
