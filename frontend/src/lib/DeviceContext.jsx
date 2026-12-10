import React, {
  createContext,
  useContext,
  useState,
  useEffect,
} from "react";

import { api } from "../services/dataSource";
import { POD_STATE } from "../services/podApi";

const DeviceContext = createContext(null);

export const DEVICE_STATES = {
  OFFLINE: "offline",
  CONNECTING: "connecting",
  CONNECTED: "connected",
  SYNCING: "syncing",
  FAILED: "failed",
};

export const SYNC_STAGES = {
  IDLE: "idle",
  CHECKING: "checking",
  DOWNLOADING: "downloading",
  UPLOADING: "uploading",
  COMPLETED: "completed",
  ERROR: "error",
};

export function DeviceProvider({ children }) {
  const [deviceState, setDeviceState] = useState(
    DEVICE_STATES.OFFLINE
  );

  const [syncStage, setSyncStage] = useState(
    SYNC_STAGES.IDLE
  );

  const [syncPending, setSyncPending] = useState(false);

  const [batteryLevel, setBatteryLevel] = useState(0);

  const [lastSync, setLastSync] = useState("N/A");

  const [syncProgress, setSyncProgress] = useState(0);

  //--------------------------------------------
  // BLE EVENTS
  //--------------------------------------------

  useEffect(() => {
    const unsubscribeConnection =
      api.pod.onConnection((connection) => {
        switch (connection.state) {
          case "connecting":
            setDeviceState(DEVICE_STATES.CONNECTING);
            break;

          case "connected":
            setDeviceState(DEVICE_STATES.CONNECTED);
            break;

          case "disconnected":
            setDeviceState(DEVICE_STATES.OFFLINE);
            break;

          case "error":
            setDeviceState(DEVICE_STATES.FAILED);
            break;
        }
      });

    const unsubscribeStatus =
      api.pod.onStatus((status) => {
        setBatteryLevel(status.battery);

        setSyncPending(
          status.state === POD_STATE.BLE_SYNC && !status.recording
        );
      });

    return () => {
      unsubscribeConnection();
      unsubscribeStatus();
    };
  }, []);

  //--------------------------------------------
  // CONNECT
  //--------------------------------------------

  const connectPod = async () => {
    try {
      await api.pod.connect();
    } catch (err) {
      console.error(err);
      setDeviceState(DEVICE_STATES.FAILED);
    }
  };

  //--------------------------------------------
  // DISCONNECT
  //--------------------------------------------

  const disconnectPod = async () => {
    try {
      await api.pod.disconnect();
    } catch (err) {
      console.error(err);
    }
  };

  //--------------------------------------------
  // START SYNC
  //--------------------------------------------

  const startSync = async () => {
    try {
      setDeviceState(DEVICE_STATES.SYNCING);

      await api.pod.syncSession();
    } catch (err) {
      console.error(err);
      setDeviceState(DEVICE_STATES.FAILED);
    }
  };

  //--------------------------------------------
  // RESET
  //--------------------------------------------

  const resetSync = () => {
    setSyncStage(SYNC_STAGES.IDLE);
    setSyncProgress(0);
  };

  return (
    <DeviceContext.Provider
      value={{
        deviceState,

        batteryLevel,

        syncPending,

        syncStage,

        syncProgress,

        lastSync,

        connectPod,

        disconnectPod,

        startSync,

        resetSync,

        setDeviceState,

        setSyncPending,
      }}
    >
      {children}
    </DeviceContext.Provider>
  );
}

export function useDevice() {
  const context = useContext(DeviceContext);

  if (!context) {
    throw new Error(
      "useDevice must be used within DeviceProvider"
    );
  }

  return context;
}