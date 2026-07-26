import type { IMUSample, SessionData } from "../types/session";

const RECORD_SIZE = 14;

export class BinarySessionParser {

    parse(data: Uint8Array): SessionData {

        if (data.length % RECORD_SIZE !== 0) {
            throw new Error(
                `Sessão inválida. Esperava múltiplos de ${RECORD_SIZE} bytes, recebeu ${data.length}.`
            );
        }

        const samples: IMUSample[] = [];

        const view = new DataView(
            data.buffer,
            data.byteOffset,
            data.byteLength
        );

        for (let offset = 0; offset < data.length; offset += RECORD_SIZE) {

            const sample: IMUSample = {

                ax: view.getInt16(offset + 0, true),
                ay: view.getInt16(offset + 2, true),
                az: view.getInt16(offset + 4, true),

                gx: view.getInt16(offset + 6, true),
                gy: view.getInt16(offset + 8, true),
                gz: view.getInt16(offset + 10, true),

                deltaTime: view.getUint16(offset + 12, true)

            };

            samples.push(sample);
        }

        return {
            samples
        };
    }

}