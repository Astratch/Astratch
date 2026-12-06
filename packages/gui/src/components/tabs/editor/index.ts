import { t } from 'astratch-i18n';
import { CreateEditorPanel } from './Renderer';

export const editorPanelInfo = (targetName: string) => ({
    name: t('gui:tab.editor.title', { name: targetName }),
    Renderer: CreateEditorPanel,
});
