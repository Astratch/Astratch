import type { EventBus } from 'astratch-core';
import type { IVMEventsType, Project } from '../../vm';
import { compileProject } from './compile';

export class Runtime {
    private emit: EventBus<IVMEventsType>['emit'];
    private project: Project;
    constructor(emitMethod: EventBus<IVMEventsType>['emit'], thisProject: Project) {
        this.emit = emitMethod;
        this.project = thisProject;
    }

    startProject() {
        compileProject(this.project);
    }

    stopProject() {
        // todo
    }
    projectIsRunning() {
        // todo
    }

    pauseProject() {
        // todo
    }
    continueProject() {
        // todo
    }
}
