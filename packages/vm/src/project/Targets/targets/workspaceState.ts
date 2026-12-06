/**
 * 在 Blockly 的序列化工作区数据上删除、移动积木。
 *
 * 这里没有直接复用 `Blockly.serialization` 的公开 API：`save` / `append`
 * 都需要真实的 `Block` 实例，而 VM 只持有序列化数据。
 * 因此下面的逻辑参照 Blockly 公开实现中的连接模型：
 * - 一个积木只可能位于顶层 `blocks`、`next` 或 `inputs` 的连接中；
 * - 一个连接可以同时保存 `shadow` 与 `block`，删除/移动时要保留另一侧；
 * - 连接到已被占用的 `next` 时，原积木链会接到被移动积木链的末端
 *   （见 `blockly/core/events/events_block_move.ts` 与 `serialization/blocks.ts`）。
 *
 * @author AI
 */
import type { IWorkspaceState, TBlockState } from 'astratch-blockly';

/** 序列化数据中的连接状态 */
type TBlockConnectionState = NonNullable<TBlockState['next']>;

/** 积木应该插入的位置 */
export interface IBlockPlacement {
    parentID: string;
    /** 父积木的输入名；不传表示父积木的 next */
    inputName?: string;
    /** 插入到连接上的哪个字段 */
    kind: 'block' | 'shadow';
}

/** 一个连接中可能保存积木状态的两个字段 */
const CONNECTION_CHILD_KEYS = ['block', 'shadow'] as const;

/** 取得积木直接连接的所有子积木（包含 shadow） */
export function getChildBlocks(block: TBlockState): TBlockState[] {
    const children: TBlockState[] = [];
    if (block.next) {
        for (const key of CONNECTION_CHILD_KEYS) {
            const child = block.next[key];
            if (child) children.push(child);
        }
    }
    if (block.inputs) {
        for (const connection of Object.values(block.inputs)) {
            for (const key of CONNECTION_CHILD_KEYS) {
                const child = connection[key];
                if (child) children.push(child);
            }
        }
    }
    return children;
}

/** 在单个积木（包含其所有后代）中查找指定 ID 的积木，不修改数据 */
export function findBlockInState(block: TBlockState, id: string): TBlockState | undefined {
    if (block.id === id) return block;
    for (const child of getChildBlocks(block)) {
        const found = findBlockInState(child, id);
        if (found) return found;
    }
    return undefined;
}

/** 在顶层积木列表中查找指定 ID 的积木（包含所有后代），不修改数据 */
export function findBlockInList(blocks: TBlockState[], id: string): TBlockState | undefined {
    const topBlock = blocks.find(block => block.id === id);
    if (topBlock) return topBlock;
    for (const block of blocks) {
        const found = findBlockInState(block, id);
        if (found) return found;
    }
    return undefined;
}

/**
 * 用积木自身的序列化状态替换数据中的对应积木。
 * 坐标与 next 链保持不变；默认保留旧 inputs，传 `replaceInputs` 时用新状态里的 inputs。
 */
export function updateBlockOwnState(
    blocks: TBlockState[],
    data: TBlockState,
    replaceInputs = false,
): TBlockState | undefined {
    if (!data.id) return undefined;
    const block = findBlockInList(blocks, data.id);
    if (!block) return undefined;

    const x = block.x;
    const y = block.y;
    const next = block.next;
    const inputs = block.inputs;

    for (const key of Object.keys(block)) Reflect.deleteProperty(block, key);
    Object.assign(block, data);

    if (x !== undefined) block.x = x;
    if (y !== undefined) block.y = y;
    if (next) block.next = next;
    if (!replaceInputs && inputs) block.inputs = inputs;
    return block;
}

/** 只更新指定积木的单个字段 */
export function changeBlockFieldInWorkspace(
    blocks: TBlockState[],
    id: string,
    name: string,
    value: unknown,
): TBlockState | undefined {
    const block = findBlockInList(blocks, id);
    if (!block) return undefined;
    block.fields ??= {};
    block.fields[name] = value;
    return block;
}

/**
 * 从连接中摘下指定积木及其后代。
 * 若连接上还挂着 shadow（或 block），则保留另一侧。
 */
export function takeBlockFromConnection(
    connection: TBlockConnectionState,
    id: string,
): TBlockState | undefined {
    for (const key of CONNECTION_CHILD_KEYS) {
        const child = connection[key];
        if (!child) continue;
        if (child.id === id) {
            // Reflect 而非 delete：key 是变量，避免触发 no-dynamic-delete
            Reflect.deleteProperty(connection, key);
            return child;
        }
        const taken = takeBlockFromState(child, id);
        if (taken) return taken;
    }
    return undefined;
}

/** 从积木的 `next` / `inputs` 中摘下指定积木及其后代 */
export function takeBlockFromState(parent: TBlockState, id: string): TBlockState | undefined {
    if (parent.next) {
        const taken = takeBlockFromConnection(parent.next, id);
        if (taken) {
            // 连接为空时清理掉，保持序列化数据干净
            if (!parent.next.block && !parent.next.shadow) delete parent.next;
            return taken;
        }
    }
    if (parent.inputs) {
        for (const [name, connection] of Object.entries(parent.inputs)) {
            const taken = takeBlockFromConnection(connection, id);
            if (taken) {
                if (!connection.block && !connection.shadow) {
                    Reflect.deleteProperty(parent.inputs, name);
                    if (Object.keys(parent.inputs).length === 0) delete parent.inputs;
                }
                return taken;
            }
        }
    }
    return undefined;
}

/** 从顶层积木列表中摘下指定积木及其后代 */
export function takeBlockFromList(blocks: TBlockState[], id: string): TBlockState | undefined {
    const index = blocks.findIndex(block => block.id === id);
    if (index !== -1) return blocks.splice(index, 1)[0];

    for (const block of blocks) {
        const taken = takeBlockFromState(block, id);
        if (taken) return taken;
    }
    return undefined;
}

/** 在单个积木的后代中查找指定积木的父积木 ID */
function findBlockParentIDInState(parent: TBlockState, id: string): string | undefined {
    for (const child of getChildBlocks(parent)) {
        if (child.id === id) return parent.id;
        const found = findBlockParentIDInState(child, id);
        if (found !== undefined) return found;
    }
    return undefined;
}

/** 查找指定积木的父积木 ID，顶层积木返回 undefined */
function findBlockParentID(blocks: TBlockState[], id: string): string | undefined {
    for (const block of blocks) {
        const found = findBlockParentIDInState(block, id);
        if (found !== undefined) return found;
    }
    return undefined;
}

/**
 * 取得积木当前所在的位置：
 * 顶层积木返回坐标，其它积木返回父积木 ID。
 * 找不到积木时返回 undefined。
 */
export function getBlockPosition(
    blocks: TBlockState[],
    id: string,
): { x: number; y: number } | string | undefined {
    const topBlock = blocks.find(block => block.id === id);
    if (topBlock) return { x: topBlock.x ?? 0, y: topBlock.y ?? 0 };
    return findBlockParentID(blocks, id);
}

export function getNextChainTail(block: TBlockState): TBlockState {
    let tail = block;
    while (tail.next?.block) tail = tail.next.block;
    return tail;
}

/**
 * 把积木挂到 `parent` 的 `next` 后面。
 *
 * 与 Blockly 连接被占用的 `next` 时一致：`parent` 原来的下一块会接到
 * 被移动积木链的末端，而不是被覆盖。
 */
export function attachBlockToNext(
    block: TBlockState,
    parent: TBlockState,
    kind: 'block' | 'shadow' = 'block',
): void {
    // 非顶层积木不保存坐标，和 Blockly 的序列化结果保持一致
    delete block.x;
    delete block.y;

    if (kind === 'shadow') {
        const next = parent.next ?? {};
        next.shadow = block;
        parent.next = next;
        return;
    }

    const oldNextBlock = parent.next?.block;
    if (parent.next) {
        // 保留连接上的 shadow，只把原来的下一块让出来
        Reflect.deleteProperty(parent.next, 'block');
    }

    if (oldNextBlock) {
        const tail = getNextChainTail(block);
        const tailNext = tail.next ?? {};
        tailNext.block = oldNextBlock;
        tail.next = tailNext;
    }

    const next = parent.next ?? {};
    next.block = block;
    parent.next = next;
}

/** 把积木挂到 `parent` 的指定输入连接上，保留连接上的 shadow */
export function attachBlockToInput(
    block: TBlockState,
    parent: TBlockState,
    inputName: string,
    kind: 'block' | 'shadow' = 'block',
): void {
    delete block.x;
    delete block.y;

    const inputs = parent.inputs ?? {};
    const connection = inputs[inputName] ?? {};
    connection[kind] = block;
    inputs[inputName] = connection;
    parent.inputs = inputs;
}

/** 按 placement 把积木插入父积木的 next 或指定输入 */
export function placeBlockState(
    parent: TBlockState,
    block: TBlockState,
    placement: IBlockPlacement,
): void {
    if (placement.inputName) {
        attachBlockToInput(block, parent, placement.inputName, placement.kind);
    } else {
        attachBlockToNext(block, parent, placement.kind);
    }
}

/**
 * 删除指定 ID 的积木及其后代。
 * @returns 是否找到了该积木
 */
export function deleteBlockFromWorkspace(workspace: IWorkspaceState, id: string): boolean {
    return takeBlockFromList(workspace.blocks, id) !== undefined;
}

/**
 * 移动指定 ID 的积木。
 *
 * - `newPos` 为坐标时，把积木（连同其后面的整条链）移到顶层；
 * - `newPos` 为字符串时，把它挂到对应积木的 `next` 下；
 * - 同时给了 `newInputName` 时，改挂到对应输入连接上。
 *
 * @returns 是否成功移动
 */
export function moveBlockInWorkspace(
    workspace: IWorkspaceState,
    id: string,
    newPos: { x: number; y: number } | string,
    newInputName?: string,
    kind: 'block' | 'shadow' = 'block',
): boolean {
    const block = findBlockInList(workspace.blocks, id);
    if (!block) return false;

    if (typeof newPos === 'string') {
        // 不能挂到自己或自己的后代上，否则会形成环
        if (newPos === id || findBlockInState(block, newPos)) return false;

        const parent = findBlockInList(workspace.blocks, newPos);
        if (!parent) return false;

        const taken = takeBlockFromList(workspace.blocks, id);
        if (!taken) return false;

        if (newInputName) attachBlockToInput(taken, parent, newInputName, kind);
        else attachBlockToNext(taken, parent, kind);
        return true;
    }

    const taken = takeBlockFromList(workspace.blocks, id);
    if (!taken) return false;

    taken.x = newPos.x;
    taken.y = newPos.y;
    workspace.blocks.push(taken);
    return true;
}
