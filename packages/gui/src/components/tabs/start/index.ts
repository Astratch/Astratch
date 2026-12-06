import { t } from 'astratch-i18n';
import { CreateStartPanel } from './Renderer';

export const startPanelInfo = () => ({
    name: t('gui:tab.start.title'),
    Renderer: CreateStartPanel,
});
