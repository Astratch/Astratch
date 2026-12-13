/**
 * 工作区对应的「逻辑文档」标识。
 *
 * 同一个 target 可以被多个面板同时打开，它们对应同一份文档，只是不同的
 * Blockly 工作区视图。跨工作区拖拽时，如果源和目标是同一份文档，
 * 搬过去只会给 VM 插一份同 id 的积木（随后又被删除），还会触发整个工作区重载，
 * 所以这种搬运必须跳过。
 *
 * @author AI
 */
import type * as Blockly from 'blockly';

const scopes = new WeakMap<Blockly.WorkspaceSvg, string>();

/** 标记工作区对应的逻辑文档，例如 `entity:xxx` / `module:xxx`。 */
export function setWorkspaceScope(workspace: Blockly.WorkspaceSvg, scope: string) {
    scopes.set(workspace, scope);
}

/** 两个工作区是否显示同一份文档。 */
export function isSameWorkspaceScope(a: Blockly.WorkspaceSvg, b: Blockly.WorkspaceSvg): boolean {
    const scope = scopes.get(a);
    return !!scope && scope === scopes.get(b);
}
