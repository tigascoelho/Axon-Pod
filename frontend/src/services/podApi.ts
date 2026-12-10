import { BLE_UUIDS } from './bleUuids';

export type PodConnectionState = 'disconnected' | 'connecting' | 'connected' | 'disconnecting' | 'error';

export interface PodConnectionEvent {
  state: PodConnectionState;
  deviceId?: string;
  message?: string;
}

// Espelha `enum State` em firmware/src/config.h (byte 0 da característica de status).
// Manter a ordem igual à do firmware.
export const POD_STATE = {
  IDLE: 0,      // STATE_IDLE
  TRACKING: 1,  // STATE_IMU_TRACKING
  BLE_SYNC: 2,  // STATE_BLE_SYNC
} as const;

export type PodStateCode = (typeof POD_STATE)[keyof typeof POD_STATE];

export type PodStatus = {
  state: number;
  battery: number;
  recording: boolean;
}

export type PodStatusListener = (status: PodStatus) => void;
export type PodDataListener = (chunk: Uint8Array) => void;
export type PodConnectionListener = (connection: PodConnectionEvent) => void;

export type PodUnsubscribe = () => void;

export interface PodApi {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  getConnectionState(): PodConnectionState;
  startSession(): Promise<void>;
  stopSession(): Promise<void>;
  syncSession(): Promise<void>;
  onStatus(listener: PodStatusListener): PodUnsubscribe;
  onData(listener: PodDataListener): PodUnsubscribe;
  onConnection(listener: PodConnectionListener): PodUnsubscribe;

}

function createPodApi(): PodApi {
  const statusListeners = new Set<PodStatusListener>();
  const dataListeners = new Set<PodDataListener>();
  const connectionListeners = new Set<PodConnectionListener>();
  
  let connected = false;
  let state: PodConnectionState = 'disconnected';

  function subscribe<T>(
    listeners: Set<T>,
    listener: T
  ): PodUnsubscribe {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  
  let device: BluetoothDevice | null = null;

  let server: BluetoothRemoteGATTServer | null = null;

  let service: BluetoothRemoteGATTService | null = null;

  let commandCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;

  let statusCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;

  let dataCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;

  function notifyConnection() {
  const event: PodConnectionEvent = {
    state,
    deviceId: device?.name,
  };

  connectionListeners.forEach(listener => listener(event));
  }

  function handleStatusNotification(event: Event) {

    const characteristic =
        event.target as BluetoothRemoteGATTCharacteristic;

    if (!characteristic.value)
        return;

    const value = characteristic.value;

    const status: PodStatus = {

        state: value.getUint8(0),

        battery: value.getUint8(1),

        recording: value.getUint8(2) === 1

    };

    statusListeners.forEach(listener => listener(status));

  }

  function handleDataNotification(event: Event) {

    const characteristic =
        event.target as BluetoothRemoteGATTCharacteristic;

    if (!characteristic.value)
        return;

    const chunk = new Uint8Array(characteristic.value.buffer);

    dataListeners.forEach(listener => listener(chunk));

  }

  async function sendCommand(command: number): Promise<void> {

    if (!connected || !commandCharacteristic) {
      throw new Error("Pod não está ligado.");
    }

    const packet = new Uint8Array([command]);

    await commandCharacteristic.writeValue(packet);

  }   

  return {
    async connect() {

      if (connected) return;

      state = "connecting";
      notifyConnection();

      try {

        if (!navigator.bluetooth) {
          throw new Error("Web Bluetooth não suportado neste browser.");
        }

        device = await navigator.bluetooth.requestDevice({
        filters: [
        {
            services: [BLE_UUIDS.SERVICE]
        }
        ]
        });

        device.addEventListener("gattserverdisconnected", () => {

          if (statusCharacteristic) {
            statusCharacteristic.removeEventListener(
              "characteristicvaluechanged",
              handleStatusNotification
            );
          }
          
          if (dataCharacteristic) {
            dataCharacteristic.removeEventListener(
              "characteristicvaluechanged",
              handleDataNotification
            );
          }

          connected = false;
          state = "disconnected";

          server = null;
          service = null;

          commandCharacteristic = null;
          statusCharacteristic = null;
          dataCharacteristic = null;

          console.log("[BLE] Disconnected");

          notifyConnection();
        });

        if (!device.gatt) {
          throw new Error("GATT não disponível no dispositivo.");
        }
        
        server = await device.gatt.connect();

        service = await server.getPrimaryService(
            BLE_UUIDS.SERVICE
        );

        commandCharacteristic =
        await service.getCharacteristic(BLE_UUIDS.COMMAND);

        statusCharacteristic =
        await service.getCharacteristic(BLE_UUIDS.STATUS);

        dataCharacteristic =
        await service.getCharacteristic(BLE_UUIDS.DATA);

        await statusCharacteristic.startNotifications();

        statusCharacteristic.addEventListener(
          "characteristicvaluechanged",
          handleStatusNotification
        );

        await dataCharacteristic.startNotifications();

        dataCharacteristic.addEventListener(
          "characteristicvaluechanged",
          handleDataNotification
        );

        connected = true;
        state = "connected";
        
        notifyConnection();

        console.log("[BLE] Connected to", device.name);

      }

      catch (err) {

        connected = false;
        state = "error";

        notifyConnection();

        throw err;

      }
    },

    async disconnect() {

      if (!connected || !server) {
        return;
      }

      state = "disconnecting";
      notifyConnection();

      server.disconnect();

    },

    isConnected() {
      return connected;
    },

    getConnectionState() {
      return state;
    },

    async startSession() {

      await sendCommand(0x01);

      console.log("[BLE] START_SESSION enviado.");

    },

    async stopSession() {

      await sendCommand(0x02);
      console.log("[BLE] STOP_SESSION enviado.");

      },

    async syncSession() {

      await sendCommand(0x03);

      console.log("[BLE] SYNC_SESSION enviado.");
    },

    onStatus(listener) {
      return subscribe(statusListeners, listener);
    },

    onData(listener) {
      return subscribe(dataListeners, listener);
    },

    onConnection(listener) {
      return subscribe(connectionListeners, listener);
    },
  };
}

export const podApi: PodApi = createPodApi();


