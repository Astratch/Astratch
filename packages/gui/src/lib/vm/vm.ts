/**
 * VM 的数据模型现在直接运行在主线程。
 * 只有后续的 runtime（执行）和 typeCheck（后台类型检查）需要 Worker。
 */
import { vm } from 'astratch-vm';

export { vm };
export type { VM } from 'astratch-vm';
