import { useEffect, useState } from "react";
import { api } from "../services/dataSource";
import type {
  PodConnectionState,
  PodStatus,
} from "../services/podApi";

const DEFAULT_STATUS: PodStatus = {
  state: 0,
  battery: 0,
  recording: false,
};

const POD_STATE_LABELS: Record<number, string> = {
  0: "OFFLINE",
  1: "IDLE",
  2: "ARMED",
  3: "RECORDING",
  4: "OFFLINE_RECORDING",
  5: "DONE",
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

  const state = POD_STATE_LABELS[status.state] ?? "OFFLINE";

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