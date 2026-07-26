export interface IMUSample {
  ax: number;
  ay: number;
  az: number;

  gx: number;
  gy: number;
  gz: number;

  deltaTime: number;
}

export interface SessionData {
  samples: IMUSample[];
}