/**
 * @author AI
 * @checked
 * 多选工作区的快捷键：复制 / 剪切 / 粘贴 / 删除 / 全选。
 *
 * 剪贴板使用全局单例 {@link ashClipboard}，复制与粘贴不再绑定同一个工作区，
 * 因此可以在不同编辑器面板之间复制、剪切、粘贴积木。
 */
import * as Blockly from 'blockly';
import { t } from 'astratch-i18n';
import { ashClipboard } from './clipboard';
import { ashMultiSelectorManager } from './multiSelector';
import { deleteSelectedBlocks } from './selection';

/** 为多选工作区替换快捷键 */
export const registerMultiSelectShortcuts = () => {
    const registry = Blockly.ShortcutRegistry.registry;
    const names = Blockly.ShortcutItems.names;

    registry.unregister(names.DELETE);
    registry.register(
        {
            name: names.DELETE,
            preconditionFn(workspace, scope) {
                const focused = scope.focusedNode;
                const manager = ashMultiSelectorManager.getWorkspace(workspace.id);
                const selected = manager?.getSelectedBlocks() ?? [];
                const result =
                    !workspace.isReadOnly() &&
                    ((Blockly.isDeletable(focused) && focused.isDeletable()) ||
                        selected.some(selection => selection.blockSvg.isDeletable())) &&
                    !workspace.isDragging() &&
                    !Blockly.getFocusManager().ephemeralFocusTaken();
                if (!result) workspace.getAudioManager().playErrorBeep();
                return result;
            },
            callback(workspace, e) {
                e.preventDefault();
                deleteSelectedBlocks(workspace);
                return true;
            },
            keyCodes: [Blockly.utils.KeyCodes.DELETE, Blockly.utils.KeyCodes.BACKSPACE],
            displayText: () => Blockly.Msg['SHORTCUTS_DELETE'],
        },
        true,
    );

    registry.unregister(names.COPY);
    registry.register(
        {
            name: names.COPY,
            preconditionFn(workspace) {
                const result =
                    !workspace.isDragging() &&
                    !Blockly.getFocusManager().ephemeralFocusTaken() &&
                    ashClipboard.canCopy(workspace);
                if (!result) workspace.getAudioManager().playErrorBeep();
                return result;
            },
            callback(workspace, e) {
                e.preventDefault();
                return ashClipboard.copy(workspace);
            },
            keyCodes: [
                registry.createSerializedKey(Blockly.utils.KeyCodes.C, [
                    Blockly.utils.KeyCodes.CTRL_CMD,
                ]),
            ],
            displayText: () => Blockly.Msg['COPY_SHORTCUT'],
        },
        true,
    );

    registry.unregister(names.CUT);
    registry.register(
        {
            name: names.CUT,
            preconditionFn(workspace) {
                const result =
                    !workspace.isReadOnly() &&
                    !workspace.isDragging() &&
                    !Blockly.getFocusManager().ephemeralFocusTaken() &&
                    ashClipboard.canCopy(workspace);
                if (!result) workspace.getAudioManager().playErrorBeep();
                return result;
            },
            callback(workspace, e) {
                e.preventDefault();
                return ashClipboard.cut(workspace);
            },
            keyCodes: [
                registry.createSerializedKey(Blockly.utils.KeyCodes.X, [
                    Blockly.utils.KeyCodes.CTRL_CMD,
                ]),
            ],
            displayText: () => Blockly.Msg['CUT_SHORTCUT'],
        },
        true,
    );

    // 只粘贴到「当前」工作区；Blockly 默认只会粘回复制来源工作区
    registry.unregister(names.PASTE);
    registry.register(
        {
            name: names.PASTE,
            preconditionFn(workspace) {
                const target = workspace.isFlyout ? workspace.targetWorkspace : workspace;
                const result =
                    !!target &&
                    ashClipboard.hasData() &&
                    !target.isReadOnly() &&
                    !target.isDragging() &&
                    !Blockly.getFocusManager().ephemeralFocusTaken();
                if (!result) workspace.getAudioManager().playErrorBeep();
                return result;
            },
            callback(workspace, e) {
                e.preventDefault();
                const result = ashClipboard.pasteFromShortcut(workspace, e);
                if (!result) workspace.getAudioManager().playErrorBeep();
                return result;
            },
            keyCodes: [
                registry.createSerializedKey(Blockly.utils.KeyCodes.V, [
                    Blockly.utils.KeyCodes.CTRL_CMD,
                ]),
            ],
            displayText: () => Blockly.Msg['PASTE_SHORTCUT'],
        },
        true,
    );

    registry.register(
        {
            name: 'selectAll',
            callback(workspace, e) {
                e.preventDefault();
                const manager = ashMultiSelectorManager.getWorkspace(workspace.id);
                workspace.getAllBlocks().forEach(block => {
                    if (block && block.isMovable() && !block.isDeadOrDying() && !block.isShadow())
                        manager?.selectBlock(block, false);
                });
                manager?.focusLastBlock();
                return true;
            },
            keyCodes: [
                registry.createSerializedKey(Blockly.utils.KeyCodes.A, [
                    Blockly.utils.KeyCodes.CTRL_CMD,
                ]),
            ],
            displayText: () => t('gui:command.selectAll.name'),
        },
        true,
    );
};
