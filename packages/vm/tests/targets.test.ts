import { describe, expect, test } from 'vitest';
import type { TBlockState } from 'astratch-blockly';
import { Entity } from '../src/project/Targets/targets/entity';

interface IEventRecord {
    type: string;
    data: unknown;
}

const block = (id: string, extra: Partial<TBlockState> = {}): TBlockState => ({
    type: 'test',
    id,
    ...extra,
});

const createTarget = (blocks: TBlockState[] = [], events: IEventRecord[] = []) =>
    new Entity(
        {
            id: 'target',
            workspaceData: { script: {}, workspace: { blocks } },
        },
        (type: string, data: unknown) => {
            events.push({ type, data });
        },
    );

const ids = (blocks: TBlockState[]): string[] => blocks.map(item => item.id!);

describe('Target 的积木数据操作', () => {
    describe('deleteBlock', () => {
        test('删除顶层积木及其后面的链', () => {
            const target = createTarget([block('a', { next: { block: block('b') } }), block('c')]);

            expect(target.deleteBlock('a')).toBe(true);
            expect(ids(target.workspaceData.workspace.blocks)).toEqual(['c']);
        });

        test('删除 next 中的积木，并从父积木上摘除', () => {
            const target = createTarget([
                block('a', {
                    next: { block: block('b', { next: { block: block('c') } }) },
                }),
            ]);

            expect(target.deleteBlock('b')).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.id).toBe('a');
            expect(a.next).toBeUndefined();
        });

        test('删除 input 中的积木时保留 shadow', () => {
            const target = createTarget([
                block('a', {
                    inputs: {
                        VALUE: {
                            shadow: block('shadow'),
                            block: block('b'),
                        },
                    },
                }),
            ]);

            expect(target.deleteBlock('b')).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.inputs?.VALUE).toEqual({ shadow: block('shadow') });
        });

        test('找不到积木时返回 false', () => {
            const target = createTarget([block('a')]);
            expect(target.deleteBlock('missing')).toBe(false);
            expect(target.workspaceData.workspace.blocks).toHaveLength(1);
        });
    });

    describe('moveBlock', () => {
        test('传入坐标时把积木移到顶层', () => {
            const target = createTarget([
                block('a', {
                    next: {
                        block: block('b', {
                            x: 1,
                            y: 2,
                            next: { block: block('c') },
                        }),
                    },
                }),
            ]);

            expect(target.moveBlock('b', { x: 10, y: 20 })).toBe(true);
            const blocks = target.workspaceData.workspace.blocks;
            expect(ids(blocks)).toEqual(['a', 'b']);
            expect(blocks[0].next).toBeUndefined();
            expect(blocks[1]).toMatchObject({
                id: 'b',
                x: 10,
                y: 20,
                next: { block: { id: 'c' } },
            });
        });

        test('传入积木 ID 时挂到它的 next 下', () => {
            const target = createTarget([block('a'), block('b', { x: 1, y: 2 })]);

            expect(target.moveBlock('b', 'a')).toBe(true);
            const blocks = target.workspaceData.workspace.blocks;
            expect(ids(blocks)).toEqual(['a']);
            expect(blocks[0].next).toMatchObject({ block: { id: 'b' } });
            expect(blocks[0].next?.block?.x).toBeUndefined();
            expect(blocks[0].next?.block?.y).toBeUndefined();
        });

        test('next 已被占用时把原链接到被移动积木的末端', () => {
            const target = createTarget([
                block('a', {
                    next: { block: block('x', { next: { block: block('y') } }) },
                }),
                block('b', { next: { block: block('c') } }),
            ]);

            expect(target.moveBlock('b', 'a')).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            const chain: string[] = [];
            let current: TBlockState | undefined = a;
            while (current) {
                chain.push(current.id!);
                current = current.next?.block;
            }
            expect(chain).toEqual(['a', 'b', 'c', 'x', 'y']);
        });

        test('传入输入名时挂到对应输入连接并保留 shadow', () => {
            const target = createTarget([
                block('a', { inputs: { VALUE: { shadow: block('shadow') } } }),
                block('b', { x: 1, y: 2 }),
            ]);

            expect(target.moveBlock('b', 'a', undefined, 'VALUE')).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.inputs?.VALUE).toMatchObject({
                shadow: { id: 'shadow' },
                block: { id: 'b' },
            });
            expect(a.inputs?.VALUE.block?.x).toBeUndefined();
            expect(a.inputs?.VALUE.block?.y).toBeUndefined();
        });

        test('保留 next 连接上的 shadow', () => {
            const target = createTarget([
                block('a', {
                    next: { shadow: block('shadow') },
                }),
                block('b'),
            ]);

            expect(target.moveBlock('b', 'a')).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.next?.shadow).toEqual(block('shadow'));
            expect(a.next?.block?.id).toBe('b');
        });

        test('拒绝移动到自己的后代下', () => {
            const target = createTarget([block('a', { next: { block: block('b') } })]);

            expect(target.moveBlock('a', 'b')).toBe(false);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.id).toBe('a');
            expect(a.next?.block?.id).toBe('b');
        });

        test('找不到积木或目标积木时返回 false', () => {
            const target = createTarget([block('a')]);
            expect(target.moveBlock('missing', 'a')).toBe(false);
            expect(target.moveBlock('a', 'missing')).toBe(false);
            expect(target.moveBlock('missing', { x: 0, y: 0 })).toBe(false);
        });
    });

    describe('shadow 积木', () => {
        test('addBlock 按 placement 插入 input 的 shadow 槽位', () => {
            const target = createTarget([block('a')]);

            expect(
                target.addBlock(block('shadow'), undefined, {
                    parentID: 'a',
                    inputName: 'VALUE',
                    kind: 'shadow',
                }),
            ).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.inputs?.VALUE).toEqual({ shadow: block('shadow') });
        });

        test('shadow 插入 next 时不挤掉已有的正常积木', () => {
            const target = createTarget([block('a', { next: { block: block('b') } })]);

            target.addBlock(block('shadow'), undefined, {
                parentID: 'a',
                kind: 'shadow',
            });
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.next).toMatchObject({
                block: { id: 'b' },
                shadow: { id: 'shadow' },
            });
        });

        test('移动 shadow 到 input 时保留已有的正常积木', () => {
            const target = createTarget([
                block('a', { inputs: { VALUE: { block: block('b') } } }),
                block('shadow'),
            ]);

            expect(target.moveBlock('shadow', 'a', undefined, 'VALUE', 'shadow')).toBe(true);
            const a = target.workspaceData.workspace.blocks[0];
            expect(a.inputs?.VALUE).toMatchObject({
                block: { id: 'b' },
                shadow: { id: 'shadow' },
            });
        });

        test('父积木不存在时不把 shadow 放到顶层', () => {
            const target = createTarget([]);

            expect(
                target.addBlock(block('shadow'), undefined, {
                    parentID: 'missing',
                    inputName: 'VALUE',
                    kind: 'shadow',
                }),
            ).toBe(false);
            expect(target.workspaceData.workspace.blocks).toHaveLength(0);
        });
    });

    describe('EDIT_TARGET 事件', () => {
        test('addBlock 发出 add 事件', () => {
            const events: IEventRecord[] = [];
            const target = createTarget([], events);
            const added = block('x');

            target.addBlock(added);

            expect(events).toHaveLength(1);
            expect(events[0]).toEqual({
                type: 'EDIT_TARGET',
                data: {
                    targetID: 'target',
                    type: 'workspace',
                    event: {
                        type: 'add',
                        newBlockID: 'x',
                        block: added,
                    },
                },
            });
        });

        test('deleteBlock 成功后才发出 delete 事件', () => {
            const events: IEventRecord[] = [];
            const target = createTarget([block('a')], events);

            expect(target.deleteBlock('missing')).toBe(false);
            expect(events).toHaveLength(0);

            expect(target.deleteBlock('a')).toBe(true);
            expect(events).toEqual([
                {
                    type: 'EDIT_TARGET',
                    data: {
                        targetID: 'target',
                        type: 'workspace',
                        event: {
                            type: 'delete',
                            blockID: 'a',
                        },
                    },
                },
            ]);
        });

        test('moveBlock 发出 move 事件，旧位置为父积木 ID', () => {
            const events: IEventRecord[] = [];
            const target = createTarget([block('a', { next: { block: block('b') } })], events);

            expect(target.moveBlock('b', { x: 10, y: 20 })).toBe(true);
            expect(events).toEqual([
                {
                    type: 'EDIT_TARGET',
                    data: {
                        targetID: 'target',
                        type: 'workspace',
                        event: {
                            type: 'move',
                            blockID: 'b',
                            block: { type: 'test', id: 'b', x: 10, y: 20 },
                            oldPos: 'a',
                            newPos: { x: 10, y: 20 },
                        },
                    },
                },
            ]);
        });

        test('moveBlock 发出 move 事件，旧位置为坐标', () => {
            const events: IEventRecord[] = [];
            const target = createTarget([block('a', { x: 1, y: 2 }), block('b')], events);

            expect(target.moveBlock('a', 'b')).toBe(true);
            const event = events[0].data as {
                type: string;
                event: {
                    block: TBlockState;
                    oldPos: string | { x: number; y: number };
                    newPos: string | { x: number; y: number };
                };
            };
            expect(event.type).toBe('workspace');
            expect(event.event.oldPos).toEqual({ x: 1, y: 2 });
            expect(event.event.newPos).toBe('b');
            expect(event.event.block.x).toBeUndefined();
            expect(event.event.block.y).toBeUndefined();
        });

        test('changeBlock 替换积木状态时保留坐标和 next 链', () => {
            const events: IEventRecord[] = [];
            const target = createTarget(
                [
                    block('a', {
                        x: 1,
                        y: 2,
                        fields: { text: 'old' },
                        next: { block: block('b') },
                        inputs: { IF3: { shadow: block('s3') } },
                    }),
                ],
                events,
            );

            expect(
                target.changeBlock({ type: 'test', id: 'a', fields: { text: 'new' } }, 'ws-left'),
            ).toBe(true);

            const a = target.workspaceData.workspace.blocks[0];
            expect(a).toMatchObject({
                id: 'a',
                x: 1,
                y: 2,
                fields: { text: 'new' },
                next: { block: { id: 'b' } },
                inputs: { IF3: { shadow: { id: 's3' } } },
            });
            expect(events[0].data).toMatchObject({
                targetID: 'target',
                type: 'workspace',
                sourceWorkspaceID: 'ws-left',
                event: { type: 'change', block: a },
            });
        });

        test('changeBlock replaceInputs=true 时用新的输入结构替换旧的', () => {
            const target = createTarget([
                block('branch', {
                    extraState: { elseIfCount: 3, hasElse: true },
                    inputs: {
                        IF1: { shadow: block('s1') },
                        IF2: { shadow: block('s2') },
                        IF3: { shadow: block('s3') },
                    },
                }),
            ]);

            expect(
                target.changeBlock(
                    {
                        type: 'test',
                        id: 'branch',
                        extraState: { elseIfCount: 1, hasElse: true },
                        inputs: { IF1: { shadow: block('s1') } },
                    },
                    undefined,
                    true,
                ),
            ).toBe(true);

            const branch = target.workspaceData.workspace.blocks[0];
            expect(branch.extraState).toEqual({ elseIfCount: 1, hasElse: true });
            expect(branch.inputs).toEqual({ IF1: { shadow: block('s1') } });
            expect(branch.inputs?.IF3).toBeUndefined();
        });

        test('changeBlockField 只更新一个字段并发出 change 事件', () => {
            const events: IEventRecord[] = [];
            const target = createTarget(
                [block('a', { fields: { text: 'old' }, next: { block: block('b') } })],
                events,
            );

            expect(target.changeBlockField('a', 'text', 'new', 'ws-left')).toBe(true);

            const a = target.workspaceData.workspace.blocks[0];
            expect(a.fields).toEqual({ text: 'new' });
            expect(a.next).toMatchObject({ block: { id: 'b' } });
            expect(events[0].data).toMatchObject({
                type: 'workspace',
                sourceWorkspaceID: 'ws-left',
                event: { type: 'change', block: a },
            });
        });

        test('事件带上来源工作区 ID', () => {
            const events: IEventRecord[] = [];
            const target = createTarget([block('a'), block('b')], events);

            target.addBlock(block('c'), 'ws-left');
            target.moveBlock('a', 'b', 'ws-left');
            target.deleteBlock('b', 'ws-left');

            expect(events).toHaveLength(3);
            for (const event of events) {
                expect(event.data).toMatchObject({ sourceWorkspaceID: 'ws-left' });
            }
        });

        test('moveBlock 失败时不发事件', () => {
            const events: IEventRecord[] = [];
            const target = createTarget([block('a')], events);

            expect(target.moveBlock('a', 'missing')).toBe(false);
            expect(events).toHaveLength(0);
        });
    });
});
