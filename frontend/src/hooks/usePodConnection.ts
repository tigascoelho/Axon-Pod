import { useEffect, useState } from "react";
import { api } from "../services/dataSource";
import type { PodConnectionState } from "../services/podApi";

export function usePodConnection() {
  const [connectionState, setConnectionState] =
    useState<PodConnectionState>(api.pod.getConnectionState());

  useEffect(() => {
    const unsubscribe = api.pod.onConnection((connection) => {
      setConnectionState(connection.state);
    });

    return unsubscribe;
  }, []);

  return {
    connectionState,

    isConnected: connectionState === "connected",
    isConnecting: connectionState === "connecting",
    isDisconnecting: connectionState === "disconnecting",
    hasError: connectionState === "error",

    connect: api.pod.connect,
    disconnect: api.pod.disconnect,
  };
}