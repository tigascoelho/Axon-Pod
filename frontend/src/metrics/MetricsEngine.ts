import { SessionData } from "../types/session";
import { SessionMetrics } from "../types/sessionMetrics";

export class MetricsEngine {

    calculate(session: SessionData): SessionMetrics {

        const samples = session.samples;

        if (samples.length === 0) {
            return {
                duration: 0,
                sampleCount: 0,
                averageAcceleration: 0,
                maxAcceleration: 0,
                maxAngularVelocity: 0
            };
        }

        let totalAcceleration = 0;
        let maxAcceleration = 0;
        let maxAngularVelocity = 0;
        let duration = 0;

        for (const sample of samples) {

            //--------------------------------------------
            // Aceleração (magnitude)
            //--------------------------------------------

            const acceleration = Math.sqrt(
                sample.ax * sample.ax +
                sample.ay * sample.ay +
                sample.az * sample.az
            );

            totalAcceleration += acceleration;

            if (acceleration > maxAcceleration) {
                maxAcceleration = acceleration;
            }

            //--------------------------------------------
            // Velocidade angular (magnitude)
            //--------------------------------------------

            const angularVelocity = Math.sqrt(
                sample.gx * sample.gx +
                sample.gy * sample.gy +
                sample.gz * sample.gz
            );

            if (angularVelocity > maxAngularVelocity) {
                maxAngularVelocity = angularVelocity;
            }

            //--------------------------------------------
            // Tempo
            //--------------------------------------------

            duration += sample.deltaTime;
        }

        return {

            duration: duration / 1000,

            sampleCount: samples.length,

            averageAcceleration:
                totalAcceleration / samples.length,

            maxAcceleration,

            maxAngularVelocity

        };

    }

}