import styles from './index.module.scss';
import StartIcon from '@as/control/start.svg?react';
// import PauseIcon from '@as/control/pause.svg?react';
// import ContinueIcon from '@as/control/continue.svg?react';
import StopIcon from '@as/control/stop.svg?react';
import { vm } from '../../lib/vm/vm';

export const StageControlBar = () => {
    const onStartProject = () => {
        vm.getProject?.getRuntime.startProject();
    };
    return (
        <div className={styles.controlBar}>
            <ul className={styles.left}>
                <button onClick={onStartProject}>
                    <StartIcon />
                </button>
                <button>
                    <StopIcon />
                </button>
            </ul>
            <ul className={styles.right}></ul>
        </div>
    );
};

export const Stage = () => {
    return (
        <div className={styles.stage}>
            <StageControlBar />
        </div>
    );
};
