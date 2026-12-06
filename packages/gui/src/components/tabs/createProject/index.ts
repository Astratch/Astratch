import { t } from 'astratch-i18n';
import { CreateProjectPanel } from './Renderer';

export type { ICreateProjectData } from './Renderer';

export const projectCreatePanelInfo = () => ({
    name: t('gui:tab.createProject.title'),
    Renderer: CreateProjectPanel,
});
