interface IEvents<IEventsType extends IEventsTypeMap> {
    emit<T extends keyof IEventsType>(event: T, data: IEventsType[T]): void;
    on<T extends keyof IEventsType>(
        event: T,
        callback: (data: IEventsType[T]) => void,
        once?: boolean,
    ): void;
    off<T extends keyof IEventsType>(event: T, callback: (data: IEventsType[T]) => void): void;
}

type IEventsTypeMap = object;

class EventBus<EventsType extends IEventsTypeMap> implements IEvents<EventsType> {
    private eventsStorage: {
        [T in keyof EventsType]?: { once: boolean; callback(data: unknown): void }[];
    } = {};

    /** 一次性订阅多个事件，返回取消这些事件的函数 */
    ons(events: (keyof EventsType)[], callback: () => void, once = false) {
        const offList = events.map(event => {
            return this.on(event, callback, once);
        });
        return () => {
            offList.forEach(func => {
                func();
            });
        };
    }

    on<T extends keyof EventsType>(
        event: T,
        callback: (data: EventsType[T]) => void,
        once = false,
    ): () => void {
        if (!this.eventsStorage[event]) this.eventsStorage[event] = [];
        const callbacks = this.eventsStorage[event]!;
        callbacks.push({ callback, once });
        return () => {
            this.off(event, callback);
        };
    }

    emit<T extends keyof EventsType>(event: T, data: EventsType[T]): void {
        const callbacks = this.eventsStorage[event];
        if (!callbacks) return;

        for (let i = callbacks.length - 1; i >= 0; i--) {
            const event = callbacks[i];
            event.callback(data);
            if (event.once) {
                callbacks.splice(i, 1);
            }
        }
    }

    off<T extends keyof EventsType>(event: T, callback: (data: EventsType[T]) => void): void {
        const callbacks = this.eventsStorage[event];
        if (!callbacks) return;

        const index = callbacks.findIndex(callbackCheck => callbackCheck.callback === callback);
        if (index !== -1) callbacks.splice(index, 1);
    }
}

export { type IEventsTypeMap, type IEvents, EventBus };
