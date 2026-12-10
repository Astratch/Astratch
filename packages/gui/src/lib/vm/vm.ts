/**
 * VM 的数据模型现在直接运行在主线程。
 * 只有后续的 runtime（执行）和 typeCheck（后台类型检查）需要 Worker。
 */
import { vm as astratchVM } from 'astratch-vm';
import { isChildWindow, parentWindow } from '../../utils/window';
const vm = isChildWindow ? parentWindow!.Astratch!.vm : astratchVM;
export { vm };
export type { VM } from 'astratch-vm';
