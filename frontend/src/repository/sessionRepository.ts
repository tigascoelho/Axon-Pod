import type { SessionData } from "../types/session";
import type { SessionMetrics } from "../types/sessionMetrics";

export interface StoredSession {

    id: string;

    createdAt: Date;

    session: SessionData;

    metrics: SessionMetrics;

}

export class SessionRepository {

    private sessions: StoredSession[] = [];

    save(
        session: SessionData,
        metrics: SessionMetrics
    ): StoredSession {

        const stored: StoredSession = {

            id: crypto.randomUUID(),

            createdAt: new Date(),

            session,

            metrics

        };

        this.sessions.push(stored);

        console.log("[Repository] Sessão guardada.");

        return stored;

    }

    getAll(): StoredSession[] {

        return [...this.sessions];

    }

    getById(id: string): StoredSession | undefined {

        return this.sessions.find(s => s.id === id);
    }

    count(): number {

        return this.sessions.length;
    }

    delete(id: string): boolean {

        const index = this.sessions.findIndex(s => s.id === id);

        if (index === -1) {
            return false;
        }

        this.sessions.splice(index, 1);
        return true;
    }

    clear(): void {

        this.sessions = [];
    }

    exists(id: string): boolean {
        return this.sessions.some(s => s.id === id);
    
    }
}


export const sessionRepository = new SessionRepository();
