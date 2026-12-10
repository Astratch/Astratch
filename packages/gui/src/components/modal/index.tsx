/**
 * 浮动窗口的渲染
 * @author AI
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { t } from 'astratch-i18n';

import CloseIcon from '@as/close.svg?react';
import ToTabIcon from '@as/toTab.svg?react';

import { useModalStore, type IModalItem } from './store';

import styles from './index.module.scss';
import { Box } from '../box';
import { tabsManager } from '../../lib/TabsManager';

const MIN_WIDTH = 240;
const MIN_HEIGHT = 160;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** 八个方向：四条边 + 四个角 */
type ResizeSide =
    'top' | 'right' | 'bottom' | 'left' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

const RESIZE_SIDES: ResizeSide[] = [
    'top',
    'right',
    'bottom',
    'left',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
];

const ModalRenderer = ({
    renderer,
    close,
}: {
    renderer: IModalItem['renderer'];
    close: () => void;
}) => <>{renderer(close)}</>;

const Modal = ({ item }: { item: IModalItem }) => {
    const [viewport, setViewport] = useState(() => ({
        width: window.innerWidth,
        height: window.innerHeight,
    }));
    const [size, setSize] = useState({ width: item.width, height: item.height });
    // 位置存成比例，视口变化时按比例重新定位
    const [ratio, setRatio] = useState(() => ({
        x: Math.max(0, (window.innerWidth - item.width) / 2 / window.innerWidth),
        y: Math.max(0, (window.innerHeight - item.height) / 2 / window.innerHeight),
    }));

    useEffect(() => {
        const handleResize = () => {
            setViewport({ width: window.innerWidth, height: window.innerHeight });
        };
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    // 实际像素位置 = 比例 × 当前视口，再保证不跑出屏幕
    const left = clamp(ratio.x * viewport.width, 0, Math.max(0, viewport.width - size.width));
    const top = clamp(ratio.y * viewport.height, 0, Math.max(0, viewport.height - size.height));

    const dragStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
    const resizeStart = useRef<{
        x: number;
        y: number;
        side: ResizeSide;
        left: number;
        top: number;
        width: number;
        height: number;
    } | null>(null);

    const handleDragStart = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        // 标题栏上的按钮不触发拖动
        if (event.target instanceof Element && event.target.closest('button')) return;
        dragStart.current = { x: event.clientX, y: event.clientY, left, top };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const handleDragMove = (event: PointerEvent<HTMLDivElement>) => {
        const start = dragStart.current;
        if (!start) return;
        setRatio({
            x:
                clamp(
                    start.left + event.clientX - start.x,
                    0,
                    Math.max(0, viewport.width - size.width),
                ) / viewport.width,
            y:
                clamp(
                    start.top + event.clientY - start.y,
                    0,
                    Math.max(0, viewport.height - size.height),
                ) / viewport.height,
        });
    };

    const handleDragEnd = (event: PointerEvent<HTMLDivElement>) => {
        dragStart.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
    };

    const handleResizeStart = (event: PointerEvent<HTMLDivElement>, side: ResizeSide) => {
        if (event.button !== 0) return;
        resizeStart.current = {
            x: event.clientX,
            y: event.clientY,
            side,
            left,
            top,
            width: size.width,
            height: size.height,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const handleResizeMove = (event: PointerEvent<HTMLDivElement>) => {
        const start = resizeStart.current;
        if (!start) return;

        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        const { side } = start;
        let { left: nextLeft, top: nextTop } = start;
        let { width, height } = start;

        if (side.endsWith('right')) {
            width = clamp(
                start.width + dx,
                MIN_WIDTH,
                Math.max(MIN_WIDTH, viewport.width - start.left),
            );
        } else if (side.endsWith('left')) {
            // 右边界锁死，用「右边界 - 宽度」反推 left
            const right = start.left + start.width;
            width = clamp(start.width - dx, MIN_WIDTH, Math.max(MIN_WIDTH, right));
            nextLeft = right - width;
        }

        if (side.startsWith('top')) {
            const bottom = start.top + start.height;
            height = clamp(start.height - dy, MIN_HEIGHT, Math.max(MIN_HEIGHT, bottom));
            nextTop = bottom - height;
        } else if (side.startsWith('bottom')) {
            height = clamp(
                start.height + dy,
                MIN_HEIGHT,
                Math.max(MIN_HEIGHT, viewport.height - start.top),
            );
        }

        setSize({ width, height });
        // 只有拖左边 / 上边时位置才会变
        if (nextLeft !== start.left || nextTop !== start.top) {
            setRatio({ x: nextLeft / viewport.width, y: nextTop / viewport.height });
        }
    };

    const handleResizeEnd = (event: PointerEvent<HTMLDivElement>) => {
        resizeStart.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
    };

    return (
        <div
            className={styles.modal}
            style={{
                left,
                top,
                width: size.width,
                height: size.height,
                zIndex: item.zIndex + 80,
            }}
            onPointerDownCapture={() => {
                useModalStore.getState().toFront(item.id);
            }}
        >
            {RESIZE_SIDES.map(side => (
                <div
                    key={side}
                    className={styles.resizeHandle}
                    data-side={side}
                    onPointerDown={event => {
                        handleResizeStart(event, side);
                    }}
                    onPointerMove={handleResizeMove}
                    onPointerUp={handleResizeEnd}
                    onPointerCancel={handleResizeEnd}
                />
            ))}

            <div
                className={styles.titlebar}
                onPointerDown={handleDragStart}
                onPointerMove={handleDragMove}
                onPointerUp={handleDragEnd}
                onPointerCancel={handleDragEnd}
            >
                <span className={styles.title}>{item.title}</span>
                <Box tip={t('gui:modal.toTab.name')} tipPosition='dom'>
                    <button
                        type='button'
                        className={styles.toTabButton}
                        aria-label={t('gui:modal.toTab.name')}
                        onClick={() => {
                            tabsManager.insertElementToFocusingGroup({
                                Renderer: (data) =>
                                    item.renderer(data.onClose),
                                data: {},
                                name: item.title,
                                allowSwitchToModal: true,
                            });
                            useModalStore.getState().close(item.id);
                        }}
                    >
                        <ToTabIcon />
                    </button>
                </Box>
                <Box tip={t('gui:modal.close.name')} tipPosition='dom'>
                    <button
                        type='button'
                        className={styles.closeButton}
                        aria-label={t('gui:modal.close.name')}
                        onClick={() => {
                            useModalStore.getState().close(item.id);
                        }}
                    >
                        <CloseIcon />
                    </button>
                </Box>
            </div>
            <div className={styles.body}>
                <ModalRenderer
                    renderer={item.renderer}
                    close={() => {
                        useModalStore.getState().close(item.id);
                    }}
                />
            </div>
        </div>
    );
};

/** 渲染所有窗口，放在 Editor 里挂一次即可 */
export const ModalHost = () => {
    const items = useModalStore(state => state.items);

    // Esc 关掉最上层那个
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            const { items: current, close } = useModalStore.getState();
            const top = current.reduce<IModalItem | undefined>(
                (result, item) => (!result || item.zIndex > result.zIndex ? item : result),
                undefined,
            );
            if (top) close(top.id);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    if (items.length === 0) return null;
    return createPortal(
        items.map(item => <Modal key={item.id} item={item} />),
        document.body,
    );
};
