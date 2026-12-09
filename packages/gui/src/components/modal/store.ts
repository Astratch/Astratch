/**
 * 浮动窗口的数据与命令式入口。
 * 和 UI 分开是为了让 `index.tsx` 只导出组件（Fast Refresh 要求）。
 * @author AI
 */
import type { ReactNode } from 'react';
import { create } from 'zustand';

export interface OpenModalOptions {
    title?: string;
    renderer: (close: () => void) => ReactNode;
    width?: number;
    height?: number;
    id?: string;
}

export interface IModalItem {
    id: string;
    title: string;
    renderer: (close: () => void) => ReactNode;
    width: number;
    height: number;
    zIndex: number;
}

interface IModalStore {
    items: IModalItem[];
    open: (options: OpenModalOptions) => string;
    close: (id: string) => void;
    changeRenderer: (id: string, renderer: () => ReactNode, name: string) => void;
    toFront: (id: string) => void;
}

export const useModalStore = create<IModalStore>((set, get) => ({
    items: [],
    open(options) {
        const id = crypto.randomUUID();
        const topZIndex = get().items.reduce((max, item) => Math.max(max, item.zIndex), 0);
        set(state => ({
            items: [
                ...state.items,
                {
                    id: options.id ?? id,
                    title: options.title ?? '',
                    renderer: options.renderer,
                    width: options.width ?? 480,
                    height: options.height ?? 360,
                    zIndex: topZIndex + 1,
                },
            ],
        }));
        return id;
    },
    changeRenderer(id, renderer, name) {
        const items = [...get().items];
        const index = items.findIndex(item => item.id === id);
        if (index === -1) return;
        const modal = get().items[index];
        modal.renderer = renderer;
        modal.title = name;
        set(state => ({
            ...state,
            items,
        }));
    },
    close(id) {
        set(state => ({ items: state.items.filter(item => item.id !== id) }));
    },
    toFront(id) {
        const { items } = get();
        const topZIndex = items.reduce((max, item) => Math.max(max, item.zIndex), 0);
        const target = items.find(item => item.id === id);
        if (!target || target.zIndex === topZIndex) return;
        set(state => ({
            items: state.items.map(item =>
                item.id === id ? { ...item, zIndex: topZIndex + 1 } : item,
            ),
        }));
    },
}));

/**
 * 打开一个窗口。
 * ```ts
 * const modal = openModal({ title: '设置', render: () => <Settings /> });
 * modal.close();
 * ```
 */
export const openModal = (options: OpenModalOptions): { close: () => void } => {
    const id = useModalStore.getState().open(options);
    return {
        close: () => {
            useModalStore.getState().close(id);
        },
    };
};
