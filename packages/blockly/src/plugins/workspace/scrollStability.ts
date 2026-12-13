/**
 * 内容尺寸变化时保持视口不动。
 *
 * Blockly 的 Scrollbar.resize() 在内容尺寸变化后会按「比例」重算滚动位置：
 *
 *   offsetRatio = (viewTop - scrollTop) / (scrollHeight - viewHeight)
 *   handleOffset = maxHandleOffset * offsetRatio
 *   → updateMetrics() → workspace.setMetrics({y: ratio}) → translate()
 *
 * 只要 scrollWidth/scrollHeight 变了（例如从工具箱拖出一个积木，主工作区多了一块），
 * 同一个 view 位置对应的比例就会变，重算出来的 translate 也随之改变，看起来就是
 * 「工作区里一有积木，视口就自己挪了一下」。
 *
 * 这里在 Scrollbar.resize() 之后把画布平移量恢复成变化前的值：
 * 内容变大时视口留在原地，滚动条滑块长度仍会正确更新。
 * 用户主动拖动滚动条走的是 set()/updateMetrics()，不经过 resize()，不受影响。
 *
 * @author AI
 */
import * as Blockly from 'blockly';

type WorkspaceInternals = Blockly.WorkspaceSvg & {
    scrollX: number;
    scrollY: number;
    translate(x: number, y: number): void;
    getMetrics(): Blockly.utils.Metrics;
};

/** Scrollbar 的 workspace 是 private，这里按运行时结构单独描述，避免交叉类型退化成 never。 */
interface ScrollbarInternals {
    workspace: WorkspaceInternals;
    resize(metrics?: Blockly.utils.Metrics): void;
}

let installed = false;

/** 安装视口稳定性补丁（幂等）。 */
export function installScrollStability() {
    if (installed) return;
    installed = true;

    const proto = Blockly.Scrollbar.prototype as unknown as {
        resize(metrics?: Blockly.utils.Metrics): void;
    };
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalResize = proto.resize;

    proto.resize = function (this: ScrollbarInternals, metrics?: Blockly.utils.Metrics) {
        const workspace = this.workspace;
        const beforeX = workspace?.scrollX;
        const beforeY = workspace?.scrollY;

        originalResize.call(this, metrics);

        // 工作区还没量过尺寸（scrollX/Y 不是数字）时不做恢复
        if (!Number.isFinite(beforeX) || !Number.isFinite(beforeY)) return;
        if (workspace.scrollX === beforeX && workspace.scrollY === beforeY) return;

        // resize 触发了按比例重算，把平移量拨回去，视口保持在原位置
        workspace.scrollX = beforeX;
        workspace.scrollY = beforeY;
        const m = workspace.getMetrics();
        if (!m) return;
        workspace.translate(beforeX + m.absoluteLeft, beforeY + m.absoluteTop);
    };
}
