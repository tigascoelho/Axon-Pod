import { podApi } from "../services/podApi";

const EOF = new Uint8Array([0x45, 0x4F, 0x46]); // "EOF"

export class SessionDownloader {

    private chunks: Uint8Array[] = [];

    private resolveDownload?: (data: Uint8Array) => void;
    private rejectDownload?: (error: Error) => void;

    private unsubscribeData?: () => void;
    private unsubscribeConnection?: () => void;

    private timeoutId?: ReturnType<typeof setTimeout>;
    
    private cleanup() {
        if (this.timeoutId) {
            clearTimeout(this.timeoutId);
            this.timeoutId = undefined;
        }
        
        this.unsubscribeData?.();
        this.unsubscribeConnection?.();

        this.unsubscribeData = undefined;
        this.unsubscribeConnection = undefined;

        this.chunks = [];
        this.resolveDownload = undefined;
        this.rejectDownload = undefined;
    }   

    private buildResult(): Uint8Array {
        
        const totalSize = this.chunks.reduce(
            (sum, current) => sum + current.length,
            0
        );
        
        const result = new Uint8Array(totalSize);
        
        let offset = 0;

        for (const part of this.chunks) {
            result.set(part, offset);
            offset += part.length;
        }

        return result;
    }

    async download(): Promise<Uint8Array> {

        if (this.resolveDownload) {
            throw new Error("Download já em andamento.");
        }

        this.cleanup();
        
        return new Promise(async (resolve, reject) => {

            this.resolveDownload = resolve;
            this.rejectDownload = reject;

            this.unsubscribeData = podApi.onData((chunk) => {

                const isEOF = 
                    chunk.length === EOF.length && 
                    chunk[0] === EOF[0] && 
                    chunk[1] === EOF[1] && 
                    chunk[2] === EOF[2];

                if (isEOF) {
                    console.log("[Downloader] EOF recebido.");
                    const result = this.buildResult();
                    console.log(`[Downloader] Download completo. Total: ${result.length} bytes`);
                    const resolve = this.resolveDownload;
                    this.cleanup();
                    resolve?.(result);
                    return;
                }
                this.chunks.push(chunk);
                console.log(`[Downloader] Chunk ${this.chunks.length} (${chunk.length} bytes)`);
            });

            this.unsubscribeConnection = podApi.onConnection((event) => {
                if (
                    event.state === "disconnected" ||
                    event.state === "error"
                ) {
                    console.warn("[Downloader] Ligação BLE perdida.");
                
                    const reject = this.rejectDownload;
                    this.cleanup();
                    reject?.(new Error("Ligação BLE perdida durante sincronização."));
                }
            });
                
            

            try {
                console.log("[Downloader] A iniciar sincronização.");
                this.timeoutId = setTimeout(() => {
                    const reject = this.rejectDownload;
                    this.cleanup();
                    console.warn("[Downloader] Timeout durante sincronização.");
                    reject?.(new Error("Timeout durante sincronização."));
                }, 30000);
                
                await podApi.syncSession();
           
            } catch (err) {
                const reject = this.rejectDownload;
                this.cleanup();
                console.error(err);
                reject?.(err as Error);
            }
        });
    }

    async downloadAsFile(fileName: string = "session.bin"): Promise<void> {
       const data = await this.download();
    
       const buffer = data.buffer.slice(
            data.byteOffset, 
            data.byteOffset + data.byteLength
        ) as ArrayBuffer;


       const blob = new Blob([buffer], { type: "application/octet-stream" });
       
       const url = URL.createObjectURL(blob);

       try {
            const link = document.createElement("a");
            link.href = url;
            link.download = fileName;

            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            console.log(`[Downloader] Download salvo como ${fileName}`);
       }finally {
            URL.revokeObjectURL(url);
       }
    }   
}
