import * as Blockly from 'blockly';
import { ashMultiSelectorManager } from './multiSelector';

/** 收集当前工作区里可以被复制的积木（多选优先，其次焦点积木）。 */
export function getCopyableBlocks(workspace: Blockly.WorkspaceSvg): Blockly.BlockSvg[] {
    const selected = (ashMultiSelectorManager.getWorkspace(workspace.id)?.getSelectedBlocks() ?? [])
        .map(selection => selection.blockSvg)
        .filter(block => !block.isDeadOrDying() && block.isMovable() && block.isDeletable());
    if (selected.length) return selected;

    const focused = Blockly.getFocusManager().getFocusedNode();
    return focused instanceof Blockly.BlockSvg &&
        !focused.isDeadOrDying() &&
        focused.isMovable() &&
        focused.isDeletable()
        ? [focused]
        : [];
}

/** 删除当前选中的积木。 */
export function deleteSelectedBlocks(workspace: Blockly.WorkspaceSvg): void {
    const focused = Blockly.getFocusManager().getFocusedNode();
    const manager = ashMultiSelectorManager.getWorkspace(workspace.id);

    const toDelete = new Set<Blockly.BlockSvg>();
    if (focused instanceof Blockly.BlockSvg) toDelete.add(focused);
    for (const selection of manager?.getSelectedBlocks() ?? []) {
        toDelete.add(selection.blockSvg);
    }

    Blockly.Events.setGroup(true);
    try {
        workspace.hideChaff();
        for (const block of toDelete) {
            if (block.isDeadOrDying() || block.isInFlyout) continue;
            if (!block.isDeletable()) continue;
            if (block.outputConnection) block.dispose(false, true);
            else block.dispose(true, true);
        }
    } finally {
        Blockly.Events.setGroup(false);
    }

    manager?.unselectAll();
}
