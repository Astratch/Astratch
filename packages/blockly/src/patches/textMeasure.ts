/**
 * 字段文本测量补丁：用「缓存字体 + canvas 测量」替换 Blockly 的 getComputedStyle 测宽。
 *
 * 背景（来自 Chrome trace，打开编辑器约 973ms）：
 * Blockly 的 dom.getTextWidth() 每次都 window.getComputedStyle(textElement)。
 * 积木渲染刚刚改过 textContent，样式是脏的，于是每测一次宽就强制一次全文档样式重算。
 * 实测一次工作区创建：552 次强制重算，约 160ms（其中字段测量函数自身 159ms）。
 *
 * 为什么是改 updateSize_：
 * blockly 发布的是 Closure 压缩包，核心内部已把 `dom.getTextWidth(...)` 内联成局部函数，
 * 所以 `Blockly.utils.dom.getTextWidth = ...` 这种运行时替换对核心调用无效；
 * 而 `Field.prototype.updateSize_` 是原型方法、走动态派发，可以整体替换。
 * 这里只把「测量」换掉，其余逻辑与 Blockly 13 的原实现逐行对应，
 * 并在字体取不到等异常情况下回退到原始实现。
 *
 * 覆盖范围：所有继承自 Blockly.Field 的字段（文本、数字、下拉、复选框……）。
 * 不覆盖 FieldDropdown 里直接调用 dom.getTextWidth 的 FULL_BLOCK_FIELDS 分支
 * （当前 astratch 主题不启用该分支，trace 中 552 次调用全部来自 updateSize_）。
 *
 * @author AI
 */
import * as Blockly from 'blockly';

/** 从压缩包视角看 Field 的受保护/私有成员。属性名在压缩后未被重命名。 */
interface FieldInternals {
    getConstants(): Blockly.blockRendering.ConstantProvider | null;
    textElement_?: SVGTextElement;
    borderRect_?: SVGRectElement;
    size_?: Blockly.utils.Size;
    updateSize_(margin?: number): void;
    positionTextElement_(xOffset: number, contentWidth: number): void;
    positionBorderRect_(): void;
}

/** 每个 class（含行内样式）对应一套字体；宽度缓存再按文本细分。 */
const fontCache = new Map<string, string>();
const widthCache = new Map<string, number>();
/** 文本编辑会不断产生新字符串，给宽度缓存一个上限，防止长会话无限增长。 */
const WIDTH_CACHE_LIMIT = 4096;

let measureCanvas: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
    if (measureCanvas !== undefined) return measureCanvas;
    try {
        const canvas = document.createElement('canvas');
        canvas.className = 'blocklyComputeCanvas';
        // 不挂到 body 上：canvas 测量不依赖布局，也不会触发布局
        measureCanvas = canvas.getContext('2d');
    } catch {
        measureCanvas = null;
    }
    return measureCanvas;
}

function styleKey(el: SVGTextElement): string {
    return `${el.getAttribute('class') ?? ''}|${el.style.cssText}`;
}

/** 每个 class 只解析一次字体；拿不到字体时返回 null，由调用方回退到原始实现。 */
function resolveFont(el: SVGTextElement): string | null {
    const key = styleKey(el);
    const cached = fontCache.get(key);
    if (cached !== undefined) return cached;
    const style = window.getComputedStyle(el);
    if (!style.fontSize || !style.fontFamily) return null;
    const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    fontCache.set(key, font);
    return font;
}

/**
 * 与 Blockly 的 getFastTextWidthWithSizeString 同口径：
 * canvas.measureText + Math.ceil。缓存命中时不读 DOM、不读 computed style。
 */
function measureWidth(el: SVGTextElement): number | null {
    const text = el.textContent;
    if (!text) return 0;

    const font = resolveFont(el);
    if (!font) return null;

    const key = `${styleKey(el)}\n${text}`;
    const cached = widthCache.get(key);
    if (cached !== undefined) return cached;

    const ctx = getMeasureContext();
    if (!ctx) return null;

    ctx.font = font;
    const width = Math.ceil(ctx.measureText(text).width);
    if (widthCache.size >= WIDTH_CACHE_LIMIT) widthCache.clear();
    widthCache.set(key, width);
    return width;
}

/** 主题 / 字体变化后调用，丢弃缓存的字体与宽度。 */
export function resetTextMeasureCache(): void {
    fontCache.clear();
    widthCache.clear();
}

/** FieldDropdown 里 renderSelectedText 用到的成员（属性名压缩后未变）。 */
interface DropdownInternals extends FieldInternals {
    getTextContent(): SVGTextContentElement;
    getDisplayText_(): string;
    getTextElement(): SVGTextElement;
    svgArrow?: SVGElement;
    positionSVGArrow(x: number, y: number): number;
    renderSelectedText(): void;
}

/**
 * 下拉字段的 renderSelectedText 走的是另一条测量路径（核心直接调用了内部测宽函数，
 * 不经过 updateSize_），实测约占一次工作区创建的 30ms，这里一并替换。
 */
function installDropdownTextMeasurePatch(): void {
    const proto = Blockly.FieldDropdown.prototype as unknown as DropdownInternals;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original = proto.renderSelectedText;
    if (typeof original !== 'function') return;

    proto.renderSelectedText = function (this: DropdownInternals) {
        this.getTextContent().nodeValue = this.getDisplayText_();
        const textElement = this.getTextElement();
        Blockly.utils.dom.addClass(textElement, 'blocklyDropdownText');
        textElement.setAttribute('text-anchor', 'start');

        const constants = this.getConstants();
        const measured = constants ? measureWidth(textElement) : null;
        if (!constants || measured === null) {
            original.call(this);
            return;
        }

        const hasBorder = !!this.borderRect_;
        const height = Math.max(
            hasBorder ? constants.FIELD_DROPDOWN_BORDER_RECT_HEIGHT : 0,
            constants.FIELD_TEXT_HEIGHT,
        );
        const xPadding = hasBorder ? constants.FIELD_BORDER_RECT_X_PADDING : 0;
        let arrowWidth = 0;
        if (this.svgArrow) {
            arrowWidth = this.positionSVGArrow(
                measured + xPadding,
                height / 2 - constants.FIELD_DROPDOWN_SVG_ARROW_SIZE / 2,
            );
        }
        this.size_ = new Blockly.utils.Size(measured + arrowWidth + xPadding * 2, height);
        this.positionTextElement_(xPadding, measured);
    };
}

let installed = false;

/**
 * 安装补丁。幂等；重复调用无副作用。
 * 必须在任何工作区创建之前调用（BlocklyAdapter.init 里）。
 */
export function installFieldTextMeasurePatch(): void {
    if (installed) return;
    const proto = Blockly.Field.prototype as unknown as FieldInternals;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original = proto.updateSize_;
    if (typeof original !== 'function') return;

    proto.updateSize_ = function (this: FieldInternals, margin?: number) {
        const constants = this.getConstants();
        if (!constants) {
            original.call(this, margin);
            return;
        }

        const xOffset = margin ?? (this.borderRect_ ? constants.FIELD_BORDER_RECT_X_PADDING : 0);

        let contentWidth = 0;
        if (this.textElement_) {
            const measured = measureWidth(this.textElement_);
            if (measured === null) {
                // 字体解析失败等情况直接回退，保证行为与官方实现一致
                original.call(this, margin);
                return;
            }
            contentWidth = measured;
        }

        const totalWidth = xOffset * 2 + contentWidth;
        let totalHeight = constants.FIELD_TEXT_HEIGHT;
        if (this.borderRect_) {
            totalHeight = Math.max(totalHeight, constants.FIELD_BORDER_RECT_HEIGHT);
        }

        this.size_ = new Blockly.utils.Size(totalWidth, totalHeight);
        this.positionTextElement_(xOffset, contentWidth);
        this.positionBorderRect_();
    };

    installDropdownTextMeasurePatch();

    installed = true;
}
