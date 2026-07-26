export {};

declare global {

type BluetoothServiceUUID = string | number;
type BluetoothCharacteristicUUID = string | number;

interface RequestDeviceOptions {
  filters?: {
    services?: BluetoothServiceUUID[];
    name?: string;
    namePrefix?: string;
  }[];
  optionalServices?: BluetoothServiceUUID[];
  acceptAllDevices?: boolean;
}

interface BluetoothRemoteGATTCharacteristic extends EventTarget {
  readonly value?: DataView;

  startNotifications(): Promise<BluetoothRemoteGATTCharacteristic>;
  stopNotifications(): Promise<BluetoothRemoteGATTCharacteristic>;

  writeValue(value: BufferSource): Promise<void>;

  addEventListener(
    type: "characteristicvaluechanged",
    listener: (event: Event) => void
  ): void;

  removeEventListener(
    type: "characteristicvaluechanged",
    listener: (event: Event) => void
  ): void;
}

interface BluetoothRemoteGATTService {
  getCharacteristic(
    characteristic: BluetoothCharacteristicUUID
  ): Promise<BluetoothRemoteGATTCharacteristic>;
}

interface BluetoothRemoteGATTServer {
  connect(): Promise<BluetoothRemoteGATTServer>;
  disconnect(): void;

  getPrimaryService(
    service: BluetoothServiceUUID
  ): Promise<BluetoothRemoteGATTService>;
}

interface BluetoothDevice extends EventTarget {
  readonly id: string;
  readonly name?: string;

  readonly gatt: BluetoothRemoteGATTServer | null;

  addEventListener(
    type: "gattserverdisconnected",
    listener: (event: Event) => void
  ): void;
}

interface Bluetooth {
  requestDevice(
    options: RequestDeviceOptions
  ): Promise<BluetoothDevice>;
}

interface Navigator {
  readonly bluetooth: Bluetooth;
}

}