import { useEffect, useState } from "react";
import { api } from "../services/dataSource";
import { POD_STATE } from "../services/podApi";
import type {
  PodConnectionState,
  PodStatus,
} from "../services/podApi";

const DEFAULT_STATUS: PodStatus = {
  state: POD_STATE.IDLE,
  battery: 0,
  recording: false,
};

const POD_STATE_LABELS: Record<number, string> = {
  [POD_STATE.IDLE]: "IDLE",
  [POD_STATE.TRACKING]: "TRACKING",
  [POD_STATE.BLE_SYNC]: "SYNC",
};

export function usePodStatus() {
  const [status, setStatus] = useState<PodStatus>(DEFAULT_STATUS);
  const [connectionState, setConnectionState] =
    useState<PodConnectionState>(api.pod.getConnectionState());
  const [hasStatus, setHasStatus] = useState(false);

  useEffect(() => {
    const unsubscribeStatus = api.pod.onStatus((newStatus) => {
      setStatus(newStatus);
      setHasStatus(true);
    });

    const unsubscribeConnection = api.pod.onConnection((connection) => {
      setConnectionState(connection.state);
    });

    return () => {
      unsubscribeStatus();
      unsubscribeConnection();
    };
  }, []);

  // Sem ligação BLE o pod está OFFLINE; um código que não conhecemos é UNKNOWN
  // (firmware mais recente que a app), não OFFLINE.
  const state =
    connectionState !== "connected"
      ? "OFFLINE"
      : POD_STATE_LABELS[status.state] ?? "UNKNOWN";

  async function checkNow() {
    if (!api.pod.isConnected()) {
      await api.pod.connect();
    }
  }

  return {
    status,
    podStatus: status,
    connectionState,
    loading:
      connectionState === "connecting" ||
      (!hasStatus && connectionState !== "connected"),
    isConnected: connectionState === "connected",
    isConnecting: connectionState === "connecting",
    hasError: connectionState === "error",
    checkNow,
    connect: api.pod.connect,
    disconnect: api.pod.disconnect,
    battery: status.battery,
    podState: status.state,
    state,
    isRecording: status.recording,
  };
}