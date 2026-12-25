import { useRef } from 'react';
import { SplitPanel, type ISplitPanelHandle } from '../splitPanel';
import { EditingWorkspace } from './editingWorkspace';
import styles from './index.module.scss';
import { Sidebar } from './sidebar';
import { tabsManager } from '../../lib/TabsManager';
import { startPanelInfo } from '../tabs/start';
import { vm } from '../../lib/vm/vm';
import { Stage } from './stage';

const _info = startPanelInfo();
if (!vm.isCreatedProject())
    tabsManager.addGroup(
        {
            direction: 'horizontal',
            firstElement: { Renderer: _info.Renderer, name: _info.name },
            parent: undefined,
        },
        true,
    );

export const Workspace = () => {
    const splitPanelRef = useRef<ISplitPanelHandle>(null);
    return (
        <div className={styles.main}>
            <SplitPanel
                ref={splitPanelRef}
                FirstElement={<EditingWorkspace />}
                SecondElement={
                    <SplitPanel
                        FirstElement={<Stage />}
                        SecondElement={
                            <Sidebar
                                hideSidebar={value => {
                                    splitPanelRef.current?.setHidingSecond(value);
                                }}
                            />
                        }
                        direction='vertical'
                        minFirstElementSize={15}
                        minSecondElementSize={15}
                        hideElement='second'
                        defaultSize={25}
                    />
                }
                direction='horizontal'
                minFirstElementSize={15}
                minSecondElementSize={15}
                hideElement='second'
                defaultSize={75}
            />
        </div>
    );
};
