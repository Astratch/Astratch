import type { Project } from '..';
// import { generate, type GeneratorResult } from '@babel/generator';
import * as t from '@babel/types';
import type { IBlockly, TOPCODES_VALUE } from 'astratch-blockly';

const statement = (
    sort: string,
    command: string,
    ...args: (t.Expression | t.SpreadElement | t.ArgumentPlaceholder)[]
) =>
    t.expressionStatement(
        t.callExpression(
            t.memberExpression(
                t.memberExpression(t.identifier('Astratch'), t.identifier(sort)),
                t.identifier(command),
            ),
            args,
        ),
    );

function compileBlock(
    targetID: string,
    block: IBlockly.serialization.blocks.State,
):
    | t.ExpressionStatement[]
    | t.ExpressionStatement
    | t.UnaryExpression
    | t.NumericLiteral
    | undefined {
    const type = block.type as TOPCODES_VALUE;
    // console.log(block);
    switch (type) {
        case 'motion.forward': {
            const input = block.inputs?.STEPS;
            const inputBlock = input?.block ?? input?.shadow;
            if (!inputBlock) throw new Error(`Compiling: "${block.type}" lost "STEPS" value.`);
            const inputAST = compileBlock(targetID, inputBlock);

            return statement('motion', 'forward', inputAST as unknown as t.Expression);
        }
        case 'motion.moveTo': {
            const input = block.inputs?.TARGETS;
            const inputBlock = input?.block ?? input?.shadow;
            if (!inputBlock) throw new Error(`Compiling:"${block.type}" lost "TARGETS" value.`);
            const inputAST = compileBlock(targetID, inputBlock);

            return statement('motion', 'moveTo', inputAST as unknown as t.Expression);
        }
        case 'motion.setX':
        case 'motion.changeX': {
            const input = block.inputs?.X;
            const inputBlock = input?.block ?? input?.shadow;
            if (!inputBlock) throw new Error(`Compiling:"${block.type}" lost "X" value.`);
            const inputAST = compileBlock(targetID, inputBlock);

            return statement(
                'motion',
                type === 'motion.changeX' ? 'changeX' : 'setX',
                inputAST as unknown as t.Expression,
            );
        }
        case 'motion.setY':
        case 'motion.changeY': {
            const input = block.inputs?.Y;
            const inputBlock = input?.block ?? input?.shadow;
            if (!inputBlock) throw new Error(`Compiling:"${block.type}" lost "Y" value.`);
            const inputAST = compileBlock(targetID, inputBlock);

            return statement(
                'motion',
                type === 'motion.changeY' ? 'changeY' : 'setY',
                inputAST as unknown as t.Expression,
            );
        }
        case 'motion.setXY': {
            // const isArrayInput = (block.extraState as Record<string, any> | undefined)
            //     ?.isArrayInput as boolean;
            // if (isArrayInput) {
            // }
            const [inputX, inputY] = [block.inputs?.moveValue_x, block.inputs?.moveValue_y];
            const [inputXBlock, inputYBlock] = [
                inputX?.block ?? inputX?.shadow,
                inputY?.block ?? inputY?.shadow,
            ];
            if (!(inputXBlock && inputYBlock))
                throw new Error(`Compiling:"${block.type}" lost "Y"/"X" value.`);
            const [inputXAST, inputYAST] = [
                compileBlock(targetID, inputXBlock),
                compileBlock(targetID, inputYBlock),
            ];

            return [
                statement('motion', 'setX', inputXAST as unknown as t.Expression),
                statement('motion', 'setY', inputYAST as unknown as t.Expression),
            ];
        }
        case 'type.number': {
            const value = block.fields?.NUM as number | undefined;
            if (!Number.isFinite(value))
                throw new Error(`Compiling: "${block.type}" lost value ( block.fields.NUM ).`);
            return value! < 0
                ? t.unaryExpression('-', t.numericLiteral(Math.abs(value!)))
                : t.numericLiteral(value!);
        }
    }
}

function compileProject(project: Project) {
    project.getTargets.targets.entities.forEach(entity => {
        const info = entity.serialize();
        info.workspaceData.workspace.blocks.forEach(block => {
            const scriptAST = compileBlock(entity.id, block);
            if (!scriptAST) return;
        });
    });
}

export { compileProject };
