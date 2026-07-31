import { SessionDownloader } from "../sync/sessionDownloader";
import { BinarySessionParser } from "../sync/BinarySessionParser";
import { MetricsEngine } from "../metrics/MetricsEngine";
import { sessionRepository } from "../repository/sessionRepository";    


import type { SessionData } from "../types/session";
import type { SessionMetrics } from "../types/sessionMetrics";

import type { StoredSession } from "../repository/sessionRepository";
import { backendApi } from "../services/backendApi";
export interface SyncResult {

    success: boolean;

    stored: StoredSession;

}

export class SyncSessionUseCase {

    private downloader = new SessionDownloader();

    private parser = new BinarySessionParser();

    private metricsEngine = new MetricsEngine();
     
    private repository = sessionRepository;

    async execute(): Promise<SyncResult> {

        console.log("[SYNC] Iniciar sincronização...");

        //--------------------------------------------------
        // 1. Download
        //--------------------------------------------------

        const binary = await this.downloader.download();

        console.log("[SYNC] Download concluído.");

        //--------------------------------------------------
        // 2. Parse
        //--------------------------------------------------

        const session = this.parser.parse(binary);

        console.log(
            `[SYNC] ${session.samples.length} amostras encontradas.`
        );

        //--------------------------------------------------
        // 3. Métricas
        //--------------------------------------------------

        const metrics =
            this.metricsEngine.calculate(session);

        console.log("[SYNC] Métricas calculadas.");

        const stored = this.repository.save(session, metrics);

        // liga ao caminho que a UI realmente lê
        await backendApi.uploadSession({
            date: new Date().toISOString().slice(0, 10),
            time: new Date().toTimeString().slice(0, 5),
            duration: /* metrics.duration formatado */,
            type: 'Pod Session',
            intensity: /* deriva de metrics.maxAcceleration, por ex. */,
            battery: /* se tiveres */,
            stats: { /* mapear a partir de metrics */ },
            status: 'ready',
        });
        //--------------------------------------------------
        // Resultado
        //--------------------------------------------------

        return { success: true, stored };
    }

}