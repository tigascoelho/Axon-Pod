// legacy_motion_config.h - CONSTANTES NÃO USADAS.
//
// Vieram do config.h antigo (deteção de passos, sprints e zonas no pod).
// Nenhum ficheiro do firmware as usa e este header não é incluído por
// ninguém. Ficam aqui só como referência; a deteção de eventos da V1 vai
// ser feita de outra forma (gatilho do giroscópio + ML no browser).
// Podem ser apagadas quando se decidir que já não fazem falta.

#ifndef LEGACY_MOTION_CONFIG_H
#define LEGACY_MOTION_CONFIG_H

// ─── Step / Motion Detection ────────────────────────────────────
const float STEP_THRESHOLD = 25.0f; // acceleration magnitude threshold for step detection (m/s²) - realistic for football
const int MIN_CONSECUTIVE = 3; // minimum consecutive readings above threshold to count as step
const int MIN_STEPS_TO_START = 10; // minimum steps to auto-start session
const unsigned long STEP_COOLDOWN_MS = 200; // debounce time between steps (ms)

const float STEP_LENGTH = 0.85f; // estimated step length in meters
const float IMPACT_THRESHOLD = 78.4f; // acceleration magnitude for impact detection (m/s²)

const float ZONE_LOW_MAX = 5.0f; // max speed for low intensity zone (km/h)
const float ZONE_MED_MAX = 12.0f; // max speed for medium intensity zone (km/h)
const float SPRINT_SPEED_THRESHOLD = 19.0f; // speed threshold for sprint detection (km/h)

const int READINGS_PER_PERIOD = 1000; // readings per speed calculation period (10s at 10ms loop)
const int SPRINT_MIN_PERIODS = 1; // minimum periods for sprint detection (10s)
const unsigned long INACTIVITY_TIMEOUT = 180000; // inactivity timeout in ms (30s)

#endif
