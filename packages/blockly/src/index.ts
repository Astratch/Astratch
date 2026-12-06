export { blocklyAdapter } from './blockly';

import * as Blockly from 'blockly/core';
import type * as IBlockly from 'blockly/core';
import { getToolbox } from './toolbox';
export { type IBlockly, Blockly };

export type TBlockState = IBlockly.serialization.blocks.State;
export interface IWorkspaceState {
    blocks: TBlockState[];
}
export const workspaceStateToBlocklyState = (
    wkState: IWorkspaceState,
): {
    blocks: { blocks: TBlockState[]; languageVersion: number };
} => ({
    blocks: { blocks: wkState.blocks, languageVersion: 0 },
});

export { getToolbox as getDefaultToolbox };

export { OPCODES, type TOPCODES_VALUE } from './toolbox/opcodes';
export * from './blockly';
