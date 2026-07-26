export interface SessionMetrics {

    // Tempo total da sessão (segundos)
    duration: number;

    // Número de amostras IMU
    sampleCount: number;

    // Aceleração média (g)
    averageAcceleration: number;

    // Pico de aceleração (g)
    maxAcceleration: number;

    // Pico de velocidade angular (°/s)
    maxAngularVelocity: number;

}